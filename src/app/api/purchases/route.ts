import { NextRequest, NextResponse } from "next/server";
import { prisma, Prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import {
  createPurchaseSchema,
  purchaseFilterSchema,
} from "@/schemas/purchase.schema";

// POST /api/purchases — registra a compra e DÁ ENTRADA no estoque
export async function POST(request: NextRequest) {
  try {
    const user = requireRole(request, "ADMIN", "STOCK");
    const data = createPurchaseSchema.parse(await request.json());

    const purchase = await prisma.$transaction(async (tx) => {
      const supplier = await tx.supplier.findUnique({
        where: { id: data.supplierId },
      });
      if (!supplier) throw new ApiError(404, "Fornecedor não encontrado");

      const productIds = data.items.map((item) => item.productId);
      const products = await tx.product.findMany({
        where: { id: { in: productIds } },
      });
      if (products.length !== productIds.length) {
        throw new ApiError(404, "Um ou mais produtos não foram encontrados");
      }

      // aqui o custo vem do corpo: é o valor que o fornecedor cobrou naquele dia
      let totalAmount = new Prisma.Decimal(0);
      const itemsData = data.items.map((item) => {
        const subtotal = new Prisma.Decimal(item.unitCost).mul(item.quantity);
        totalAmount = totalAmount.plus(subtotal);
        return {
          productId: item.productId,
          quantity: item.quantity,
          unitCost: item.unitCost,
          subtotal,
        };
      });

      const created = await tx.purchase.create({
        data: {
          supplierId: data.supplierId,
          userId: user.id,
          totalAmount,
          status: "COMPLETED",
          items: { create: itemsData },
        },
        include: { items: true },
      });

      for (const item of itemsData) {
        // upsert: o produto pode ainda não ter registro em "stocks"
        await tx.stock.upsert({
          where: { productId: item.productId },
          create: { productId: item.productId, quantity: item.quantity },
          update: { quantity: { increment: item.quantity } },
        });

        await tx.stockMovement.create({
          data: {
            type: "IN",
            quantity: item.quantity,
            reason: "Compra",
            productId: item.productId,
            purchaseId: created.id,
          },
        });
      }

      return created;
    });

    return NextResponse.json(purchase, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    const { page, perPage, orderDirection, supplierId, status, dateFrom, dateTo } =
      purchaseFilterSchema.parse(params);

    const where = {
      ...(supplierId && { supplierId }),
      ...(status && { status }),
      ...((dateFrom || dateTo) && {
        purchaseDate: {
          ...(dateFrom && { gte: dateFrom }),
          ...(dateTo && { lte: dateTo }),
        },
      }),
    };

    const [data, total] = await Promise.all([
      prisma.purchase.findMany({
        where,
        orderBy: { purchaseDate: orderDirection === "asc" ? "asc" : "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        include: { supplier: { select: { id: true, name: true } } },
      }),
      prisma.purchase.count({ where }),
    ]);

    return NextResponse.json({
      data,
      meta: { page, perPage, total, totalPages: Math.ceil(total / perPage) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
