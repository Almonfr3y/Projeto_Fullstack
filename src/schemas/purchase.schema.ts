import { z } from "zod";
import { paginationSchema } from "./pagination.schema";

export const createPurchaseSchema = z.object({
  supplierId: z.string().uuid("Fornecedor inválido"),
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Produto inválido"),
        quantity: z.number().int().positive(),
        unitCost: z.number().positive(),
      })
    )
    .nonempty("A compra precisa ter pelo menos um item")
    .refine(
      (items) => new Set(items.map((i) => i.productId)).size === items.length,
      "Não repita o mesmo produto em itens diferentes"
    ),
});

export const cancelPurchaseSchema = z.object({
  status: z.literal("CANCELED"),
});

export const purchaseFilterSchema = paginationSchema.extend({
  supplierId: z.string().uuid().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELED"]).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});
