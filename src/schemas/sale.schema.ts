import { z } from "zod";
import { paginationSchema } from "./pagination.schema";

export const createSaleSchema = z.object({
  clientId: z.string().uuid("Cliente inválido"),
  discount: z.coerce.number().min(0).default(0),
  items: z
    .array(
      z.object({
        productId: z.string().uuid("Produto inválido"),
        quantity: z.number().int().positive(),
        discount: z.coerce.number().min(0).default(0),
      })
    )
    .nonempty("A venda precisa ter pelo menos um item")
    .refine(
      (items) => new Set(items.map((i) => i.productId)).size === items.length,
      "Não repita o mesmo produto em itens diferentes"
    ),
});

export const cancelSaleSchema = z.object({
  status: z.literal("CANCELED"),
});

export const saleFilterSchema = paginationSchema.extend({
  clientId: z.string().uuid().optional(),
  status: z.enum(["PENDING", "COMPLETED", "CANCELED"]).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});
