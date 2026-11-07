import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";

export async function GET() {
  try {
    const lowStock = await prisma.stock.findMany({
      where: { quantity: { lte: prisma.stock.fields.minQuantity } },
      include: { product: { select: { id: true, name: true, sku: true } } },
      orderBy: { quantity: "asc" },
    });

    return NextResponse.json(lowStock);
  } catch (error) {
    return handleApiError(error);
  }
}
