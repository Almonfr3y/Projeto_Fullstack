# Resumo do Projeto — Backend da Loja de Peças de Computador

**Projeto:** Projeto_Fullstack
**Derivado de:** teste2 (curso Desenvolvimento Fullstack M2)
**Objetivo deste documento:** explicar **o quê** foi feito e, principalmente, **por quê** — os conceitos por trás de cada decisão, para que sirva de material de estudo e não só de changelog.

---

## 1. Visão geral

Este projeto é uma API REST (Next.js, App Router, só rotas `/api/*`, sem telas ainda) para o backend de uma loja de peças de computador: cadastro de produtos, categorias, fornecedores, clientes e usuários, controle de estoque, e registro de compras (entrada de mercadoria) e vendas (saída).

Ele nasceu como uma cópia do projeto `teste2`, mas foi além do que as aulas já tinham implementado: enquanto o `teste2` só tinha autenticação e um CRUD (categorias), este projeto tem **o backend inteiro**, com todas as correções de um documento de revisão geral aplicadas.

O raciocínio por trás de tudo aqui segue uma ideia central, que vale a pena fixar antes de qualquer coisa:

> **Uma requisição passa por camadas, e cada camada responde a uma pergunta diferente.** Nenhuma camada tenta fazer o trabalho da outra.

```
Cliente (Postman, navegador, app)
   │
   ▼
┌─────────────────────────────────────────────┐
│ proxy.ts            "QUEM está fazendo isso?" │  ← autenticação
└─────────────────────────────────────────────┘
   │
   ▼
┌─────────────────────────────────────────────┐
│ guards.ts           "ELE PODE fazer isso?"    │  ← autorização
└─────────────────────────────────────────────┘
   │
   ▼
┌─────────────────────────────────────────────┐
│ schemas/*.schema.ts "O DADO é válido?"        │  ← validação
└─────────────────────────────────────────────┘
   │
   ▼
┌─────────────────────────────────────────────┐
│ route.ts            "QUAL é a regra de        │  ← regra de negócio
│                      negócio desse recurso?"   │
└─────────────────────────────────────────────┘
   │
   ▼
┌─────────────────────────────────────────────┐
│ prisma               lê/grava no banco         │  ← persistência
└─────────────────────────────────────────────┘
   │
   ▼
┌─────────────────────────────────────────────┐
│ handleApiError        traduz qualquer erro    │  ← tratamento de erro
│                        em status HTTP certo    │
└─────────────────────────────────────────────┘
   │
   ▼
Resposta JSON
```

Separar essas responsabilidades é o que permite que o sistema cresça sem virar uma bagunça: se amanhã a regra de "quem pode apagar uma categoria" mudar, você mexe só no `guards.ts`/na chamada dele, sem tocar em validação ou em acesso ao banco.

---

## 2. Autenticação: provando *quem* é o usuário

### 2.1 Por que nunca guardar senha em texto puro

Senha em texto puro no banco é uma bomba-relógio: no dia em que o banco vazar (e bancos vazam), todo mundo que usa a mesma senha em outro lugar — a maioria das pessoas — está exposto.

A solução é guardar um **hash**: o resultado de uma função matemática de mão única.

```
"minhasenha123" → bcrypt.hash() → "$2a$10$N9qo8uLOickgx2ZMRZoHKu..."
```

Propriedades importantes de um hash de senha:
- **Não existe função inversa.** Você não "descriptografa" um hash — no login, você recalcula o hash da senha digitada e compara com o hash salvo (`bcrypt.compare`).
- **Determinístico, mas com salt.** `bcrypt` adiciona um valor aleatório (*salt*) a cada hash, para que a mesma senha gere hashes diferentes em usuários diferentes — isso impede ataques de "rainbow table" (tabelas pré-calculadas de hash → senha).
- **De propósito lento.** O segundo parâmetro de `bcrypt.hash(password, 10)` é o *cost factor*: quanto maior, mais lento (e mais caro para quem tenta forçar bruta todas as combinações). É lento de propósito — rápido seria uma falha de design aqui.

No projeto: `src/lib/auth/hash.ts` encapsula `hashPassword` e `comparePassword`. Essa separação em um arquivo próprio não é só estética — isso é importante na seção 2.4.

### 2.2 Sessão vs. JWT

Duas formas clássicas de "lembrar" que um usuário está logado entre requisições (HTTP é, por natureza, sem estado):

| Abordagem | Como funciona | Onde mora o estado |
|---|---|---|
| **Sessão** | Servidor gera um ID aleatório, guarda os dados do usuário associados a esse ID (banco/cache), entrega só o ID ao cliente | No servidor |
| **JWT** | O próprio token carrega os dados (assinados, não criptografados), o servidor só verifica a assinatura | No cliente |

Este projeto usa **JWT**. A vantagem prática: qualquer instância do servidor consegue validar o token sozinha, sem consultar banco — importante quando você tem múltiplos servidores atrás de um load balancer. A desvantagem (ver seção 7, limitações): como o servidor não guarda estado, **não dá para revogar um token antes de expirar** sem alguma estrutura extra.

Um JWT tem três partes, separadas por ponto, cada uma em Base64:

```
header.payload.signature
eyJhbGc...  .  eyJzdWIiOiI...  .  SflKxwRJSMeKKF2QT4fwpM...
```

