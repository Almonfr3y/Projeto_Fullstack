import { LoginForm } from './_components/LoginForm';

// Esta página é um Server Component (não tem 'use client'):
// ela só compõe o layout e chama o componente interativo.
export default function LoginPage() {
  return (
    <main style={{ display: 'grid', placeItems: 'center', minHeight: '100vh', padding: '1rem' }}>
      <LoginForm />
    </main>
  );
}
