import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { updateProductSchema } from "@/schemas/product.schema";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true } },
        supplier: { select: { id: true, name: true } },
        stock: true,
      },
    });
    if (!product) throw new ApiError(404, "Produto não encontrado");

    return NextResponse.json(product);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN", "STOCK");
    const { id } = await params;
    const data = updateProductSchema.parse(await request.json());

    const product = await prisma.product.update({ where: { id }, data });
    return NextResponse.json(product);
  } catch (error) {
    return handleApiError(error);
  }
}

// Produtos sem movimentações/vendas/compras são apagados de fato (o estoque vai junto, onDelete: Cascade).
// Produtos em uso são protegidos por FK e devolvem 409 — o caminho correto é inativar (PUT com active: false).
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN");
    const { id } = await params;

    await prisma.product.delete({ where: { id } });
    return NextResponse.json({ message: "Produto removido com sucesso" });
  } catch (error) {
    return handleApiError(error);
  }
}
