import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { handleApiError } from '@/lib/api-error';
import { requireRole } from '@/lib/auth/guards';
import { CategorySchema } from '@/schemas/categories.schemas';

//busca uma categoria
export async function GET() {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: "asc" },
    });
    return NextResponse.json(categories);
  } catch (error) {
    return handleApiError(error);
  }
}

// cria uma nova categoria APENAS ADMIN
export async function POST(request: NextRequest) {
  try {
    requireRole(request, "ADMIN", "STOCK");

    const body = await request.json();
    const data = CategorySchema.parse(body); // ZodError se for inválido

    const category = await prisma.category.create({ data });
    return NextResponse.json(category, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
