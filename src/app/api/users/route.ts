import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/hash";
import { findIdsByName } from "@/lib/search";
import { createUserSchema, userFilterSchema } from "@/schemas/user.schema";

export const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
} as const; // nunca inclui "password"

// verificar usuário
export async function GET(request: NextRequest) {
  try {
    requireRole(request, "ADMIN");

    const params = Object.fromEntries(request.nextUrl.searchParams);
    const { page, perPage, search, orderDirection, role, active } =
      userFilterSchema.parse(params);

    const searchIds = search ? await findIdsByName("users", search) : undefined;

    const where = {
      ...(search && {
        OR: [
          { id: { in: searchIds } },
          { email: { contains: search, mode: "insensitive" as const } },
        ],
      }),
      ...(role && { role }),
      ...(active !== undefined && { active }),
    };

    const [data, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: USER_SELECT,
        orderBy: { name: orderDirection },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
      prisma.user.count({ where }),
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
    requireRole(request, "ADMIN");

    const data = createUserSchema.parse(await request.json());

    const user = await prisma.user.create({
      data: { ...data, password: await hashPassword(data.password) },
      select: USER_SELECT,
    });

    return NextResponse.json(user, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
