import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { cancelSaleSchema } from "@/schemas/sale.schema";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const sale = await prisma.sale.findUnique({
      where: { id },
      include: {
        client: true,
        user: { select: { id: true, name: true, email: true } },
        items: { include: { product: { select: { id: true, name: true, sku: true } } } },
      },
    });
    if (!sale) throw new ApiError(404, "Venda não encontrada");

    return NextResponse.json(sale);
  } catch (error) {
    return handleApiError(error);
  }
}

// PATCH — cancela a venda e DEVOLVE ao estoque o que tinha saído
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN");
    const { id } = await params;
    cancelSaleSchema.parse(await request.json());

    const sale = await prisma.$transaction(async (tx) => {
      const existing = await tx.sale.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!existing) throw new ApiError(404, "Venda não encontrada");
      if (existing.status === "CANCELED") {
        throw new ApiError(409, "Esta venda já foi cancelada");
      }

      for (const item of existing.items) {
        await tx.stock.update({
          where: { productId: item.productId },
          data: { quantity: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            type: "IN",
            quantity: item.quantity,
            reason: "Cancelamento de venda",
            productId: item.productId,
            saleId: id,
          },
        });
      }

      return tx.sale.update({ where: { id }, data: { status: "CANCELED" } });
    });

    return NextResponse.json(sale);
  } catch (error) {
    return handleApiError(error);
  }
}
