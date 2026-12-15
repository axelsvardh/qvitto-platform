// Spec 022: delete one person from the waitlist when they ask (GDPR art. 17).
// Usage: DATABASE_URL=... node scripts/delete-waitlist-signup.js someone@example.com
// Also delete their response in Tally (form > Submissions), see the spec's plan.
import { PrismaClient } from "@prisma/client";
import { deleteWaitlistSignup } from "../src/api/waitlist.js";

const email = process.argv[2];
if (!email) {
  console.error("Usage: node scripts/delete-waitlist-signup.js <email>");
  process.exit(1);
}
const prisma = new PrismaClient();
const count = await deleteWaitlistSignup(prisma, email);
console.log(count ? `Deleted ${count} signup.` : "No signup with that email.");
await prisma.$disconnect();
