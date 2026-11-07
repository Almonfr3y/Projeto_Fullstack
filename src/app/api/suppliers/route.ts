import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { findIdsByName } from "@/lib/search";
import { createSupplierSchema, supplierFilterSchema } from "@/schemas/supplier.schema";

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    const { page, perPage, search, orderDirection, active } =
      supplierFilterSchema.parse(params);

    const searchIds = search ? await findIdsByName("suppliers", search) : undefined;

    const where = {
      ...(search && { id: { in: searchIds } }),
      ...(active !== undefined && { active }),
    };

    const [data, total] = await Promise.all([
      prisma.supplier.findMany({
        where,
        orderBy: { name: orderDirection },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      prisma.supplier.count({ where }),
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

    const data = createSupplierSchema.parse(await request.json());
    const supplier = await prisma.supplier.create({ data });

    return NextResponse.json(supplier, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
