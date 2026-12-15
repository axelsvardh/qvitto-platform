// Spec 020: amounts stored as integer öre. One test per acceptance criterion.
import { readFileSync } from "node:fs";
import jwt from "jsonwebtoken";
import inject from "light-my-request";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { toOre, withKronor } from "../src/utils/money.js";

// Every module does `new PrismaClient()`; they all get this one fake.
const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  linkedCard: { findUnique: vi.fn() },
  transaction: { create: vi.fn(), findUnique: vi.fn(), findFirst: vi.fn(), findMany: vi.fn() },
  receipt: { create: vi.fn(), findFirst: vi.fn(), findMany: vi.fn(), updateMany: vi.fn() },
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

vi.mock("../src/utils/pushNotifications.js", () => ({ sendPushNotification: vi.fn() }));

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
  // Echo what the handler writes, so tests can read the saved values.
  db.transaction.create.mockImplementation(async ({ data }) => ({ id: "tx1", ...data }));
  db.receipt.create.mockImplementation(async ({ data }) => ({ id: "r1", ...data }));
  db.receipt.findFirst.mockResolvedValue(null);
  db.receipt.findMany.mockResolvedValue([]);
  db.transaction.findMany.mockResolvedValue([]);
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  vi.restoreAllMocks();
});

const NOW = new Date("2026-12-15T12:00:00Z");
const savedTx = () => db.transaction.create.mock.calls[0][0].data;
const savedReceipt = () => db.receipt.create.mock.calls[0][0].data;

async function call(method, url, { body, headers } = {}) {
  const res = await inject(createApp(), { method, url, payload: body, headers });
  let json;
  try {
    json = res.json();
  } catch {
    json = undefined;
  }
  return { status: res.statusCode, body: json };
}
const pos = { "x-api-key": ENV.POS_API_KEY };
const psp = { "x-api-key": ENV.PSP_API_KEY };

test("AC1: every money column is an integer in öre", () => {
  const schema = readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
  expect(schema).not.toMatch(/\bFloat\b/);
  for (const field of ["amountOre", "totalOre", "vatOre", "unitPriceOre", "totalPriceOre"]) {
    expect(schema).toMatch(new RegExp(`\\b${field}\\s+Int\\b`));
  }
});

