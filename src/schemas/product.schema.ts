import { z } from "zod";
import { paginationSchema } from "./pagination.schema";

export const createProductSchema = z.object({
  name: z.string().min(2, "O nome deve ter ao menos dois caracteres"),
  description: z.string().optional(),
  sku: z.string().min(2, "SKU é obrigatório"),
  unitPrice: z.coerce.number().positive("O preço de venda deve ser positivo"),
  costPrice: z.coerce.number().positive("O preço de custo deve ser positivo"),
  unit: z.string().min(1),
  categoryId: z.string().uuid("Categoria inválida").optional(),
  supplierId: z.string().uuid("Fornecedor inválido").optional(),
});

export const updateProductSchema = createProductSchema
  .extend({ active: z.boolean() })
  .partial();

export const productFilterSchema = paginationSchema.extend({
  categoryId: z.string().uuid().optional(),
  supplierId: z.string().uuid().optional(),
  // z.coerce.boolean() usaria Boolean(valor), e Boolean("false") é true — por isso o enum explícito
  active: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  orderBy: z.enum(["name", "unitPrice", "createdAt"]).default("name"),
});

export type CreateProductInput = z.infer<typeof createProductSchema>;
