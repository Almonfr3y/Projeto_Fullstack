# Loja de peças de computador — backend

API REST de uma loja de peças de computador, feita como projeto da disciplina de Desenvolvimento Fullstack (UVV).

**Stack:** Next.js 16 (Route Handlers) · Prisma 7 · PostgreSQL 16 (Docker) · Zod · JWT com `jose` em cookie httpOnly · bcryptjs

## Modelo de dados

Usuários, clientes, fornecedores, categorias, produtos, estoque e movimentações de estoque, vendas e compras (com itens).

## Rotas

| Recurso | Rotas |
| --- | --- |
| Autenticação | `POST /api/auth/login`, `POST /api/auth/logout` |
| Cadastros | `/api/users`, `/api/clients`, `/api/suppliers`, `/api/categories`, `/api/products` (+ `/[id]`) |
| Produtos | `/api/products/[id]/image`, `/api/products/[id]/stock` |
| Estoque | `/api/stock-movements`, `GET /api/stocks/low` (abaixo do mínimo) |
| Operações | `/api/sales`, `/api/purchases` (+ `/[id]`) |

## Como rodar

```bash
docker compose up -d          # PostgreSQL na porta 5433
# crie um .env com as variáveis abaixo
npm install
npx prisma migrate dev
npx prisma db seed
npm run dev                   # http://localhost:3000
```

Variáveis de ambiente:

```env
DATABASE_URL="postgresql://USUARIO:SENHA@localhost:5433/loja_pecas"
JWT_SECRET="uma-string-longa-e-aleatoria"
```
