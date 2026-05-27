# FamilyFinance — Backend Supabase

Backend completo de gestão de gastos familiar usando Supabase (PostgreSQL, Auth, RLS, Edge Functions).

---

## Pré-requisitos

- Conta no [Supabase](https://supabase.com)
- [Supabase CLI](https://supabase.com/docs/guides/cli) instalado: `npm install -g supabase`
- Node.js 18+ (para o CLI)

---

## Estrutura de arquivos

```
supabase/
├── migrations/
│   ├── 001_schema.sql       # Tabelas e índices
│   ├── 002_rls.sql          # Row Level Security
│   └── 003_functions.sql    # Triggers e funções
└── functions/
    ├── create-family/index.ts
    └── join-family/index.ts
types/
└── database.ts              # Tipos TypeScript para o frontend
```

---

## Deploy passo a passo

### 1. Criar o projeto no Supabase

1. Acesse [supabase.com/dashboard](https://supabase.com/dashboard) e clique em **New Project**.
2. Anote o **Project Ref** (visível na URL: `app.supabase.com/project/<ref>`).
3. Vá em **Settings → API** e copie:
   - `URL` → `SUPABASE_URL`
   - `anon public` → `SUPABASE_ANON_KEY`
   - `service_role secret` → `SUPABASE_SERVICE_ROLE_KEY` ⚠️ mantenha em segredo

---

### 2. Rodar as migrations no SQL Editor

No Supabase Dashboard, acesse **SQL Editor** e execute os arquivos **em ordem**:

**Passo 2a — Schema:**
```sql
-- Cole o conteúdo de supabase/migrations/001_schema.sql
```

**Passo 2b — RLS:**
```sql
-- Cole o conteúdo de supabase/migrations/002_rls.sql
```

**Passo 2c — Funções e Triggers:**
```sql
-- Cole o conteúdo de supabase/migrations/003_functions.sql
```

> **Importante:** o arquivo `003_functions.sql` cria um trigger em `auth.users`.
> Isso requer permissão de superuser — o SQL Editor do Dashboard executa como `postgres`,
> então funciona corretamente. Não execute via cliente REST ou SDK.

---

### 3. Verificar o trigger de criação de perfil

1. Vá em **Authentication → Users** e clique em **Add user → Create new user**.
2. Preencha email e senha de teste.
3. Vá em **Table Editor → profiles** e confirme que uma linha foi criada automaticamente.

---

### 4. Verificar as políticas RLS

Acesse **Authentication → Policies** e confirme que todas as tabelas (`families`, `profiles`, `categories`, `expenses`) possuem as políticas listadas.

---

### 5. Configurar o Supabase CLI e fazer link do projeto

```bash
supabase login
supabase link --project-ref <seu-project-ref>
```

---

### 6. Deploy das Edge Functions

```bash
supabase functions deploy create-family
supabase functions deploy join-family
```

---

### 7. Configurar o secret da service role nas Edge Functions

```bash
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=<sua-service-role-key>
```

> `SUPABASE_URL` e `SUPABASE_ANON_KEY` são injetados automaticamente pelo runtime do Supabase.
> Confirme os secrets configurados com: `supabase secrets list`

---

### 8. Testar as Edge Functions

**Criar família** (usuário que ainda não tem família):

```bash
curl -X POST https://<project-ref>.supabase.co/functions/v1/create-family \
  -H "Authorization: Bearer <user-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"name": "Família Silva"}'
```

Resposta esperada (`201`):
```json
{ "family_id": "uuid...", "invite_code": "a3f2b1c4" }
```

**Entrar em família via convite** (outro usuário, sem família):

```bash
curl -X POST https://<project-ref>.supabase.co/functions/v1/join-family \
  -H "Authorization: Bearer <outro-user-jwt>" \
  -H "Content-Type: application/json" \
  -d '{"invite_code": "a3f2b1c4"}'
```

Resposta esperada (`200`):
```json
{ "family_id": "uuid...", "family_name": "Família Silva" }
```

> Para obter o `<user-jwt>`: faça login via SDK e use `session.access_token`.

---

## Uso no frontend (React / Lovable)

```ts
import { createClient } from '@supabase/supabase-js'
import type { Database } from './types/database'

const supabase = createClient<Database>(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)

// Exemplo: buscar gastos da família
const { data: expenses } = await supabase
  .from('expenses')
  .select('*, categories(name), profiles(name)')
  .order('date', { ascending: false })

// Exemplo: inserir gasto
// Importante: sempre inclua family_id (exigido pela RLS)
const { data: profile } = await supabase
  .from('profiles')
  .select('family_id')
  .eq('id', user.id)
  .single()

await supabase.from('expenses').insert({
  user_id: user.id,
  family_id: profile.family_id,
  category_id: '...',
  amount: 49.90,
  date: '2026-05-26',
  description: 'Mercado',
})
```

---

## Regras de negócio importantes

| Regra | Onde é aplicada |
|-------|----------------|
| Usuário só pode pertencer a 1 família | Edge Functions (`create-family`, `join-family`) |
| Apenas admin cria/arquiva categorias | RLS policy `categories_insert_admin` / `categories_update_admin` |
| Apenas o dono edita/exclui seus gastos | RLS policy `expenses_update_own` / `expenses_delete_own` |
| Pelo menos 1 admin por família | Trigger `enforce_last_admin` em `profiles` |
| Profile criado automaticamente no cadastro | Trigger `on_auth_user_created` em `auth.users` |

---

## Variáveis de ambiente para o frontend

Crie um arquivo `.env` na raiz do projeto frontend:

```env
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_ANON_KEY=<anon-public-key>
```

> **Nunca** exponha a `service_role` key no frontend.
