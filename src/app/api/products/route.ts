import { NextRequest, NextResponse } from "next/server";
import { prisma, Prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { findIdsByName } from "@/lib/search";
import { createProductSchema, productFilterSchema } from "@/schemas/product.schema";

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    const { page, perPage, search, orderBy, orderDirection, categoryId, supplierId, active } =
      productFilterSchema.parse(params);

    const searchIds = search ? await findIdsByName("products", search) : undefined;

    const where: Prisma.ProductWhereInput = {
      ...(search && { id: { in: searchIds } }),
      ...(categoryId && { categoryId }),
      ...(supplierId && { supplierId }),
      ...(active !== undefined && { active }),
    };

    const orderByMap: Record<string, Prisma.ProductOrderByWithRelationInput> = {
      name: { name: orderDirection },
      unitPrice: { unitPrice: orderDirection },
      createdAt: { createdAt: orderDirection },
    };

    const [data, total] = await Promise.all([
      prisma.product.findMany({
        where,
        orderBy: orderByMap[orderBy],
        skip: (page - 1) * perPage,
        take: perPage,
        include: {
          category: { select: { id: true, name: true } },
          supplier: { select: { id: true, name: true } },
          stock: true,
        },
      }),
      prisma.product.count({ where }),
    ]);

    return NextResponse.json({
      data,
      meta: { page, perPage, total, totalPages: Math.ceil(total / perPage) },
    });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    requireRole(request, "ADMIN", "STOCK");

    const data = createProductSchema.parse(await request.json());

    const product = await prisma.product.create({
      data: { ...data, stock: { create: {} } },
      include: { stock: true },
    });

    return NextResponse.json(product, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
