import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError } from '@/lib/api-error';
import { requireRole } from '@/lib/auth/guards';
import { CategorySchema } from '@/schemas/categories.schemas';

// PUT /api/categories/:id — atualiza uma categoria existente    APENAS ADMIN E APENAS SE TIVER ESTOQUE
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    requireRole(request, "ADMIN", "STOCK");

    const { id } = await params;
    const body = await request.json();
    const data = CategorySchema.parse(body);

    const category = await prisma.category.update({ where: { id }, data });

    return NextResponse.json(category);
  } catch (error) {
    return handleApiError(error);
  }
}

// DELETE /api/categories/:id — remove uma categoria (apenas ADMIN)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    requireRole(request, "ADMIN");

    const { id } = await params;
    await prisma.category.delete({ where: { id } });

    return NextResponse.json(
      { message: 'Categoria removida com sucesso' },
      { status: 200 },
    );
  } catch (error) {
    return handleApiError(error);
  }
}
