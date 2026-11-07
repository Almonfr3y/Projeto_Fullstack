import { z } from "zod";
import { paginationSchema } from "./pagination.schema";

export const createSupplierSchema = z.object({
  name: z.string().min(2, "O nome deve ter ao menos dois caracteres"),
  email: z.string().email("E-mail inválido").optional(),
  phone: z.string().min(10).max(11, "Telefone inválido").optional(),
  document: z
    .string()
    .regex(/^\d{11}$|^\d{14}$/, { message: "Documento inválido (CPF ou CNPJ)" })
    .optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().length(2, "UF deve ter 2 letras").optional(),
  zipCode: z.string().optional(),
});

export const updateSupplierSchema = createSupplierSchema
  .extend({ active: z.boolean() })
  .partial();

export const supplierFilterSchema = paginationSchema.extend({
  active: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