describe("AC2: each provider's amount is saved as the right number of öre", () => {
  test("AC2: Stripe minor units are kept as they are", async () => {
    stripe.paymentMethods.retrieve.mockResolvedValue({ card: { fingerprint: "fp" } });
    db.linkedCard.findUnique.mockResolvedValue({ userId: "u1" });
    stripe.webhooks.constructEvent.mockReturnValue({
      type: "payment_intent.succeeded",
      data: { object: { id: "pi_1", amount: 8650, currency: "sek", created: NOW / 1000, payment_method: "pm", metadata: {} } },
    });
    await call("POST", "/api/psp/stripe/webhook", {
      body: "{}",
      headers: { "content-type": "application/json", "stripe-signature": "s" },
    });
    expect(savedTx().amountOre).toBe(8650);
  });

  test("AC2: Braintree kronor strings are converted", async () => {
    braintreeParse.mockResolvedValue({
      kind: "transaction_settled",
      transaction: { id: "bt", amount: "86.50", currencyIsoCode: "sek", createdAt: NOW, customFields: { qvittoUserId: "u1" } },
    });
    await call("POST", "/api/psp/braintree/webhook", {
      body: "bt_signature=s&bt_payload=p",
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    expect(savedTx().amountOre).toBe(8650);
  });

  test("AC2: Zettle minor units are kept, on the receipt and its items too", async () => {
    await call("POST", "/api/psp/zettle/webhook?secret=zettle-secret&testUserId=u1", {
      body: {
        organizationUuid: "org-1234567890",
        eventName: "PurchaseCreated",
        timestamp: NOW.toISOString(),
        payload: JSON.stringify({
          purchaseUuid: "z1", currency: "sek", amount: 4770, vatAmount: 954,
          products: [{ name: "Mjölk", quantity: 3, unitPrice: 1590 }],
        }),
      },
    });
    const tx = savedTx();
    expect(tx.amountOre).toBe(4770);
    expect(tx.receipt.create).toMatchObject({ totalOre: 4770, vatOre: 954 });
    expect(tx.receipt.create.items.create[0]).toMatchObject({ unitPriceOre: 1590, totalPriceOre: 4770 });
  });

  test("AC2: POS receipts in kronor are converted, items included", async () => {
    await call("POST", "/api/pos/receipts", {
      headers: pos,
      body: {
        merchant: "ICA", amount: 47.7, currency: "SEK", timestamp: NOW.toISOString(),
        items: [{ itemName: "Mjölk", quantity: 3, unitPrice: 15.9 }],
      },
    });
    expect(savedReceipt().totalOre).toBe(4770);
    expect(savedReceipt().items.create[0]).toMatchObject({ unitPriceOre: 1590, totalPriceOre: 4770 });
  });
});

test("AC3: matching compares exact öre, so float noise can't break a match", async () => {
  // 0.1 + 0.2 is 0.30000000000000004 as a float.
  await call("POST", "/api/psp/webhook", {
    headers: psp,
    body: { userId: "u1", merchant: "Kiosk", amount: 0.1 + 0.2, currency: "SEK", timestamp: NOW.toISOString() },
  });
  expect(savedTx().amountOre).toBe(30);
  expect(db.receipt.findMany).toHaveBeenCalledWith({
    where: expect.objectContaining({ totalOre: 30, currency: "SEK" }),
  });
});

test("AC4: API answers keep the kronor fields next to the öre fields", async () => {
  db.transaction.findMany.mockResolvedValue([
    {
      id: "tx1", amountOre: 8650, currency: "SEK", timestamp: NOW,
      receipt: { id: "r1", totalOre: 8650, vatOre: 1730, items: [{ unitPriceOre: 1590, totalPriceOre: 4770 }] },
    },
  ]);
  const token = jwt.sign({ userId: "u1" }, ENV.JWT_SECRET);

  const res = await call("GET", "/api/transactions", { headers: { authorization: `Bearer ${token}` } });

  expect(res.status).toBe(200);
  const [tx] = res.body;
  expect(tx).toMatchObject({ amount: 86.5, amountOre: 8650, timestamp: NOW.toISOString() });
  expect(tx.receipt).toMatchObject({ total: 86.5, vat: 17.3, totalOre: 8650 });
  expect(tx.receipt.items[0]).toMatchObject({ unitPrice: 15.9, totalPrice: 47.7 });
});

describe("AC5: an amount that isn't a number is refused and nothing is saved", () => {
  test("AC5: POS receipt", async () => {
    const res = await call("POST", "/api/pos/receipts", {
      headers: pos,
      body: { merchant: "ICA", amount: "lots", currency: "SEK", timestamp: NOW.toISOString() },
    });
    expect(res.status).toBe(400);
    expect(db.receipt.create).not.toHaveBeenCalled();
  });

  test("AC5: PSP transaction", async () => {
    const res = await call("POST", "/api/psp/webhook", {
      headers: psp,
      body: { userId: "u1", merchant: "Kiosk", currency: "SEK", timestamp: NOW.toISOString() },
    });
    expect(res.status).toBe(400);
    expect(db.transaction.create).not.toHaveBeenCalled();
  });

  test("AC5: the converter itself", () => {
    expect(toOre(15.9)).toBe(1590);
    expect(toOre("86.50")).toBe(8650);
    for (const bad of [undefined, null, "", "abc", NaN, Infinity, {}]) {
      expect(() => toOre(bad)).toThrow(TypeError);
    }
    expect(withKronor({ amountOre: null })).toEqual({ amountOre: null, amount: null });
  });
});
