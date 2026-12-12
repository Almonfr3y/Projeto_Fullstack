'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiClientError } from '@/lib/api-client';

type Result<T> = { url: string; version: number; data?: T; error?: string };

// Hook que busca dados (GET) e devolve { data, error, loading }.
// - Busca de novo quando a `url` muda (filtro, página...).
// - Busca de novo quando o `version` muda (usamos para "recarregar" a lista).
// - Se a API responder 401, manda o usuário para /login.
export function useApi<T>(url: string | null, version = 0) {
  const router = useRouter();
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    if (url === null) return;

    // "ignore" evita gravar a resposta de uma busca antiga
    // se o usuário já mudou o filtro (ou saiu da página) enquanto ela corria.
    let ignore = false;

    apiFetch<T>(url)
      .then((data) => {
        if (!ignore) setResult({ url, version, data });
      })
      .catch((error: unknown) => {
        if (ignore) return;

        if (error instanceof ApiClientError && error.status === 401) {
          router.push('/login');
          return;
        }

        const message =
          error instanceof Error ? error.message : 'Erro inesperado';
        setResult({ url, version, error: message });
      });

    return () => {
      ignore = true;
    };
  }, [url, version, router]);

  // o resultado guardado ainda é o da busca atual?
  const isCurrent =
    result !== null && result.url === url && result.version === version;

  return {
    data: result?.data, // mantém os dados antigos na tela enquanto carrega
    error: isCurrent ? result.error : undefined,
    loading: url !== null && !isCurrent,
  };
}
