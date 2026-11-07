import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { handleApiError, ApiError } from "@/lib/api-error";
import { requireRole } from "@/lib/auth/guards";

const ALLOWED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5MB

const EXTENSION_BY_TYPE: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

// POST /api/products/:id/image — upload da foto do produto (fica em public/uploads por enquanto)
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    requireRole(request, "ADMIN", "STOCK");
    const { id } = await params;

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) throw new ApiError(404, "Produto não encontrado");

    const formData = await request.formData();
    const file = formData.get("image");

    if (!(file instanceof File)) {
      throw new ApiError(400, "Envie o arquivo no campo 'image'");
    }
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new ApiError(400, "Formato inválido: use PNG, JPEG ou WebP");
    }
    if (file.size > MAX_SIZE_BYTES) {
      throw new ApiError(400, "A imagem deve ter no máximo 5MB");
    }

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });

    const fileName = `${id}.${EXTENSION_BY_TYPE[file.type]}`;
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(path.join(uploadsDir, fileName), buffer);

    const imageUrl = `/uploads/${fileName}`;
    const updated = await prisma.product.update({
      where: { id },
      data: { imageUrl },
    });

    return NextResponse.json(updated);
  } catch (error) {
    return handleApiError(error);
  }
}
