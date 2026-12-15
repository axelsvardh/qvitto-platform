import express from "express";
import cors from "cors";
import helmet from "helmet";
import { getAllTransactions, createTransaction } from "./api/transactions.js";
import { registerUser, loginUser } from "./api/auth.js";
import { authenticateToken } from "./middleware/auth.js";
import { bankWebhook, pspWebhook } from "./api/transactions.js";
import { savePushToken } from "./api/auth.js";
import { submitPosReceipt } from "./api/receipts.js";
import { requireApiKey } from "./middleware/apiKey.js";
import { handleStripeWebhook } from "./api/stripeWebhook.js";
import { handleZettleWebhook } from "./api/zettleWebhook.js";
import { handleBraintreeWebhook } from "./api/braintreeWebhook.js";
import { createSetupIntent, confirmCardLink } from "./api/cards.js";
import { createLocation, chargeReader } from "./api/braintreeCharge.js";
import { createTestPayment } from "./api/devPayments.js";
import { assertRequiredEnv } from "./config.js";
import { handleTallyWebhook } from "./api/waitlist.js";

// Builds the Express app with every route. server.js listens on it; tests
// import it directly.
export function createApp() {
  assertRequiredEnv();
  const app = express();

  // Stripe signature verification needs the raw, unparsed request body, and
  // Braintree posts application/x-www-form-urlencoded (not JSON) — the global
  // JSON parser must skip both routes (each gets its own parser below).
  app.use((req, res, next) => {
    if (
      req.originalUrl === "/api/psp/stripe/webhook" ||
      req.originalUrl === "/api/psp/braintree/webhook" ||
      req.originalUrl === "/api/waitlist/tally"
    ) {
      return next();
    }
    express.json()(req, res, next);
  });
  app.use(cors({
    origin: "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"]
  }));
  app.use(helmet());

  // --- Test route ---
  app.get("/", (req, res) => {
    res.send("Kvitto backend live!");
  });

  // Public on purpose (spec 002): hosting health checks and the deploy
  // workflow use it. `commit` tells the workflow which version is live.
  app.get("/health", (req, res) => {
    res.json({ status: "ok", commit: process.env.RENDER_GIT_COMMIT || null });
  });

  app.get("/api/transactions", authenticateToken, getAllTransactions);
  app.post("/api/transactions", authenticateToken, createTransaction);

  // AUTH ROUTES
  app.post("/api/register", registerUser);
  app.post("/api/login", loginUser);

  app.post("/api/pos/receipts", requireApiKey("POS_API_KEY"), submitPosReceipt);
  app.post("/api/psp/webhook", requireApiKey("PSP_API_KEY"), pspWebhook);
  app.post(
    "/api/psp/stripe/webhook",
    express.raw({ type: "application/json" }),
    handleStripeWebhook
  );
  app.post("/api/psp/zettle/webhook", handleZettleWebhook);
  app.post(
    "/api/psp/braintree/webhook",
    express.urlencoded({ extended: false }),
    handleBraintreeWebhook
  );
  app.post(
    "/api/braintree/locations",
    requireApiKey("BRAINTREE_CHARGE_API_KEY"),
    createLocation
  );
  app.post(
    "/api/braintree/charge",
    requireApiKey("BRAINTREE_CHARGE_API_KEY"),
    chargeReader
  );

  // Public on purpose (spec 022): Tally calls it, and the signature check
  // inside is the authentication. Needs the raw body for that check.
  app.post("/api/waitlist/tally", express.raw({ type: "application/json" }), handleTallyWebhook);

  app.post("/api/push-token", authenticateToken, savePushToken);

  app.post("/api/cards/setup-intent", authenticateToken, createSetupIntent);
  app.post("/api/cards/link", authenticateToken, confirmCardLink);

  // Opt-in only (fails closed): fires real Stripe test-mode payments, so it must
  // never be reachable unless someone explicitly turns it on in that environment.
  if (process.env.ENABLE_DEV_ENDPOINTS === "true") {
    app.post("/api/dev/test-payment", requireApiKey("POS_API_KEY"), createTestPayment);
    // Simulated bank feed: creates transactions for any customer, so it's a
    // dev tool, not a public endpoint.
    app.post("/api/bank/webhook", requireApiKey("POS_API_KEY"), bankWebhook);
  }

  return app;
}
