import { PrismaClient } from "@prisma/client";
import { categorizeMerchant } from "./retailerService.js";
import { attemptMatchForReceipt } from "./matchingService.js";
import { toOre, withKronor } from "../utils/money.js";

const prisma = new PrismaClient();

// 🔹 Simulerad kvittoinlämning från POS
export const submitPosReceipt = async (req, res) => {
  try {
    const { merchant, amount, currency, timestamp, referenceId, storeAddress, items } = req.body;

    const totalOre = toOre(amount);
    const receipt = await prisma.receipt.create({
      data: {
        totalOre,
        vatOre: Math.round(totalOre * 0.25),
        source: "POS Simulator",
        merchant,
        currency,
        timestamp: new Date(timestamp),
        posReferenceId: referenceId ?? null,
        storeAddress,
        category: categorizeMerchant(merchant),
        items: items
          ? {
              create: items.map((item) => ({
                itemName: item.itemName,
                quantity: item.quantity,
                unitPriceOre: toOre(item.unitPrice),
                totalPriceOre: item.quantity * toOre(item.unitPrice),
              })),
            }
          : undefined,
      },
    });

    const matchResult = await attemptMatchForReceipt(receipt);

    res.status(201).json({ receipt: withKronor(receipt), matched: Boolean(matchResult) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
};
