import { Table, type Column } from '@/components/Table/Table';
import type { Product } from '@/types/api';
import styles from './ProductTable.module.css';

const currency = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
});

const columns: Column<Product>[] = [
  { header: 'SKU', render: (product) => product.sku },
  { header: 'Produto', render: (product) => product.name },
  { header: 'Categoria', render: (product) => product.category?.name ?? '—' },
  {
    header: 'Preço',
    align: 'right',
    render: (product) => currency.format(Number(product.unitPrice)),
  },
  {
    header: 'Estoque',
    align: 'right',
    render: (product) => {
      if (!product.stock) return '—';
      const low = product.stock.quantity <= product.stock.minQuantity;
      return (
        <span className={low ? styles.low : undefined}>
          {product.stock.quantity} {product.unit}
        </span>
      );
    },
  },
  {
    header: 'Status',
    align: 'center',
    render: (product) => (
      <span className={product.active ? styles.active : styles.inactive}>
        {product.active ? 'Ativo' : 'Inativo'}
      </span>
    ),
  },
];

type Props = { products: Product[] };

export function ProductTable({ products }: Props) {
  return (
    <Table
      columns={columns}
      data={products}
      getKey={(product) => product.id}
      emptyMessage="Nenhum produto encontrado."
    />
  );
}
