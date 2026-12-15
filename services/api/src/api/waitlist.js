import crypto from "crypto";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UTM = { utm_source: "utmSource", utm_medium: "utmMedium", utm_content: "utmContent" };

function sameSignature(given, body, secret) {
  const want = Buffer.from(crypto.createHmac("sha256", secret).update(body).digest("base64"));
  const got = Buffer.from(given);
  return got.length === want.length && crypto.timingSafeEqual(got, want);
}

// Tally signs a base64 HMAC-SHA256 of the JSON payload. Its docs compute it
// over JSON.stringify of the parsed body, so accept that as well as the raw
// bytes (they're the same when Tally sends compact JSON).
export function verifyTallySignature(rawBody, signature, secret) {
  if (!signature || !secret) return false;
  if (sameSignature(signature, rawBody, secret)) return true;
  try {
    return sameSignature(signature, JSON.stringify(JSON.parse(rawBody)), secret);
  } catch {
    return false;
  }
}

// Pulls out only what the waitlist keeps: the email and the ad tags.
export function signupFromTally(payload) {
  const data = payload?.data;
  const fields = Array.isArray(data?.fields) ? data.fields : [];
  const emailField = fields.find((f) => f.type === "INPUT_EMAIL");
  const email = typeof emailField?.value === "string" ? emailField.value.trim().toLowerCase() : "";
  if (!data?.responseId || !EMAIL.test(email)) return null;

  const signup = {
    email,
    tallyResponseId: String(data.responseId),
    submittedAt: new Date(data.createdAt ?? payload.createdAt ?? Date.now()),
  };
  for (const f of fields) {
    const column = f.type === "HIDDEN_FIELDS" && UTM[f.label];
    if (column && typeof f.value === "string" && f.value) signup[column] = f.value.slice(0, 100);
  }
  return signup;
}

// POST /api/waitlist/tally. Public, but only signed Tally calls get through.
export const handleTallyWebhook = async (req, res) => {
  const secret = process.env.TALLY_SIGNING_SECRET;
  if (!secret) return res.status(503).json({ error: "Not configured" });

  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  if (!verifyTallySignature(raw, req.headers["tally-signature"], secret)) {
    return res.status(401).json({ error: "Invalid signature" });
  }

  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    return res.status(400).json({ error: "Malformed JSON" });
  }
  if (payload.eventType !== "FORM_RESPONSE") {
    return res.status(200).json({ received: true, ignored: payload.eventType ?? null });
  }

  const signup = signupFromTally(payload);
  if (!signup) {
    console.error(`Tally webhook: response without a valid email (event ${payload.eventId})`);
    return res.status(422).json({ error: "No valid email in the response" });
  }

  try {
    await prisma.waitlistSignup.create({ data: signup });
    return res.status(201).json({ received: true });
  } catch (err) {
    // A retried delivery (same response) or the same email signing up again:
    // they're already on the list, so this is a success.
    if (err.code === "P2002") return res.status(200).json({ received: true, duplicate: true });
    console.error(`Tally webhook ${signup.tallyResponseId} failed: ${err.stack || err}`);
    return res.status(500).json({ error: "Internal error" });
  }
};

// Right to erasure: removes one person from the waitlist. Used by
// scripts/delete-waitlist-signup.js. Returns how many rows were removed.
export async function deleteWaitlistSignup(client, email) {
  const { count } = await client.waitlistSignup.deleteMany({
    where: { email: String(email).trim().toLowerCase() },
  });
  return count;
}
