import { prisma, Prisma } from "@/lib/prisma";

const TABLES = {
  products: Prisma.raw("products"),
  clients: Prisma.raw("clients"),
  suppliers: Prisma.raw("suppliers"),
  users: Prisma.raw("users"),
} as const;

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function findIdsByName(table: keyof typeof TABLES, search: string) {
  const pattern = `%${escapeLike(search)}%`;

  const rows = await prisma.$queryRaw<{ id: string }[]>(
    Prisma.sql`SELECT id FROM ${TABLES[table]} WHERE unaccent(name) ILIKE unaccent(${pattern})`
  );

  return rows.map((row) => row.id);
}
