import { useState, type FormEvent } from 'react';
import { Button } from '@/components/Button/Button';
import { Input } from '@/components/Input/Input';
import { Select, type SelectOption } from '@/components/Select/Select';
import { apiFetch, ApiClientError } from '@/lib/api-client';
import styles from './ProductForm.module.css';

// unidades usadas na loja de peças (o seed cadastra tudo como "UN")
const unitOptions: SelectOption[] = [
  { value: 'UN', label: 'Unidade' },
  { value: 'CX', label: 'Caixa' },
];

const emptyForm = {
  name: '',
  sku: '',
  unitPrice: '',
  costPrice: '',
  unit: 'UN',
  categoryId: '',
};

type FormValues = typeof emptyForm;

type Props = {
  categoryOptions: SelectOption[];
  onCreated: () => void; // avisa a página para recarregar a tabela
};

export function ProductForm({ categoryOptions, onCreated }: Props) {
  const [values, setValues] = useState<FormValues>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // atualiza só UM campo, mantendo os outros
  function setField(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); // não deixa o navegador recarregar a página
    setFieldErrors({});
    setFormError(null);
    setSaving(true);

    try {
      await apiFetch('/api/products', {
        method: 'POST',
        json: {
          name: values.name,
          sku: values.sku,
          unitPrice: Number(values.unitPrice), // input devolve texto
          costPrice: Number(values.costPrice),
          unit: values.unit,
          ...(values.categoryId && { categoryId: values.categoryId }),
        },
      });

      setValues(emptyForm); // limpa o formulário
      onCreated();
    } catch (error) {
      if (error instanceof ApiClientError) {
        setFieldErrors(error.fieldErrors); // erros do Zod, campo a campo
        setFormError(error.message);
      } else {
        setFormError('Erro inesperado. Tente novamente.');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <h2>Novo produto</h2>

      <Input
        label="Nome"
        value={values.name}
        error={fieldErrors.name}
        onChange={(event) => setField('name', event.target.value)}
      />
      <Input
        label="SKU"
        value={values.sku}
        error={fieldErrors.sku}
        onChange={(event) => setField('sku', event.target.value)}
      />

      <div className={styles.row}>
        <Input
          label="Preço de venda"
          type="number"
          step="0.01"
          value={values.unitPrice}
          error={fieldErrors.unitPrice}
          onChange={(event) => setField('unitPrice', event.target.value)}
        />
        <Input
          label="Preço de custo"
          type="number"
          step="0.01"
          value={values.costPrice}
          error={fieldErrors.costPrice}
          onChange={(event) => setField('costPrice', event.target.value)}
        />
      </div>

      <div className={styles.row}>
        <Select
          label="Unidade"
          value={values.unit}
          error={fieldErrors.unit}
          options={unitOptions}
          onChange={(value) => setField('unit', value)}
        />
        <Select
          label="Categoria"
          placeholder="Sem categoria"
          value={values.categoryId}
          error={fieldErrors.categoryId}
          options={categoryOptions}
          onChange={(value) => setField('categoryId', value)}
        />
      </div>

      {formError && <p className={styles.formError}>{formError}</p>}

      <Button type="submit" loading={saving}>
        Salvar produto
      </Button>
    </form>
  );
}
