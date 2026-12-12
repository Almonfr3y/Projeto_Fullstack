import type { ReactNode } from 'react';
import styles from './Table.module.css';

export type Column<T> = {
  header: string;
  render: (row: T) => ReactNode; // como mostrar a célula dessa coluna
  align?: 'left' | 'right' | 'center';
};

type Props<T> = {
  columns: Column<T>[];
  data: T[];
  getKey: (row: T) => string;
  emptyMessage?: string;
};

// <T> = tipo genérico: a mesma Table serve para produtos, clientes, vendas...
export function Table<T>({
  columns,
  data,
  getKey,
  emptyMessage = 'Nenhum registro encontrado.',
}: Props<T>) {
  if (data.length === 0) {
    return <p className={styles.empty}>{emptyMessage}</p>;
  }

  return (
    <div className={styles.wrapper}>
      <table className={styles.table}>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.header} style={{ textAlign: column.align ?? 'left' }}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr key={getKey(row)}>
              {columns.map((column) => (
                <td key={column.header} style={{ textAlign: column.align ?? 'left' }}>
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
