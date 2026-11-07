import { z } from "zod";

export const updateStockSchema = z.object({
  quantity: z.number().int().min(0),
  minQuantity: z.number().int().min(0).optional(),
});
