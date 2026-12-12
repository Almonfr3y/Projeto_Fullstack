'use client';

import { useState } from 'react';
import { Pagination } from '@/components/Pagination/Pagination';
import { useApi } from '@/hooks/useApi';
import { useDebounce } from '@/hooks/useDebounce';
import type { Category, Paginated, Product } from '@/types/api';
import { ProductFilters } from './_components/ProductFilters';
import { ProductForm } from './_components/ProductForm';
import { ProductTable } from './_components/ProductTable';
import styles from './page.module.css';

// A página só MONTA o quadro: guarda o estado e distribui para os componentes.
export default function ProductsPage() {
  // estado dos filtros
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [version, setVersion] = useState(0); // muda => recarrega a tabela

  const debouncedSearch = useDebounce(search);

  // 1) categorias: alimentam o filtro E o formulário
  const categories = useApi<Category[]>('/api/categories');
  const categoryOptions = (categories.data ?? []).map((category) => ({
    value: category.id,
    label: category.name,
  }));

  // 2) produtos: a URL muda quando o filtro muda, e o hook busca de novo
  const query = new URLSearchParams({ page: String(page), perPage: '10' });
  if (debouncedSearch) query.set('search', debouncedSearch);
  if (categoryId) query.set('categoryId', categoryId);

  const products = useApi<Paginated<Product>>(`/api/products?${query}`, version);

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1); // filtro novo => volta para a página 1
  }

  function handleCategoryChange(value: string) {
    setCategoryId(value);
    setPage(1);
  }

  return (
    <main className={styles.page}>
      <h1>Produtos</h1>

      <div className={styles.layout}>
        <section>
          <ProductFilters
            search={search}
            onSearchChange={handleSearchChange}
            categoryId={categoryId}
            onCategoryChange={handleCategoryChange}
            categoryOptions={categoryOptions}
          />

          {products.error && <p className={styles.error}>{products.error}</p>}
          {products.loading && <p className={styles.loading}>Carregando...</p>}

          {products.data && <ProductTable products={products.data.data} />}

          {products.data && (
            <Pagination
              page={products.data.meta.page}
              totalPages={products.data.meta.totalPages}
              onChange={setPage}
            />
          )}
        </section>

        <aside>
          <ProductForm
            categoryOptions={categoryOptions}
            onCreated={() => {
              setPage(1);
              setVersion((current) => current + 1);
            }}
          />
        </aside>
      </div>
    </main>
  );
}