- **header**: diz o algoritmo (`HS256`, no nosso caso).
- **payload**: os dados — aqui, `{ sub: userId, role: "ADMIN" }`. **Importante: isso não é criptografado, é só Base64.** Qualquer um pode decodificar e ler o payload. O que impede forjar um token é a assinatura.
- **signature**: um hash do header+payload usando uma chave secreta (`JWT_SECRET`) que só o servidor conhece. Se alguém alterar um caractere do payload, a assinatura não bate mais na verificação, e o token é rejeitado.

Isso é a diferença entre **assinar** e **criptografar**: assinatura garante integridade (não foi alterado) e autenticidade (quem tem o segredo que emitiu), mas não garante sigilo do conteúdo. Por isso nunca se coloca dado sensível (senha, CPF) dentro do payload de um JWT.

### 2.3 Cookie `httpOnly`

O token precisa viajar entre cliente e servidor em toda requisição. As duas opções mais comuns:
- Guardar em `localStorage`/`sessionStorage` e mandar manualmente no header `Authorization`.
- Guardar em um **cookie**, que o navegador reenvia sozinho.

Escolhemos cookie, com duas flags importantes:
- **`httpOnly: true`** — o JavaScript do navegador **não consegue ler** esse cookie (`document.cookie` não o enxerga). Isso neutraliza o principal risco de roubo de token: um ataque de **XSS** (Cross-Site Scripting), onde um script malicioso injetado na página tentaria ler o token e mandar para um servidor atacante. Com `httpOnly`, mesmo que um XSS aconteça, o token continua inacessível a esse script.
- **`sameSite: "lax"`** — mitiga **CSRF** (Cross-Site Request Forgery), onde um site malicioso tentaria fazer o navegador da vítima disparar requisições autenticadas para o nosso backend. `lax` restringe em que contextos o cookie é enviado automaticamente em requisições de origem cruzada.

```typescript
response.cookies.set("token", token, {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production", // só por HTTPS em produção
  sameSite: "lax",
  path: "/",
  maxAge: 60 * 60 * 24 * 7, // 7 dias
});
```

### 2.4 `jose` em vez de `jsonwebtoken`, e por que isso ficou "quase" irrelevante no Next 16

Esse é um bom exemplo de como uma decisão técnica pode ter sua justificativa original mudar com o tempo, mesmo que a decisão continue sendo a certa.

**Contexto original:** o arquivo que intercepta toda requisição (antes `middleware.ts`) rodava no **Edge Runtime** do Next.js — um ambiente de execução mais restrito (pensado para rodar perto do usuário, em CDNs), que **não tem acesso ao módulo `crypto` do Node.js**. A biblioteca `jsonwebtoken` depende desse módulo, então simplesmente não funcionava ali. A biblioteca `jose` foi escrita para funcionar tanto em Node quanto em Edge (usa a Web Crypto API, padrão entre ambientes), então era a escolha obrigatória.

**O que mudou no Next.js 16:** o arquivo equivalente (agora `proxy.ts`, seção 2.5) **passou a rodar sempre em Node.js**, não mais opcionalmente em Edge. Ou seja, a limitação técnica que forçava o uso de `jose` deixou de existir — `jsonwebtoken` funcionaria aqui agora.

Mesmo assim, **mantivemos `jose`**. Por quê? Porque a razão de ser de uma decisão pode mudar sem que a decisão pare de fazer sentido: `jose` é leve, moderno, com API baseada em `async/await`, e continua portátil para qualquer ambiente JS (inclusive se um dia você quiser rodar parte do código em Edge de novo, ou mover para outro runtime). A lição aqui: vale sempre perguntar "essa decisão ainda se justifica pelo motivo original?" — às vezes sim, às vezes a resposta muda mas a conclusão prática continua a mesma.

E é por isso que separamos hash (`bcrypt`, só Node) de token (`jose`, qualquer runtime) em arquivos diferentes dentro de `lib/auth/` desde o início: cada arquivo só importa o que o ambiente onde ele pode rodar de fato suporta.

### 2.5 `middleware.ts` → `proxy.ts` (mudança do Next.js 16)

No Next 15 (e antes), o arquivo `src/middleware.ts`, com uma função exportada chamada `middleware`, interceptava toda requisição que bate no `matcher` configurado. No Next 16, essa convenção foi renomeada: o arquivo vira `src/proxy.ts`, a função vira `proxy`, e — como vimos acima — o runtime deixou de ser configurável (sempre Node).

A lógica interna é idêntica, só mudou o nome do arquivo/função:

```typescript
// src/proxy.ts
export async function proxy(request: NextRequest) {
  // ... mesma lógica de antes
}

export const config = {
  matcher: "/api/:path*", // só intercepta rotas de API
};
```

Esse arquivo é o único lugar do sistema que faz uma coisa crítica: **lê o cookie, verifica a assinatura do JWT, e — se válido — injeta `x-user-id` e `x-user-role` nos headers da requisição antes dela chegar na rota.**

```typescript
const requestHeaders = new Headers(request.headers);
requestHeaders.set("x-user-id", payload.sub as string);
requestHeaders.set("x-user-role", payload.role as string);
return NextResponse.next({ request: { headers: requestHeaders } });
```

Esse `.set()` **sobrescreve** qualquer valor que já existisse nesses headers — inclusive um que um cliente mal-intencionado tenha mandado de propósito. Isso é o que torna seguro, mais adiante, o `guards.ts` confiar cegamente nesses dois headers: eles só chegam na rota depois de passar pelo proxy, que os recalculou a partir de um token assinado. **Uma rota nunca deveria ler `x-user-role` direto se ela for pública** (porque aí não passou pelo proxy) — mas como fechamos o cadastro (seção 2.6), isso deixou de ser um risco.

