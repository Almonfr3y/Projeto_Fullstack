import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { updateStockSchema } from "@/schemas/stock.schema";

// PUT /api/products/:id/stock — ajuste manual de estoque (correção de inventário)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN", "STOCK");
    const { id: productId } = await params;
    const { quantity, minQuantity } = updateStockSchema.parse(await request.json());

    const stock = await prisma.$transaction(async (tx) => {
      const current = await tx.stock.findUnique({ where: { productId } });
      if (!current) throw new ApiError(404, "Produto sem registro de estoque");

      const diff = quantity - current.quantity;

      const updated = await tx.stock.update({
        where: { productId },
        data: { quantity, ...(minQuantity !== undefined && { minQuantity }) },
      });

      if (diff !== 0) {
        await tx.stockMovement.create({
          data: {
            type: diff > 0 ? "IN" : "OUT",
            quantity: Math.abs(diff),
            reason: "Ajuste manual de estoque",
            productId,
          },
        });
      }

      return updated;
    });

    return NextResponse.json(stock);
  } catch (error) {
    return handleApiError(error);
  }
}
