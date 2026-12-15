// Spec 021: safe webhook retries. One test per acceptance criterion.
import inject from "light-my-request";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

// Every module does `new PrismaClient()`; they all get this one fake.
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  linkedCard: { findUnique: vi.fn() },
  transaction: { create: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  receipt: { findFirst: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    constructor() {
      return db;
    }
  },
}));

const stripe = vi.hoisted(() => ({
  webhooks: { constructEvent: vi.fn() },
  paymentMethods: { retrieve: vi.fn() },
}));
vi.mock("../src/utils/stripeClient.js", () => ({ getStripeClient: () => stripe }));

const braintreeParse = vi.hoisted(() => vi.fn());
vi.mock("braintree", () => ({
  default: {
    BraintreeGateway: class {
      constructor() {
        this.webhookNotification = { parse: braintreeParse };
      }
    },
    Environment: { Sandbox: "sandbox" },
    WebhookNotification: { Kind: { TransactionSettled: "transaction_settled" } },
  },
}));

const push = vi.hoisted(() => vi.fn());
vi.mock("../src/utils/pushNotifications.js", () => ({ sendPushNotification: push }));

const { createApp } = await import("../src/app.js");

const ENV = {
  JWT_SECRET: "test-jwt-secret",
  POS_API_KEY: "test-pos-key-for-tests",
  PSP_API_KEY: "test-psp-key-for-tests",
  STRIPE_WEBHOOK_SECRET: "whsec_test",
  BRAINTREE_MERCHANT_ID: "m",
  BRAINTREE_PUBLIC_KEY: "pub",
  BRAINTREE_PRIVATE_KEY: "priv",
  ZETTLE_WEBHOOK_SHARED_SECRET: "zettle-secret",
};
let saved;
beforeEach(() => {
  saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
  Object.assign(process.env, ENV);
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  vi.restoreAllMocks();
});

const NOW = new Date("2026-12-15T12:00:00Z");
const duplicate = () => Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
const txRow = (extra = {}) => ({
  id: "tx1",
  userId: "u1",
  merchant: "Kaféet",
  amount: 86,
  currency: "SEK",
  timestamp: NOW,
  paymentReferenceId: "pi_1",
  ...extra,
});

async function stripeDelivery() {
  stripe.webhooks.constructEvent.mockReturnValue({
    type: "payment_intent.succeeded",
    data: {
      object: {
        id: "pi_1",
        amount: 8600,
        currency: "sek",
        created: NOW.getTime() / 1000,
        payment_method: "pm_1",
        metadata: {},
      },
    },
  });
  const res = await inject(createApp(), {
    method: "POST",
    url: "/api/psp/stripe/webhook",
    payload: "{}",
    headers: { "content-type": "application/json", "stripe-signature": "sig" },
  });
  return { status: res.statusCode, body: res.json(), text: res.payload };
}

async function braintreeDelivery() {
  braintreeParse.mockResolvedValue({
    kind: "transaction_settled",
    transaction: {
      id: "bt_1",
      amount: "86.00",
      currencyIsoCode: "sek",
      createdAt: NOW.toISOString(),
      merchantAccountId: "acc",
      customFields: { qvittoUserId: "u1" },
    },
  });
  const res = await inject(createApp(), {
    method: "POST",
    url: "/api/psp/braintree/webhook",
    payload: "bt_signature=s&bt_payload=p",
    headers: { "content-type": "application/x-www-form-urlencoded" },
  });
  return { status: res.statusCode, body: res.json(), text: res.payload };
}

function linkedCard() {
  stripe.paymentMethods.retrieve.mockResolvedValue({ card: { fingerprint: "fp" } });
  db.linkedCard.findUnique.mockResolvedValue({ userId: "u1" });
}

