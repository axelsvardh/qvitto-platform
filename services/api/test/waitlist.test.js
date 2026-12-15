// Spec 022: keep waitlist signups in our database. One test per acceptance criterion.
import crypto from "node:crypto";
import inject from "light-my-request";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const db = vi.hoisted(() => ({
  waitlistSignup: { create: vi.fn(), deleteMany: vi.fn() },
}));
vi.mock("@prisma/client", () => ({
  PrismaClient: class {
    constructor() {
      return db;
    }
  },
}));

const { createApp } = await import("../src/app.js");
const { deleteWaitlistSignup } = await import("../src/api/waitlist.js");

const SECRET = "tally-test-secret";
const ENV = {
  JWT_SECRET: "test-jwt-secret",
  POS_API_KEY: "test-pos-key-for-tests",
  PSP_API_KEY: "test-psp-key-for-tests",
  TALLY_SIGNING_SECRET: SECRET,
};
let saved;
beforeEach(() => {
  saved = Object.fromEntries(Object.keys(ENV).map((k) => [k, process.env[k]]));
  Object.assign(process.env, ENV);
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.waitlistSignup.create.mockResolvedValue({ id: "w1" });
});
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  vi.restoreAllMocks();
});

const sign = (body, secret = SECRET) => crypto.createHmac("sha256", secret).update(body).digest("base64");

function tallyPayload({ email = "Elin@Mail.se ", responseId = "2wgx4n", extra = [] } = {}) {
  return {
    eventId: "evt-1",
    eventType: "FORM_RESPONSE",
    createdAt: "2026-12-16T09:00:00.000Z",
    data: {
      responseId,
      submissionId: responseId,
      respondentId: "resp-1",
      formId: "form-1",
      createdAt: "2026-12-16T09:00:00.000Z",
      fields: [
        { key: "q1", label: "E-post", type: "INPUT_EMAIL", value: email },
        { key: "h1", label: "utm_source", type: "HIDDEN_FIELDS", value: "meta" },
        { key: "h2", label: "utm_medium", type: "HIDDEN_FIELDS", value: "paid" },
        { key: "h3", label: "utm_content", type: "HIDDEN_FIELDS", value: "retur" },
        { key: "h4", label: "originPage", type: "HIDDEN_FIELDS", value: "/" },
        ...extra,
      ],
    },
  };
}

async function deliver(payload, { signature, secret } = {}) {
  const body = typeof payload === "string" ? payload : JSON.stringify(payload);
  const headers = { "content-type": "application/json" };
  const sig = signature ?? sign(body, secret);
  if (sig) headers["tally-signature"] = sig;
  const res = await inject(createApp(), { method: "POST", url: "/api/waitlist/tally", payload: body, headers });
  return { status: res.statusCode, body: res.json() };
}

test("AC1: a signed Tally signup is saved with only the email and ad tags", async () => {
  const res = await deliver(tallyPayload());

  expect(res.status).toBe(201);
  expect(db.waitlistSignup.create).toHaveBeenCalledWith({
    data: {
      email: "elin@mail.se",
      tallyResponseId: "2wgx4n",
      utmSource: "meta",
      utmMedium: "paid",
      utmContent: "retur",
      submittedAt: new Date("2026-12-16T09:00:00.000Z"),
    },
  });
});

describe("AC2: unsigned or wrongly signed calls are refused and save nothing", () => {
  test("AC2: no signature", async () => {
    const res = await deliver(tallyPayload(), { signature: "" });
    expect(res.status).toBe(401);
    expect(db.waitlistSignup.create).not.toHaveBeenCalled();
  });

  test("AC2: signed with another secret", async () => {
    const res = await deliver(tallyPayload(), { secret: "someone-else" });
    expect(res.status).toBe(401);
    expect(db.waitlistSignup.create).not.toHaveBeenCalled();
  });

  test("AC2: no signing secret configured", async () => {
    delete process.env.TALLY_SIGNING_SECRET;
    const res = await deliver(tallyPayload());
    expect(res.status).toBe(503);
    expect(db.waitlistSignup.create).not.toHaveBeenCalled();
  });

  test("AC2: a signature over re-serialized JSON (Tally's documented example) is accepted", async () => {
    const payload = tallyPayload();
    const pretty = JSON.stringify(payload, null, 2);
    const res = await deliver(pretty, { signature: sign(JSON.stringify(payload)) });
    expect(res.status).toBe(201);
  });
});

test("AC3: a retried delivery or a second signup with the same email is a success, not a duplicate row", async () => {
  db.waitlistSignup.create.mockRejectedValue(Object.assign(new Error("unique"), { code: "P2002" }));

  const res = await deliver(tallyPayload());

  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ duplicate: true });
});

test("AC4: a response without a valid email is refused", async () => {
  const res = await deliver(tallyPayload({ email: "not-an-email" }));

  expect(res.status).toBe(422);
  expect(db.waitlistSignup.create).not.toHaveBeenCalled();
});

test("AC5: a database failure answers 500 without details, so Tally retries", async () => {
  db.waitlistSignup.create.mockRejectedValue(new Error("connect ECONNREFUSED db.internal:5432"));

  const res = await deliver(tallyPayload());

  expect(res.status).toBe(500);
  expect(res.body).toEqual({ error: "Internal error" });
});

test("AC6: a person can be deleted from the waitlist by email", async () => {
  db.waitlistSignup.deleteMany.mockResolvedValue({ count: 1 });

  const count = await deleteWaitlistSignup(db, " Elin@Mail.se");

  expect(count).toBe(1);
  expect(db.waitlistSignup.deleteMany).toHaveBeenCalledWith({ where: { email: "elin@mail.se" } });
});
