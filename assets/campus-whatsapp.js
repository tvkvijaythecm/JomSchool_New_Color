// Set this to the deployed VerificationApiUrl. The URL is public; credentials stay in AWS.
export const whatsappApiUrl = "";

export async function whatsappRequest(route, payload) {
  if (!whatsappApiUrl) throw Error("WhatsApp verification is not configured for this deployment.");
  let response;
  try {
    response = await fetch(`${whatsappApiUrl.replace(/\/$/, "")}/${route}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    throw Error("Could not reach WhatsApp verification. Try again.");
  }
  const result = await response.json().catch(() => ({}));
  if (!response.ok && !(route === "verify" && response.status === 422 && result.session)) {
    throw Error(result.error ?? "WhatsApp verification is temporarily unavailable.");
  }
  return result;
}
