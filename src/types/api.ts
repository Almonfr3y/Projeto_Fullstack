// Tipos das respostas da API (o que chega no navegador via JSON).
// Atenção: campos Decimal do Prisma chegam como STRING no JSON ("59.90").

export type Category = {
  id: string;
  name: string;
};

export type Product = {
  id: string;
  name: string;
  sku: string;
  unitPrice: string;
  costPrice: string;
  unit: string;
  active: boolean;
  category: Category | null;
  stock: { quantity: number; minQuantity: number } | null;
};

export type Paginated<T> = {
  data: T[];
  meta: { page: number; perPage: number; total: number; totalPages: number };
};