### 2.6 Fechando o cadastro aberto

**O problema original:** `/auth/register` era uma rota **pública** (não exigia login) e aceitava um campo `role` no corpo da requisição. Isso significa que **qualquer pessoa na internet podia se cadastrar como `ADMIN`** só mandando `{ "role": "ADMIN" }` no corpo. Essa é uma vulnerabilidade clássica de **autorização insuficiente no cadastro** (privilege escalation via registro).

A correção tem quatro frentes, e vale entender cada uma:

1. **O primeiro admin nasce no seed**, não em uma rota pública. Alguém com acesso ao banco/servidor cria o primeiro usuário administrador "por fora" da API.
2. **O cadastro de novos usuários passa a exigir um ADMIN logado**, através de `POST /users` (não mais `/auth/register`). Ou seja: criar usuário deixou de ser uma ação anônima e virou uma ação administrativa.
3. **Login verifica `active`.** Um usuário desativado (ver seção 5) não consegue mais logar, mesmo sabendo a senha certa.
4. **O proxy fecha a rota.** `PUBLIC_ROUTES` passou a conter só `/auth/login` e `/auth/logout` — toda rota de `/users` (inclusive a de criação) agora exige token válido.

Note o detalhe de design em `/auth/login` e `/auth/logout` continuarem públicas: login obviamente precisa ser público (ninguém consegue se autenticar se a própria rota de autenticação exige estar autenticado — seria um paradoxo). Logout também precisa ser público para funcionar **mesmo com um token já expirado** — se exigíssemos token válido para fazer logout, um usuário com token vencido nunca conseguiria "limpar" o cookie corretamente.

---

## 3. Autorização: decidindo *o que* o usuário pode fazer

Autenticação (seção 2) responde "quem é você". Autorização responde uma pergunta diferente: "você, sendo quem é, pode fazer *esta* ação específica". São conceitos frequentemente confundidos, mas a separação importa: um usuário pode estar perfeitamente autenticado (token válido) e mesmo assim não ter permissão para uma ação (ex.: um `SELLER` tentando apagar um produto).

### 3.1 RBAC — controle de acesso baseado em papel (*Role-Based Access Control*)

A estratégia aqui é simples e escala bem: em vez de dar permissões individuais a cada usuário, você define **papéis** (`ADMIN`, `SELLER`, `STOCK`) e associa permissões aos papéis. Cada usuário recebe um papel, e herda as permissões dele.

### 3.2 `guards.ts`: centralizando a checagem

Sem um guard, cada rota reinventaria a leitura manual do header:

```typescript
// jeito manual, repetido em toda rota — ruim
const role = request.headers.get("x-user-role");
if (role !== "ADMIN") {
  return NextResponse.json({ message: "..." }, { status: 403 });
}
```

Isso é exatamente o tipo de repetição que um *helper* existe para eliminar:

```typescript
// src/lib/auth/guards.ts
export function getAuthUser(request: NextRequest) {
  const id = request.headers.get("x-user-id");
  const role = request.headers.get("x-user-role") as Role | null;
  if (!id || !role) throw new ApiError(401, "Não autenticado");
  return { id, role };
}

export function requireRole(request: NextRequest, ...roles: Role[]) {
  const user = getAuthUser(request);
  if (!roles.includes(user.role)) {
    throw new ApiError(403, "Você não tem permissão para esta ação");
  }
  return user;
}
```

E o uso vira uma única linha, sempre a primeira dentro do `try` de cada handler:

```typescript
requireRole(request, "ADMIN", "STOCK");
```

Repare no uso de **parâmetros variádicos** (`...roles: Role[]`) — permite expressar "qualquer um destes papéis serve" de forma legível, sem `if (role === "ADMIN" || role === "STOCK")`.

Esse padrão também ilustra bem o **princípio da responsabilidade única**: o proxy só autentica (não sabe nada sobre regras de negócio de cada rota); o guard só verifica papel (não sabe nada sobre JWT ou cookies); a rota só aplica a regra de negócio. Trocar uma dessas peças não exige mexer nas outras.

### 3.3 A matriz de permissões aplicada

| Ação | ADMIN | SELLER | STOCK |
|---|:-:|:-:|:-:|
| Ler qualquer recurso | ✅ | ✅ | ✅ |
| Criar/editar clientes | ✅ | ✅ | ❌ |
| Criar/editar produtos, categorias, fornecedores | ✅ | ❌ | ✅ |
| Ajustar estoque / enviar imagem de produto | ✅ | ❌ | ✅ |
| Registrar venda | ✅ | ✅ | ❌ |
| Registrar compra | ✅ | ❌ | ✅ |
| Apagar qualquer registro / cancelar venda ou compra | ✅ | ❌ | ❌ |
| Gerir usuários | ✅ | ❌ | ❌ |

A lógica por trás dessa divisão: **vendedor** lida com o lado "saída" do negócio (clientes, vendas); **estoque** lida com o lado "entrada" (fornecedores, produtos, compras, ajuste de inventário); **admin** é o único que pode fazer operações destrutivas ou administrativas (apagar, cancelar, gerir quem tem acesso ao sistema). Isso é um exemplo de **separação de deveres** (*segregation of duties*), um princípio de segurança que existe fora da tecnologia também (ex.: em uma empresa, quem aprova uma compra geralmente não é quem a registra no sistema).

### 3.4 Autoproteção: um admin não pode se sabotar

