import { attemptMatchForTransaction } from "./matchingService.js";

// Webhooks arrive at least once. When a payment was already saved, an earlier
// attempt may have failed before matching, so match again if it's still
// unmatched (spec 021, AC1). An already matched payment is left alone (AC2).
export async function handleDuplicatePayment(prisma, res, paymentReferenceId) {
  const existing = await prisma.transaction.findUnique({
    where: { paymentReferenceId },
    include: { receipt: true },
  });
  let matched = Boolean(existing?.receipt);
  if (existing && !existing.receipt) {
    matched = Boolean(await attemptMatchForTransaction(existing));
  }
  return res.status(200).json({ received: true, duplicate: true, matched });
}

// Never echo internal error messages to an unauthenticated caller (AC6).
export function internalError(res, provider, ref, err) {
  console.error(`${provider} webhook ${ref ?? "(no id)"} failed: ${err?.stack || err}`);
  return res.status(500).json({ error: "Internal error" });
}
