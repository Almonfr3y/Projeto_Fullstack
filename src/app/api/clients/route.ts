import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { findIdsByName } from "@/lib/search";
import { createClientSchema, clientFilterSchema } from "@/schemas/client.schema";

export async function GET(request: NextRequest) {
  try {
    const params = Object.fromEntries(request.nextUrl.searchParams);
    const { page, perPage, search, orderDirection, active } =
      clientFilterSchema.parse(params);

    const searchIds = search ? await findIdsByName("clients", search) : undefined;

    const where = {
      ...(search && { id: { in: searchIds } }),
      ...(active !== undefined && { active }),
    };

    const [data, total] = await Promise.all([
      prisma.client.findMany({
        where,
        orderBy: { name: orderDirection },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      prisma.client.count({ where }),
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
    requireRole(request, "ADMIN", "SELLER");

    const data = createClientSchema.parse(await request.json());
    const client = await prisma.client.create({ data });

    return NextResponse.json(client, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
