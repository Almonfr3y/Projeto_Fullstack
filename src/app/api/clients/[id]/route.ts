import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";
import { updateClientSchema } from "@/schemas/client.schema";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const client = await prisma.client.findUnique({ where: { id } });
    if (!client) throw new ApiError(404, "Cliente não encontrado");

    return NextResponse.json(client);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN", "SELLER");
    const { id } = await params;
    const data = updateClientSchema.parse(await request.json());

    const client = await prisma.client.update({ where: { id }, data });
    return NextResponse.json(client);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN");
    const { id } = await params;

    await prisma.client.delete({ where: { id } });
    return NextResponse.json({ message: "Cliente removido com sucesso" });
  } catch (error) {
    return handleApiError(error);
  }
}
