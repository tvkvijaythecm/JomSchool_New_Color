import { createHmac, randomBytes } from "node:crypto";
import {
  CognitoIdentityProviderClient, DescribeUserPoolClientCommand, SignUpCommand,
  InitiateAuthCommand, RespondToAuthChallengeCommand
} from "@aws-sdk/client-cognito-identity-provider";
import { DynamoDBClient, UpdateItemCommand } from "@aws-sdk/client-dynamodb";

const cognito = new CognitoIdentityProviderClient();
const dynamo = new DynamoDBClient();
const clientId = process.env.OTP_CLIENT_ID;
let secretPromise;

function response(statusCode, payload) {
  return { statusCode, headers: {"Content-Type": "application/json", "Cache-Control": "no-store"}, body: JSON.stringify(payload) };
}

async function clientSecret() {
  secretPromise ??= cognito.send(new DescribeUserPoolClientCommand({
    UserPoolId: process.env.OTP_POOL_ID, ClientId: clientId
  })).then(result => result.UserPoolClient.ClientSecret).catch(error => {
    secretPromise = null;
    throw error;
  });
  return secretPromise;
}

async function reserveDelivery(phone, secret) {
  const now = Math.floor(Date.now() / 1000);
  const day = Math.floor(now / 86_400);
  const key = createHmac("sha256", secret).update(phone).digest("hex");
  await dynamo.send(new UpdateItemCommand({
    TableName: process.env.OTP_RATE_TABLE,
    Key: { id: { S: `${key}:${day}` } },
    UpdateExpression: "SET nextSend = :next, expiresAt = :expiry ADD deliveries :one",
    ConditionExpression: "(attribute_not_exists(nextSend) OR nextSend <= :now) AND (attribute_not_exists(deliveries) OR deliveries < :limit)",
    ExpressionAttributeValues: {
      ":now": { N: String(now) }, ":next": { N: String(now + 60) },
      ":expiry": { N: String((day + 2) * 86_400) }, ":one": { N: "1" }, ":limit": { N: "5" }
    }
  }));
}

function challenge(result) {
  if (result.ChallengeName !== "CUSTOM_CHALLENGE" || !result.Session) throw Error("Challenge unavailable");
  return { session: result.Session, expiresAt: Number(result.ChallengeParameters?.expires) };
}

export async function handler(event) {
  if (!process.env.OTP_ALLOWED_ORIGIN || event.headers?.origin !== process.env.OTP_ALLOWED_ORIGIN) {
    return response(403, { error: "Origin not allowed." });
  }
  const route = event.requestContext?.http?.path?.split("/").at(-1);
  if (event.requestContext?.http?.method !== "POST" || !["start", "verify"].includes(route)) {
    return response(404, { error: "Unknown verification endpoint." });
  }
  let input;
  try { input = JSON.parse(event.body ?? ""); }
  catch { return response(400, { error: "Invalid request." }); }
  const phone = input?.phone;
  if (typeof phone !== "string" || !/^\+[1-9]\d{7,14}$/.test(phone)) return response(400, { error: "Enter a valid international mobile number." });
  if (route === "verify" && (typeof input.code !== "string" || !/^\d{6}$/.test(input.code) ||
      typeof input.session !== "string" || input.session.length < 20 || input.session.length > 8192)) {
    return response(400, { error: "Enter the six-digit WhatsApp code." });
  }

  try {
    const secret = await clientSecret();
    const username = "jkcp-" + phone.slice(1);
    const secretHash = createHmac("sha256", secret).update(username + clientId).digest("base64");
    if (route === "start") {
      await reserveDelivery(phone, secret);
      try {
        await cognito.send(new SignUpCommand({
          ClientId: clientId, SecretHash: secretHash, Username: username,
          Password: `Aa5!${randomBytes(32).toString("hex")}`, UserAttributes: [{ Name: "phone_number", Value: phone }]
        }));
      } catch (error) {
        if (error.name !== "UsernameExistsException") throw error;
      }
      const result = await cognito.send(new InitiateAuthCommand({
        ClientId: clientId, AuthFlow: "CUSTOM_AUTH",
        AuthParameters: { USERNAME: username, SECRET_HASH: secretHash }
      }));
      return response(200, challenge(result));
    }

    const result = await cognito.send(new RespondToAuthChallengeCommand({
      ClientId: clientId, ChallengeName: "CUSTOM_CHALLENGE", Session: input.session,
      ChallengeResponses: { USERNAME: username, SECRET_HASH: secretHash, ANSWER: input.code }
    }));
    if (result.AuthenticationResult?.AccessToken) return response(200, { verified: true });
    return response(422, { ...challenge(result), error: "The code was not accepted. Check it or request a new one." });
  } catch (error) {
    if (error.name === "ConditionalCheckFailedException" || error.name === "TooManyRequestsException") {
      return response(429, { error: "Too many requests. Wait before requesting another code." });
    }
    if (route === "verify" && ["NotAuthorizedException", "InvalidParameterException"].includes(error.name)) {
      return response(400, { error: "This verification session has ended. Request a new code." });
    }
    return response(502, { error: "WhatsApp verification is temporarily unavailable." });
  }
}
