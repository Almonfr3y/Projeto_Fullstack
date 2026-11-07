import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { cancelPurchaseSchema } from "@/schemas/purchase.schema";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const purchase = await prisma.purchase.findUnique({
      where: { id },
      include: {
        supplier: true,
        user: { select: { id: true, name: true, email: true } },
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
      },
    });
    if (!purchase) throw new ApiError(404, "Compra não encontrada");

    return NextResponse.json(purchase);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH — cancela a compra e RETIRA do estoque o que tinha entrado
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN");
    const { id } = await params;
    cancelPurchaseSchema.parse(await request.json());

    const purchase = await prisma.$transaction(async (tx) => {
      const existing = await tx.purchase.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!existing) throw new ApiError(404, "Compra não encontrada");
      if (existing.status === "CANCELED") {
        throw new ApiError(409, "Esta compra já foi cancelada");
      }

      for (const item of existing.items) {
        // só retira se o saldo ainda cobrir: parte da mercadoria pode já ter sido vendida
        const result = await tx.stock.updateMany({
          where: { productId: item.productId, quantity: { gte: item.quantity } },
          data: { quantity: { decrement: item.quantity } },
        });
        if (result.count === 0) {
          throw new ApiError(
            409,
            "Não é possível cancelar: parte da mercadoria já foi vendida (estoque insuficiente para estornar)"
          );
        }

        await tx.stockMovement.create({
          data: {
            type: "OUT",
            quantity: item.quantity,
            reason: "Cancelamento de compra",
            productId: item.productId,
            purchaseId: id,
          },
        });
      }

      return tx.purchase.update({ where: { id }, data: { status: "CANCELED" } });
    });

    return NextResponse.json(purchase);
  } catch (error) {
    return handleApiError(error);
  }
}
