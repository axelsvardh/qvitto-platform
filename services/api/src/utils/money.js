// Spec 020: money is stored as integer öre (constitution §4). Clients still
// send and read kronor, so conversion happens here, at the edge of the API.

// Kronor (number or numeric string) to öre. Throws on anything that isn't a
// finite number, so a bad amount never reaches the database.
export function toOre(kronor) {
  const n = typeof kronor === "string" && kronor.trim() !== "" ? Number(kronor) : kronor;
  if (typeof n !== "number" || !Number.isFinite(n)) {
    throw new TypeError(`Not a valid amount: ${JSON.stringify(kronor)}`);
  }
  return Math.round(n * 100);
}

export const fromOre = (ore) => (ore == null ? ore : ore / 100);

// "86.00 SEK", for push notifications.
export const formatAmount = (ore, currency) => `${(ore / 100).toFixed(2)} ${currency}`;

const KRONOR_FIELDS = {
  amountOre: "amount",
  totalOre: "total",
  vatOre: "vat",
  unitPriceOre: "unitPrice",
  totalPriceOre: "totalPrice",
};

// Adds the kronor fields clients already read (amount, total, vat, unitPrice,
// totalPrice) next to the öre fields, on a row and everything nested in it.
export function withKronor(value) {
  if (Array.isArray(value)) return value.map(withKronor);
  if (value === null || typeof value !== "object" || value instanceof Date) return value;
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    out[key] = withKronor(v);
    if (key in KRONOR_FIELDS) out[KRONOR_FIELDS[key]] = fromOre(v);
  }
  return out;
}
