import { PrismaClient } from "@prisma/client";
import { sendPushNotification } from "../utils/pushNotifications.js";

const prisma = new PrismaClient();

const MATCH_WINDOW_MS = 5 * 60 * 1000;

// The match is already saved when this runs, so a failed push must not fail
// the webhook: the provider would retry, see a duplicate and stop (spec 021).
async function notifyMatch(transaction) {
  try {
    const user = await prisma.user.findUnique({ where: { id: transaction.userId } });
    await sendPushNotification(
      user?.pushToken,
      "Nytt kvitto mottaget",
      `${transaction.merchant} – ${transaction.amount.toFixed(2)} ${transaction.currency}`
    );
  } catch (err) {
    console.error(`Push for transaction ${transaction.id} failed: ${err.message}`);
  }
}

// Attaches a receipt to a transaction only if neither side was matched in the
// meantime. Returns false when another request got there first (spec 021).
async function attach(receiptId, transactionId) {
  try {
    const { count } = await prisma.receipt.updateMany({
      where: { id: receiptId, transactionId: null },
      data: { transactionId },
    });
    return count === 1;
  } catch (err) {
    // The transaction already has a receipt (transactionId is unique).
    if (err.code === "P2002") return false;
    throw err;
  }
}

// An ambiguous fallback (0 or >1 candidates) is treated as no match — a wrong
// auto-match is worse than leaving both sides pending for manual reconciliation.
function pickUnambiguousCandidate(candidates) {
  return candidates.length === 1 ? candidates[0] : null;
}

export async function attemptMatchForReceipt(receipt) {
  let transaction;

  if (receipt.posReferenceId) {
    transaction = await prisma.transaction.findFirst({
      where: {
        paymentReferenceId: receipt.posReferenceId,
        receipt: { is: null },
      },
    });
  } else {
    const candidates = await prisma.transaction.findMany({
      where: {
        receipt: { is: null },
        amount: receipt.total,
        currency: receipt.currency,
        timestamp: {
          gte: new Date(receipt.timestamp.getTime() - MATCH_WINDOW_MS),
          lte: new Date(receipt.timestamp.getTime() + MATCH_WINDOW_MS),
        },
      },
    });
    transaction = pickUnambiguousCandidate(candidates);
  }

  if (!transaction) return null;

  if (!(await attach(receipt.id, transaction.id))) return null;

  await notifyMatch(transaction);

  return transaction;
}

export async function attemptMatchForTransaction(transaction) {
  let receipt;

  if (transaction.paymentReferenceId) {
    receipt = await prisma.receipt.findFirst({
      where: {
        posReferenceId: transaction.paymentReferenceId,
        transactionId: null,
      },
    });
  } else {
    const candidates = await prisma.receipt.findMany({
      where: {
        transactionId: null,
        total: transaction.amount,
        currency: transaction.currency,
        timestamp: {
          gte: new Date(transaction.timestamp.getTime() - MATCH_WINDOW_MS),
          lte: new Date(transaction.timestamp.getTime() + MATCH_WINDOW_MS),
        },
      },
    });
    receipt = pickUnambiguousCandidate(candidates);
  }

  if (!receipt) return null;

  if (!(await attach(receipt.id, transaction.id))) return null;

  await notifyMatch(transaction);

  return receipt;
}