Em `PUT /users/:id` e `DELETE /users/:id`, há uma checagem extra:

```typescript
if (id === me.id && (data.active === false || (data.role && data.role !== "ADMIN"))) {
  throw new ApiError(400, "Você não pode desativar nem rebaixar o seu próprio usuário");
}
```

Isso evita um cenário real de operação: um admin se desativando ou se rebaixando por engano (ou um bug de frontend fazendo isso sem querer) e ficando **trancado para fora do próprio sistema**, sem ninguém com permissão para reverter.

---

## 4. Validação de dados com Zod

### 4.1 Por que validar na borda

Princípio: **nunca confiar no que vem do cliente.** Todo corpo de requisição e todo parâmetro de busca (`?page=2&search=...`) é, por definição, dado não confiável — pode vir de um formulário mal preenchido, de um bug no frontend, ou de alguém tentando ativamente quebrar o sistema.

`zod` resolve isso definindo um **schema** — uma descrição declarativa do formato esperado — e validando contra ele antes do dado tocar em qualquer lógica de negócio ou no banco:

```typescript
export const createProductSchema = z.object({
  name: z.string().min(2, "O nome deve ter ao menos dois caracteres"),
  unitPrice: z.coerce.number().positive("O preço de venda deve ser positivo"),
  categoryId: z.string().uuid("Categoria inválida").optional(),
});
```

`.parse(body)` lança uma exceção (`ZodError`) se o dado não bater com o schema — e essa exceção é capturada centralmente (seção 5).

### 4.2 Reuso: o schema de paginação

Praticamente toda rota de listagem (`GET /products`, `GET /users`, `GET /sales`...) precisa dos mesmos parâmetros: página, itens por página, busca, direção de ordenação. Em vez de repetir isso em cada schema, existe um schema-base que os outros **estendem**:

```typescript
// pagination.schema.ts
export const paginationSchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  perPage: z.coerce.number().int().positive().max(100).default(10),
  search: z.string().trim().min(1).optional(),
  orderDirection: z.enum(["asc", "desc"]).default("asc"),
});

// product.schema.ts
export const productFilterSchema = paginationSchema.extend({
  categoryId: z.string().uuid().optional(),
  active: z.enum(["true", "false"]).transform((v) => v === "true").optional(),
});
```

`.extend()` é composição de schemas — o mesmo princípio de reuso de um `extends` em POO, mas de forma declarativa e sem herança de classe.

Repare em `z.coerce.number()`: parâmetros de URL (`?page=2`) chegam **sempre como string** (`"2"`), porque é assim que uma query string funciona. `coerce` converte antes de validar.

### 4.3 Um bug sutil: `z.coerce.boolean()` não faz o que parece

Esse é um ótimo exemplo de "a ferramenta fez exatamente o que foi mandada, só que não era o que a gente queria":

```typescript
// ERRADO — parece óbvio, mas tem um bug
active: z.coerce.boolean().optional(),
```

`z.coerce.boolean()` por baixo dos panos chama `Boolean(valor)` do JavaScript puro. E `Boolean("false")` é... `true`. Por quê? Porque `Boolean()` em JS não interpreta o *conteúdo* da string — ele só verifica se a string é vazia ou não. Qualquer string não-vazia, incluindo `"false"`, é "verdadeira" nesse sentido.

```js
Boolean("false")  // true  ← a string não está vazia!
Boolean("")       // false ← só a string vazia é falsa
```

Resultado prático do bug: `GET /products?active=false` devolvia produtos **ativos**, o oposto do esperado. A correção é não depender da coerção automática e, em vez disso, validar contra os textos exatos que podem chegar:

```typescript
// CORRETO
active: z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional(),
```

Agora só `"true"` e `"false"` (como strings) são aceitos, e a transformação para boolean é explícita e correta.

---

## 5. Tratamento de erros centralizado

### 5.1 Por que centralizar

Sem um ponto único de tratamento, cada rota decide por conta própria que status HTTP devolver para cada tipo de erro — e isso tende a ficar inconsistente (uma rota devolve 500 para "não encontrado", outra devolve 404; uma vaza a stack trace do erro no JSON, outra não). Centralizar em `handleApiError` garante que **o mesmo tipo de erro sempre vira o mesmo status**, em qualquer rota do sistema.

```typescript
export function handleApiError(error: unknown) {
  console.error(error); // sempre loga no servidor, nunca esconde do dev

  if (error instanceof ApiError) { /* erro de negócio, já sabe o status */ }
  if (error instanceof ZodError) { /* 400 — dado inválido */ }
  if (error instanceof Prisma.PrismaClientKnownRequestError) { /* ver tabela abaixo */ }

  return NextResponse.json({ message: "Erro interno do servidor" }, { status: 500 });
}
```

Toda rota segue o mesmo esqueleto:

```typescript
export async function POST(request: NextRequest) {
  try {
    // ... lógica
  } catch (error) {
    return handleApiError(error);
  }
}
```

### 5.2 `ApiError`: erros de negócio como exceções

Criamos uma classe de erro própria, carregando o status HTTP junto:

```typescript
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
```

Isso permite que qualquer parte do código — uma rota, um guard, uma validação dentro de uma transação — simplesmente dê `throw new ApiError(404, "Produto não encontrado")`, sem precisar saber nada sobre `NextResponse`. Quem traduz isso em uma resposta HTTP de verdade é sempre o `handleApiError`, no fim da cadeia. É o mesmo princípio de "cada camada resolve um problema": a lógica de negócio decide *que* erro aconteceu; o tratamento central decide *como isso vira HTTP*.

