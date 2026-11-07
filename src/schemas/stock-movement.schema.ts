import { z } from "zod";
import { paginationSchema } from "./pagination.schema";

export const stockMovementFilterSchema = paginationSchema.extend({
  productId: z.string().uuid().optional(),
  type: z.enum(["IN", "OUT"]).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
});
