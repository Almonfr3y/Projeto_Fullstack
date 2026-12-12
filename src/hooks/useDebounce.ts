'use client';

import { useEffect, useState } from 'react';

// Devolve o valor só depois que o usuário parar de mudar por `delay` ms.
// Usamos na busca para não chamar a API a cada letra digitada.
export function useDebounce<T>(value: T, delay = 400) {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer); // limpeza: cancela o timer anterior
  }, [value, delay]);

  return debounced;
}