### 5.3 Os significados dos status HTTP usados

| Código | Categoria | Quando usar aqui |
|---|---|---|
| `200`/`201` | Sucesso | Operação ok / recurso criado |
| `400` | Erro do cliente | Dado inválido (Zod) ou regra de negócio violada por um input ruim |
| `401` | Erro do cliente | Não autenticado — sem token, token inválido/expirado, ou usuário inativo |
| `403` | Erro do cliente | Autenticado, mas **sem permissão** para esta ação (role errado) |
| `404` | Erro do cliente | Registro não existe |
| `409` | Erro do cliente | **Conflito** — valor único duplicado, estoque insuficiente, registro em uso por outro |
| `500` | Erro do servidor | Algo inesperado — bug, falha de infraestrutura |

A distinção **401 vs. 403** é frequentemente confundida e vale fixar: 401 é "eu não sei quem você é" (ou você não provou); 403 é "eu sei exatamente quem você é, e mesmo assim não pode".

### 5.4 Erros do Prisma: o banco está te contando algo

O Prisma traduz violações do banco de dados em códigos de erro (`PrismaClientKnownRequestError.code`). Os três tratados aqui:

| Código | Causa real no banco | Status HTTP |
|---|---|---|
| `P2025` | Operação (update/delete) tentou mexer num registro que não existe | `404` |
| `P2002` | Violação de **constraint única** (`@unique`) — ex.: criar categoria com nome repetido | `409` |
| `P2003` | Violação de **chave estrangeira** (*foreign key*) | `409` |

`P2003` merece destaque porque foi uma correção real de bug neste projeto: sem esse tratamento, tentar apagar um cliente que já tem vendas associadas **quebrava o banco a nível de integridade referencial**, e o Prisma devolvia um erro genérico que o `handleApiError` não reconhecia — caindo no `500` (erro interno). Um erro de integridade referencial não é "algo inesperado quebrou o servidor" — é uma violação de regra de negócio perfeitamente previsível ("você não pode apagar algo que está em uso"), então o status correto é `409` (conflito), não `500`.

---

## 6. Modelagem de dados (Prisma / PostgreSQL)

### 6.1 Relacionamentos e o que `onDelete` significa de verdade

Toda relação de chave estrangeira no banco precisa responder: **"o que acontece com o registro filho quando o pai é apagado?"** Existem três respostas possíveis, e cada uma é uma decisão de negócio, não só técnica:

| Comportamento | O que faz | Usado aqui em |
|---|---|---|
| **Restrict** (padrão do Prisma) | Bloqueia o apagamento do pai enquanto existir filho | `Product` → `Sale`/`Purchase`/`StockMovement` (implícito) |
| **Cascade** | Apaga o filho automaticamente junto com o pai | `Product` → `Stock` |
| **SetNull** | O filho continua existindo, mas a referência vira nula | `Product` → `Category`/`Supplier` (já era assim desde o início, por serem FKs opcionais) |

A pergunta certa para decidir qual usar é sempre: **"o filho faz sentido sozinho, sem o pai?"**

- Um registro de **estoque** não faz sentido sem o produto que ele descreve — por isso `onDelete: Cascade`: apagar o produto apaga o estoque dele junto.
- Um **produto com histórico de vendas** não pode simplesmente sumir — isso apagaria rastro contábil/fiscal. Por isso o comportamento *padrão* (Restrict) foi mantido aí: a tentativa de `DELETE` é bloqueada (vira `409`, seção 5.4), e o caminho correto passa a ser **inativar** (`PUT` com `{ "active": false }`), não apagar.
- Um **produto sem categoria** ainda é um produto válido — só sem uma categoria atribuída. Por isso `SetNull`: apagar a categoria não quebra os produtos, só limpa o campo.

```prisma
model Stock {
  productId String  @unique
  product   Product @relation(fields: [productId], references: [id], onDelete: Cascade)
}
```

### 6.2 Por que `Decimal` para dinheiro, nunca `number`/`float`

Números de ponto flutuante (`float`/`double`, o que `number` é em JavaScript) não representam **exatamente** todos os valores decimais na base binária em que o computador opera internamente. O exemplo clássico:

```js
0.1 + 0.2 // 0.30000000000000004 em JavaScript puro
```

Para a maioria dos usos isso é inofensivo. Para dinheiro, é inaceitável — somar milhares de transações pequenas pode acumular um erro de centavos real. A solução é um tipo de **precisão decimal exata**:

```prisma
unitPrice Decimal @db.Decimal(10, 2)
```

`Decimal(10, 2)` quer dizer: até 10 dígitos no total, sendo 2 depois da vírgula. O Prisma expõe isso no código como um objeto `Prisma.Decimal`, com métodos próprios de aritmética exata (`.mul()`, `.plus()`, `.minus()`) em vez dos operadores `*`, `+`, `-` do JS — é por isso que o código de vendas/compras usa `product.unitPrice.mul(item.quantity)` em vez de `product.unitPrice * item.quantity`.

### 6.3 UUID como chave primária

Todos os modelos usam `id String @id @default(uuid())` em vez do clássico número auto-incremental (`1, 2, 3...`). Trade-offs:

- **Vantagem:** um UUID pode ser gerado **antes** de salvar no banco (inclusive no cliente), não revela "quantos registros existem" (um concorrente não descobre seu volume de vendas vendo que os IDs vão até 50.000), e nunca colide mesmo gerado em sistemas diferentes — importante se um dia o sistema tiver múltiplos bancos ou sincronização offline.
- **Desvantagem:** ocupa mais espaço em disco e é um pouco mais lento para indexar que um inteiro. Para o volume de uma loja (milhares a centenas de milhares de registros), essa desvantagem é irrelevante.

