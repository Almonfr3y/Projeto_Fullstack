import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { hashPassword } from "@/lib/auth/hash";
import { updateUserSchema } from "@/schemas/user.schema";

const USER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  active: true,
  createdAt: true,
} as const;

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN");
    const { id } = await params;

    const user = await prisma.user.findUnique({ where: { id }, select: USER_SELECT });
    if (!user) throw new ApiError(404, "Usuário não encontrado");

    return NextResponse.json(user);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = requireRole(request, "ADMIN");
    const { id } = await params;
    const { password, ...data } = updateUserSchema.parse(await request.json());

    // evita o admin se trancar para fora do próprio sistema
    if (id === me.id && (data.active === false || (data.role && data.role !== "ADMIN"))) {
      throw new ApiError(400, "Você não pode desativar nem rebaixar o seu próprio usuário");
    }

    const user = await prisma.user.update({
      where: { id },
      data: { ...data, ...(password && { password: await hashPassword(password) }) },
      select: USER_SELECT,
    });

    return NextResponse.json(user);
  } catch (error) {
    return handleApiError(error);
  }
}

// DELETE desativa (active = false): o usuário tem vendas e compras ligadas, não pode sumir
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const me = requireRole(request, "ADMIN");
    const { id } = await params;

    if (id === me.id) {
      throw new ApiError(400, "Você não pode desativar o seu próprio usuário");
    }

    await prisma.user.update({ where: { id }, data: { active: false } });
    return NextResponse.json({ message: "Usuário desativado com sucesso" });
  } catch (error) {
    return handleApiError(error);
  }
}
