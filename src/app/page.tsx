import { redirect } from 'next/navigation';

// A raiz "/" só redireciona para a lista de produtos.
export default function Home() {
  redirect('/produtos');
}