### 6.4 Histórico não se apaga

Princípio de design que atravessa várias partes do sistema: **vendas e compras nunca são deletadas, só canceladas** (`status: "CANCELED"`), e **usuários nunca são deletados, só desativados** (`active: false`). Isso preserva rastreabilidade — importante tanto para auditoria/contabilidade quanto simplesmente para não perder histórico que pode ser consultado depois. É o mesmo motivo pelo qual produtos com movimentação são protegidos contra `DELETE` (seção 6.1).

---

## 7. Transações atômicas: o problema de "múltiplas escritas"

### 7.1 Atomicidade (o "A" de ACID)

Uma venda não é **uma** escrita no banco — é várias: criar o registro de venda, criar cada item da venda, decrementar o estoque de cada produto, registrar a movimentação de saída. Se o servidor cair (ou uma dessas operações falhar) no meio do caminho, você não pode ficar com a venda **meio registrada** — um cenário em que o pagamento foi "feito" mas o estoque não baixou, ou vice-versa, é exatamente o tipo de inconsistência que corrompe um sistema financeiro.

`$transaction` do Prisma garante **atomicidade**: tudo dentro do bloco acontece, ou nada acontece.

```typescript
const sale = await prisma.$transaction(async (tx) => {
  // se qualquer linha aqui lançar um erro,
  // TUDO que já rodou antes dela nesta transação é desfeito (rollback)
  const created = await tx.sale.create({ ... });
  // ...
  return created;
});
```

Note que dentro da transação se usa `tx` (não `prisma` diretamente) — é esse objeto que garante que todas as operações rodam na mesma conexão/transação do banco.

### 7.2 O problema da condição de corrida no estoque

Imagine dois vendedores, em dois computadores diferentes, vendendo **ao mesmo tempo** a última unidade de um produto. Um jeito ingênuo de decrementar estoque seria:

```typescript
// ERRADO — sujeito a condição de corrida (race condition)
const stock = await tx.stock.findUnique({ where: { productId } });
if (stock.quantity < quantity) throw new ApiError(409, "Sem estoque");
await tx.stock.update({ where: { productId }, data: { quantity: stock.quantity - quantity } });
```

O problema: entre o `findUnique` (ler o saldo) e o `update` (escrever o novo saldo), existe uma janela de tempo. Se duas requisições passarem por essa janela "ao mesmo tempo", **ambas podem ler o mesmo saldo (ex.: 1 unidade) antes de qualquer uma escrever**, e as duas decidem que há estoque suficiente — resultado: a loja vendeu 2 unidades de um produto que só tinha 1. Isso é uma **condição de corrida** (*race condition*).

A solução usada aqui é fazer a checagem e o decremento **na mesma instrução atômica do banco**, usando `updateMany` com uma condição `WHERE`:

```typescript
const result = await tx.stock.updateMany({
  where: { productId: item.productId, quantity: { gte: item.quantity } },
  data: { quantity: { decrement: item.quantity } },
});
if (result.count === 0) {
  throw new ApiError(409, `Estoque insuficiente para o produto ${product.name}`);
}
```

Isso funciona porque o banco de dados executa o `WHERE quantity >= X` e o `UPDATE` **como uma única operação indivisível**, a nível do motor do banco — não tem janela de tempo entre "ler" e "escrever" em que outra transação possa intrometer-se. Se `result.count` vier `0`, significa que a condição `quantity >= item.quantity` não bateu em nenhuma linha no momento exato da escrita — ou seja, não havia saldo suficiente *naquele instante*, de forma garantida mesmo sob concorrência. Essa técnica (combinar a verificação de uma invariante com a escrita, no banco, atomicamente) é um padrão geral de controle de concorrência, não uma particularidade do Prisma.

### 7.3 Rollback em múltiplos itens

Quando uma venda tem vários itens e **um deles** não tem saldo, o comportamento correto é: **nenhum** item deve sair do estoque, nem os que tinham saldo suficiente. Isso é consequência direta de estar tudo dentro do mesmo `$transaction` — o `throw` no meio do laço `for` interrompe a função, e o Prisma desfaz automaticamente tudo que já tinha sido escrito na transação até ali (incluindo o `tx.sale.create` e os decrementos de itens anteriores do mesmo laço). **Isso foi testado e confirmado neste projeto**: vender 2 itens onde o segundo não tem saldo resulta em **nenhuma** alteração de estoque, nem no primeiro item.

### 7.4 Cancelamento: a mesma lógica, invertida

Cancelar uma compra precisa **retirar** do estoque o que tinha entrado; cancelar uma venda precisa **devolver**. O cancelamento de compra tem uma nuance interessante: parte da mercadoria recebida numa compra pode já ter sido vendida antes do cancelamento. Por isso, cancelar uma compra também usa a técnica da seção 7.2 — só retira do estoque **se o saldo atual ainda cobrir** a quantidade da compra original; senão, devolve `409` explicando que não é possível estornar porque parte já foi vendida.

---

## 8. Busca sem acento e segurança contra SQL Injection

### 8.1 O problema: "insensitive" não resolve acento

`mode: "insensitive"` no Prisma faz uma busca ignorar maiúsculas/minúsculas (`"LAPIS"` encontra `"lapis"`), mas **não** ignora acentuação — `"lapis"` não encontraria `"Lápis"`. Para isso, é preciso uma função específica do PostgreSQL: a extensão `unaccent`.

