import { Input } from '@/components/Input/Input';
import { Select, type SelectOption } from '@/components/Select/Select';
import styles from './ProductFilters.module.css';

type Props = {
  search: string;
  onSearchChange: (value: string) => void;
  categoryId: string;
  onCategoryChange: (value: string) => void;
  categoryOptions: SelectOption[];
};

// Componente DA PÁGINA: só faz sentido em /produtos, por isso fica em _components
export function ProductFilters({
  search,
  onSearchChange,
  categoryId,
  onCategoryChange,
  categoryOptions,
}: Props) {
  return (
    <div className={styles.filters}>
      <Input
        label="Buscar produto"
        placeholder="Digite o nome..."
        value={search}
        onChange={(event) => onSearchChange(event.target.value)}
      />
      <Select
        label="Categoria"
        placeholder="Todas"
        value={categoryId}
        onChange={onCategoryChange}
        options={categoryOptions}
      />
    </div>
  );
}
