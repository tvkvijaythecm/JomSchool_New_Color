import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

const lifetime = 300_000;
const maxAttempts = 5;
const digest = (phone, otp, expires) => createHmac("sha256", process.env.SENDZEN_API_KEY)
  .update(`jk-campus-otp:${phone}:${otp}:${expires}`).digest("hex");

export async function createChallenge(event, send = sendWhatsApp) {
  const { request, response } = event;
  const phone = request.userAttributes?.phone_number;
  if (request.userNotFound || !/^\+[1-9]\d{7,14}$/.test(phone ?? "")) throw Error("Challenge unavailable");

  const previous = request.session.at(-1)?.challengeMetadata;
  let metadata = previous;
  if (!previous) {
    const otp = String(randomInt(1_000_000)).padStart(6, "0");
    const expires = Date.now() + lifetime;
    await send(phone, otp);
    // Cognito stores metadata in its opaque session. It is never returned as a public parameter.
    metadata = `${digest(phone, otp, expires)}:${expires}`;
  }
  const [answer, expires] = metadata.split(":");
  response.challengeMetadata = metadata;
  response.privateChallengeParameters = { answer, expires };
  response.publicChallengeParameters = { expires };
  return event;
}

export async function sendWhatsApp(phone, otp) {
  const parameter = { type: "text", text: otp };
  const response = await fetch("https://api.sendzen.io/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${process.env.SENDZEN_API_KEY}`
    },
    body: JSON.stringify({
      from: process.env.WHATSAPP_FROM,
      to: phone,
      type: "template",
      template: {
        name: process.env.WHATSAPP_TEMPLATE_NAME,
        lang_code: process.env.WHATSAPP_LANG_CODE,
        components: [
          { type: "body", parameters: [parameter] },
          { type: "button", sub_type: "url", index: 0, parameters: [parameter] }
        ]
      }
    }),
    signal: AbortSignal.timeout(3500)
  });
  if (!response.ok) throw Error("WhatsApp delivery failed");
}

export async function handler(event) {
  const { request, response } = event;
  switch (event.triggerSource) {
    case "PreSignUp_SignUp":
      response.autoConfirmUser = true;
      return event;
    case "DefineAuthChallenge_Authentication": {
      const last = request.session.at(-1);
      response.issueTokens = !request.userNotFound && last?.challengeName === "CUSTOM_CHALLENGE" && last.challengeResult === true;
      response.failAuthentication = !response.issueTokens && (request.userNotFound || request.session.length >= maxAttempts);
      if (!response.issueTokens && !response.failAuthentication) response.challengeName = "CUSTOM_CHALLENGE";
      return event;
    }
    case "CreateAuthChallenge_Authentication":
      return createChallenge(event);
    case "VerifyAuthChallengeResponse_Authentication": {
      const { answer, expires } = request.privateChallengeParameters ?? {};
      response.answerCorrect = /^\d{6}$/.test(request.challengeAnswer) && /^[a-f0-9]{64}$/.test(answer) &&
        Date.now() < Number(expires) && timingSafeEqual(Buffer.from(answer), Buffer.from(
          digest(request.userAttributes?.phone_number, request.challengeAnswer, expires)
        ));
      return event;
    }
    default: throw Error("Unexpected Cognito trigger");
  }
}