```sql
CREATE EXTENSION IF NOT EXISTS unaccent;
```

Isso foi feito como uma **migration** (`prisma/migrations/.../migration.sql`) — extensões de banco não são algo que o schema do Prisma expressa nativamente nesta configuração, então entram como SQL puro dentro do fluxo normal de migrations, continuando versionadas e reproduzíveis junto com o resto do schema.

### 8.2 `$queryRaw` com segurança

Para comparar usando `unaccent` dos dois lados (nome salvo e termo buscado), é preciso SQL manual — o Prisma não tem um helper de alto nível para isso:

```typescript
const rows = await prisma.$queryRaw<{ id: string }[]>(
  Prisma.sql`SELECT id FROM ${TABLES[table]} WHERE unaccent(name) ILIKE unaccent(${pattern})`
);
```

Dois cuidados de segurança, que **sempre** precisam estar presentes quando SQL manual é escrito:

1. **Nunca interpolar diretamente uma string vinda do usuário dentro do SQL** (isso seria uma SQL Injection clássica — ex.: um `search` malicioso como `'; DROP TABLE users; --`). A função `Prisma.sql` com *template literals* faz o Prisma tratar `${pattern}` como um **parâmetro vinculado** (*bound parameter*) — o valor é enviado separado do comando SQL, então nunca é interpretado como parte do comando, não importa o que ele contenha.
2. **Nomes de tabela não podem ser parametrizados dessa forma** (SQL não permite bind de identificadores, só de valores) — por isso existe uma lista fixa e pré-aprovada (`TABLES`), e a função só aceita uma chave dessa lista, nunca uma string arbitrária vinda de fora.

Além disso, o padrão de busca (`%termo%`) usa `LIKE`/`ILIKE`, onde `%` e `_` são caracteres curinga. Se o usuário digitasse literalmente um `%` na busca (ex.: procurando por "100%"), ele seria interpretado como curinga em vez de caractere literal — por isso existe o `escapeLike`:

```typescript
function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}
```

