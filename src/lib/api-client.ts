// Função usada no NAVEGADOR para chamar a nossa API.
// O cookie "token" (httpOnly) é enviado automaticamente pelo navegador
// em requisições para o mesmo domínio, então não precisamos tocar no token.

export class ApiClientError extends Error {
  status: number;
  fieldErrors: Record<string, string>;

  constructor(
    status: number,
    message: string,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

type ApiErrorBody = {
  message?: string;
  issues?: { field: string; message: string }[];
};

type Options = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  json?: unknown; // objeto que será enviado como JSON no body
};

export async function apiFetch<T>(
  url: string,
  { method = 'GET', json }: Options = {},
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: json !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: json !== undefined ? JSON.stringify(json) : undefined,
  });

  const body: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    const error = (body ?? {}) as ApiErrorBody;

    // transforma issues do Zod [{ field, message }] em { campo: mensagem }
    const fieldErrors = Object.fromEntries(
      (error.issues ?? []).map((issue) => [issue.field, issue.message]),
    );

    throw new ApiClientError(
      response.status,
      error.message ?? 'Erro ao comunicar com o servidor',
      fieldErrors,
    );
  }

  return body as T;
}