describe("AC1: a retry matches a payment that was saved but not matched", () => {
  test("AC1: Stripe", async () => {
    linkedCard();
    db.transaction.create.mockRejectedValue(duplicate());
    db.transaction.findUnique.mockResolvedValue(txRow({ receipt: null }));
    db.receipt.findFirst.mockResolvedValue({ id: "r1", transactionId: null });
    db.receipt.updateMany.mockResolvedValue({ count: 1 });

    const res = await stripeDelivery();

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ duplicate: true, matched: true });
    expect(db.transaction.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { paymentReferenceId: "pi_1" } })
    );
    expect(db.receipt.updateMany).toHaveBeenCalledWith({
      where: { id: "r1", transactionId: null },
      data: { transactionId: "tx1" },
    });
    expect(db.transaction.create).toHaveBeenCalledTimes(1);
  });

  test("AC1: Braintree", async () => {
    db.transaction.create.mockRejectedValue(duplicate());
    db.transaction.findUnique.mockResolvedValue(txRow({ paymentReferenceId: "bt_1", receipt: null }));
    db.receipt.findFirst.mockResolvedValue({ id: "r1", transactionId: null });
    db.receipt.updateMany.mockResolvedValue({ count: 1 });

    const res = await braintreeDelivery();

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ duplicate: true, matched: true });
    expect(db.receipt.updateMany).toHaveBeenCalledTimes(1);
  });
});

test("AC2: a duplicate of an already matched payment changes nothing", async () => {
  linkedCard();
  db.transaction.create.mockRejectedValue(duplicate());
  db.transaction.findUnique.mockResolvedValue(txRow({ receipt: { id: "r1" } }));

  const res = await stripeDelivery();

  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ duplicate: true, matched: true });
  expect(db.receipt.findFirst).not.toHaveBeenCalled();
  expect(db.receipt.findMany).not.toHaveBeenCalled();
  expect(db.receipt.updateMany).not.toHaveBeenCalled();
});

test("AC3: a failed Stripe card lookup asks Stripe to retry and saves nothing", async () => {
  stripe.paymentMethods.retrieve.mockRejectedValue(new Error("Stripe is down"));

  const res = await stripeDelivery();

  expect(res.status).toBe(503);
  expect(db.transaction.create).not.toHaveBeenCalled();
});

test("AC4: a failed push still answers 200 and keeps the match", async () => {
  linkedCard();
  db.transaction.create.mockResolvedValue(txRow());
  db.receipt.findFirst.mockResolvedValue({ id: "r1", transactionId: null });
  db.receipt.updateMany.mockResolvedValue({ count: 1 });
  db.user.findUnique.mockResolvedValue({ id: "u1", pushToken: "ExponentPushToken[x]" });
  push.mockRejectedValue(new Error("push service down"));

  const res = await stripeDelivery();

  expect(push).toHaveBeenCalled();
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ matched: true });
});

describe("AC5: matching gives up quietly when another request won", () => {
  test("AC5: the receipt was matched in the meantime", async () => {
    linkedCard();
    db.transaction.create.mockResolvedValue(txRow());
    db.receipt.findFirst.mockResolvedValue({ id: "r1", transactionId: null });
    db.receipt.updateMany.mockResolvedValue({ count: 0 });

    const res = await stripeDelivery();

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ matched: false });
    expect(push).not.toHaveBeenCalled();
  });

  test("AC5: the transaction got another receipt in the meantime", async () => {
    linkedCard();
    db.transaction.create.mockResolvedValue(txRow());
    db.receipt.findFirst.mockResolvedValue({ id: "r1", transactionId: null });
    db.receipt.updateMany.mockRejectedValue(duplicate());

    const res = await stripeDelivery();

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ matched: false });
  });
});

describe("AC6: unexpected failures don't leak internals", () => {
  const secret = "connect ECONNREFUSED db.internal:5432";

  test("AC6: Stripe", async () => {
    linkedCard();
    db.transaction.create.mockRejectedValue(new Error(secret));
    const res = await stripeDelivery();
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: "Internal error" });
  });

  test("AC6: Braintree", async () => {
    db.transaction.create.mockRejectedValue(new Error(secret));
    const res = await braintreeDelivery();
    expect(res.status).toBe(500);
    expect(res.text).not.toContain("ECONNREFUSED");
  });

  test("AC6: Zettle", async () => {
    db.transaction.create.mockRejectedValue(new Error(secret));
    const res = await inject(createApp(), {
      method: "POST",
      url: "/api/psp/zettle/webhook?secret=zettle-secret&testUserId=u1",
      payload: {
        organizationUuid: "org-1234567890",
        eventName: "PurchaseCreated",
        timestamp: NOW.toISOString(),
        payload: JSON.stringify({ purchaseUuid: "z1", currency: "sek", amount: 8600, vatAmount: 1720, products: [] }),
      },
    });
    expect(res.statusCode).toBe(500);
    expect(res.json()).toEqual({ error: "Internal error" });
  });
});
