import { NextRequest, NextResponse } from "next/server";
import { prisma, Prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { createSaleSchema, saleFilterSchema } from "@/schemas/sale.schema";

// POST /api/sales — registra a venda e RETIRA do estoque (preço vem sempre do produto no banco)
export async function POST(request: NextRequest) {
  try {
    const user = requireRole(request, "ADMIN", "SELLER");
    const data = createSaleSchema.parse(await request.json());

    const sale = await prisma.$transaction(async (tx) => {
      const client = await tx.client.findUnique({ where: { id: data.clientId } });
      if (!client) throw new ApiError(404, "Cliente não encontrado");

      const productIds = data.items.map((item) => item.productId);
      const products = await tx.product.findMany({ where: { id: { in: productIds } } });
      if (products.length !== productIds.length) {
        throw new ApiError(404, "Um ou mais produtos não foram encontrados");
      }
      const productById = new Map(products.map((p) => [p.id, p]));

      let totalAmount = new Prisma.Decimal(0);
      const itemsData = data.items.map((item) => {
        const product = productById.get(item.productId)!;
        const subtotal = product.unitPrice
          .mul(item.quantity)
          .minus(item.discount);
        totalAmount = totalAmount.plus(subtotal);
        return {
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: product.unitPrice,
          discount: item.discount,
          subtotal,
        };
      });
      totalAmount = totalAmount.minus(data.discount);

      const created = await tx.sale.create({
        data: {
          clientId: data.clientId,
          userId: user.id,
          discount: data.discount,
          totalAmount,
          status: "COMPLETED",
          items: { create: itemsData },
        },
        include: { items: true },
      });

      for (const item of itemsData) {
        // decrementa só se o saldo cobrir: evita vender o que não existe em estoque
        const result = await tx.stock.updateMany({
          where: { productId: item.productId, quantity: { gte: item.quantity } },
          data: { quantity: { decrement: item.quantity } },
        });
        if (result.count === 0) {
          throw new ApiError(
            409,
            `Estoque insuficiente para o produto ${productById.get(item.productId)!.name}`
          );
        }

        await tx.stockMovement.create({
          data: {
            type: "OUT",
            quantity: item.quantity,
            reason: "Venda",
            productId: item.productId,
            saleId: created.id,
          },
        });
      }

      return created;
    });

    return NextResponse.json(sale, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    const { page, perPage, orderDirection, clientId, status, dateFrom, dateTo } =
      saleFilterSchema.parse(params);

    const where = {
      ...(clientId && { clientId }),
      ...(status && { status }),
      ...((dateFrom || dateTo) && {
        saleDate: {
          ...(dateFrom && { gte: dateFrom }),
          ...(dateTo && { lte: dateTo }),
        },
      }),
    };

    const [data, total] = await Promise.all([
      prisma.sale.findMany({
        where,
        orderBy: { saleDate: orderDirection === "asc" ? "asc" : "desc" },
        skip: (page - 1) * perPage,
        take: perPage,
        include: { client: { select: { id: true, name: true } } },
      }),
      prisma.sale.count({ where }),
    ]);

    return NextResponse.json({
      data,
      meta: { page, perPage, total, totalPages: Math.ceil(total / perPage) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