Isso escapa `%`, `_` e `\` antes de montar o padrão, garantindo que o usuário busque pelo texto literal que digitou.

---

## 9. Upload de imagem de produto

A rota `POST /products/:id/image` recebe um arquivo via `multipart/form-data` (o mesmo formato que um `<form>` HTML usa para enviar arquivos) e grava em `public/uploads`.

Três validações acontecem **antes** de qualquer escrita em disco — validar cedo, no ponto de entrada, é o mesmo princípio da seção 4.1 aplicado a arquivos:

```typescript
if (!(file instanceof File)) throw new ApiError(400, "Envie o arquivo no campo 'image'");
if (!ALLOWED_TYPES.includes(file.type)) throw new ApiError(400, "Formato inválido...");
if (file.size > MAX_SIZE_BYTES) throw new ApiError(400, "A imagem deve ter no máximo 5MB");
```

- **Tipo de arquivo** (`image/png`, `image/jpeg`, `image/webp`): impede que alguém suba um executável disfarçado ou um arquivo HTML/script, por exemplo.
- **Tamanho máximo**: evita que uma única requisição consuma disco/banda de forma desproporcional (um rudimento de proteção contra abuso).
- **Nome do arquivo derivado do ID do produto** (`${id}.${extensão}`), nunca do nome original enviado pelo cliente: isso evita um ataque de **path traversal**, onde um nome de arquivo malicioso (`../../etc/passwd`, por exemplo) tentaria escrever fora da pasta pretendida. Como o nome final nunca usa texto vindo do cliente, esse vetor simplesmente não existe aqui.

A pasta `public/uploads` está no `.gitignore` — arquivos enviados por usuários não devem ir para o controle de versão (são dados de runtime, não código).

---

## 10. Desenho da API REST

### 10.1 Recursos e verbos

A API segue a convenção REST: cada tipo de entidade é um **recurso** (`/products`, `/sales`...), e o verbo HTTP expressa a ação:

| Verbo | Ação | Exemplo |
|---|---|---|
| `GET` | Ler (coleção ou item) | `GET /products`, `GET /products/:id` |
| `POST` | Criar | `POST /products` |
| `PUT` | Atualizar (substituir campos) | `PUT /products/:id` |
| `PATCH` | Atualizar parcialmente / transição de estado | `PATCH /sales/:id` (cancelar) |
| `DELETE` | Remover (ou, aqui, inativar/bloquear conforme a regra) | `DELETE /products/:id` |

Note o uso de `PATCH` (não `PUT`) para cancelar uma venda/compra: a diferença semântica é que `PUT` sugere "aqui está o novo estado inteiro do recurso", enquanto `PATCH` sugere "aplique esta mudança específica" — cancelar é uma transição de estado pontual (`PENDING/COMPLETED → CANCELED`), não uma reescrita geral do registro.

### 10.2 Sub-recursos

`PUT /products/:id/stock` e `POST /products/:id/image` são **sub-recursos**: operações que fazem sentido apenas no contexto de um produto específico, mas que merecem sua própria rota em vez de inchar o `PUT /products/:id` genérico com responsabilidades diferentes (atualizar cadastro vs. ajustar estoque vs. trocar imagem são três operações com regras e permissões próprias, mesmo que todas "pertençam" a um produto).

### 10.3 Paginação, filtro e ordenação como convenção

Toda rota de listagem devolve o mesmo formato de envelope:

```json
{
  "data": [ /* itens da página atual */ ],
  "meta": { "page": 1, "perPage": 10, "total": 47, "totalPages": 5 }
}
```

Isso é uma convenção deliberada: um cliente (frontend) que consome essa API aprende o formato **uma vez** e reaproveita em qualquer recurso, sem surpresas.

---

## 11. Mapa de arquivos — o que cada um faz

| Arquivo | Responsabilidade |
|---|---|
| `src/proxy.ts` | Autenticação: valida JWT do cookie, injeta `x-user-id`/`x-user-role` |
| `src/lib/auth/hash.ts` | Hash e comparação de senha (bcrypt) |
| `src/lib/auth/token.ts` | Assinar e verificar JWT (jose) |
| `src/lib/auth/guards.ts` | Autorização: `getAuthUser`, `requireRole` |
| `src/lib/prisma.ts` | Instância única do Prisma Client (+ `adapter-pg`), reexporta o namespace `Prisma` |
| `src/lib/api-error.ts` | `ApiError` + `handleApiError` (tradução central de erro → status HTTP) |
| `src/lib/search.ts` | Busca por nome sem distinção de acento (`unaccent`), com proteção contra SQL injection |
| `src/schemas/*.schema.ts` | Um arquivo por recurso: formato esperado de criação/atualização/filtro (Zod) |
| `src/schemas/pagination.schema.ts` | Schema-base reutilizado por todo filtro de listagem |
| `src/app/api/auth/{login,logout}` | Entrar/sair da sessão |
| `src/app/api/users` | CRUD de usuários — só ADMIN, nunca expõe `password` |
| `src/app/api/categories`, `/suppliers`, `/clients` | CRUD dos cadastros de apoio |
| `src/app/api/products` | CRUD de produtos + busca/filtro/ordenação |
| `src/app/api/products/[id]/stock` | Ajuste manual de estoque (gera movimentação) |
| `src/app/api/products/[id]/image` | Upload da foto do produto |
| `src/app/api/stocks/low` | Lista produtos com saldo no mínimo ou abaixo |
| `src/app/api/stock-movements` | Histórico de entradas/saídas de estoque |
| `src/app/api/purchases` | Registrar compra (entrada) / listar / cancelar |
| `src/app/api/sales` | Registrar venda (saída) / listar / cancelar |
| `prisma/schema.prisma` | Modelo de dados: tabelas, relações, tipos |
| `prisma/seed.ts` | Dados de exemplo (usuários, categorias, fornecedores, clientes, produtos) |
| `docker-compose.yml` | Sobe um PostgreSQL local para desenvolvimento |

---

## 12. Como rodar o projeto

```bash
cd "Área de trabalho/Projeto_Fullstack"
docker compose up -d        # sobe o Postgres (porta 5433)
npm install
npx prisma migrate deploy   # aplica as migrations no banco
npx prisma db seed          # popula com os dados de exemplo
npm run dev                 # sobe a API
```

Usuários de teste (senha `123456` para todos):

| E-mail | Papel |
|---|---|
| `admin@crm.com` | ADMIN |
| `vendedor@crm.com` | SELLER |
| `estoque@crm.com` | STOCK |

---

## 13. O que foi validado, e por quê validar assim

Todo o fluxo foi testado via `curl` simulando um cliente HTTP real, em vez de só confiar na leitura do código — a lógica de autorização, transação e tratamento de erro só se prova correta rodando de verdade, com o banco real reagindo. Os casos testados (e por que cada um importa):

- Login/logout e bloqueio de usuário inativo → confirma que a seção 2.6 fecha a brecha de segurança.
- Cada recurso respeitando a matriz de permissões (403 nos casos certos) → confirma que a seção 3 está de fato aplicada, não só escrita.
- Busca encontrando o mesmo resultado com e sem acento → confirma a seção 8.
- Venda com estoque insuficiente em um item de vários **não altera nenhum estoque** → confirma a atomicidade da seção 7.3, o ponto mais fácil de "parecer certo" no código e estar errado na prática.
- Apagar cliente/produto em uso devolvendo `409` (não `500`) → confirma o tratamento de `P2003` da seção 5.4.
- Apagar produto sem movimentação remove o estoque junto (`Cascade`) → confirma a seção 6.1.

---

## 14. Limitações conhecidas (decisões conscientes, não esquecimentos)

- **Token continua válido até expirar, mesmo após o usuário ser desativado.** Como o JWT não depende de consulta ao banco a cada requisição (essa é a vantagem da seção 2.2), desativar um usuário impede um **novo login**, mas uma sessão já aberta continua funcionando até o token expirar (7 dias). Resolver isso de verdade exigiria ou consultar o banco a cada requisição (perdendo parte da vantagem do JWT) ou um esquema de tokens de curta duração com *refresh token*.
- **Upload de imagem fica em `public/uploads`** (disco local do servidor), não em um serviço de armazenamento externo (ex.: S3, Supabase Storage). Para múltiplas instâncias de servidor ou deploy em ambiente efêmero, isso precisaria migrar para um storage externo — mas toda a validação de tipo/tamanho já escrita continua igual, só a parte de "onde salvar o arquivo" mudaria.
- **Sem rate limiting no login.** Não há proteção contra tentativas repetidas de senha (força bruta). Ficou fora de escopo deste projeto.
- **Sem testes automatizados.** A validação foi manual (via `curl`), documentada na seção 13 — não existe uma suíte de testes que rode sozinha a cada mudança futura.
