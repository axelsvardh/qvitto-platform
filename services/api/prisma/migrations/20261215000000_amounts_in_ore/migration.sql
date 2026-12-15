-- Spec 020: store money as integer öre (constitution §4).
-- Renames each column and converts the kronor value in place, so existing rows
-- keep their amounts: 86.5 kr becomes 8650 öre. ROUND guards against float
-- noise such as 15.899999999.

ALTER TABLE "Transaction" RENAME COLUMN "amount" TO "amountOre";
ALTER TABLE "Transaction" ALTER COLUMN "amountOre" TYPE INTEGER USING ROUND("amountOre" * 100)::INTEGER;

ALTER TABLE "Receipt" RENAME COLUMN "total" TO "totalOre";
ALTER TABLE "Receipt" ALTER COLUMN "totalOre" TYPE INTEGER USING ROUND("totalOre" * 100)::INTEGER;
ALTER TABLE "Receipt" RENAME COLUMN "vat" TO "vatOre";
ALTER TABLE "Receipt" ALTER COLUMN "vatOre" TYPE INTEGER USING ROUND("vatOre" * 100)::INTEGER;

ALTER TABLE "ReceiptItem" RENAME COLUMN "unitPrice" TO "unitPriceOre";
ALTER TABLE "ReceiptItem" ALTER COLUMN "unitPriceOre" TYPE INTEGER USING ROUND("unitPriceOre" * 100)::INTEGER;
ALTER TABLE "ReceiptItem" RENAME COLUMN "totalPrice" TO "totalPriceOre";
ALTER TABLE "ReceiptItem" ALTER COLUMN "totalPriceOre" TYPE INTEGER USING ROUND("totalPriceOre" * 100)::INTEGER;
