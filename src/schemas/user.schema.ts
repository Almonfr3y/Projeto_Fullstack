import { z } from "zod";
import { paginationSchema } from "./pagination.schema";

const roleEnum = z.enum(["ADMIN", "SELLER", "STOCK"]);

export const createUserSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  email: z.string().email("E-mail inválido"),
  password: z.string().min(6, "A senha deve ter pelo menos 6 caracteres"),
  role: roleEnum.default("SELLER"),
});

export const updateUserSchema = createUserSchema
  .extend({ active: z.boolean() })
  .partial();

export const userFilterSchema = paginationSchema.extend({
  role: roleEnum.optional(),
  active: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
});
