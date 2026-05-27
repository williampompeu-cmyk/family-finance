-- ============================================================
-- 001_schema.sql
-- Tabelas principais do FamilyFinance
-- ============================================================

-- Famílias
CREATE TABLE public.families (
  id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text        NOT NULL,
  invite_code text        UNIQUE NOT NULL DEFAULT substring(gen_random_uuid()::text, 1, 8),
  created_at  timestamptz DEFAULT now()
);

-- Perfis de usuário (extensão de auth.users)
-- family_id é nullable: usuário recém-cadastrado ainda não pertence a nenhuma família
CREATE TABLE public.profiles (
  id         uuid  PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  family_id  uuid  REFERENCES public.families(id) ON DELETE SET NULL,
  name       text  NOT NULL,
  role       text  NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
  created_at timestamptz DEFAULT now()
);

-- Categorias de gasto
CREATE TABLE public.categories (
  id         uuid    PRIMARY KEY DEFAULT gen_random_uuid(),
  family_id  uuid    NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  name       text    NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  archived   boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Lançamentos de gastos
CREATE TABLE public.expenses (
  id          uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid           NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  family_id   uuid           NOT NULL REFERENCES public.families(id) ON DELETE CASCADE,
  category_id uuid           REFERENCES public.categories(id) ON DELETE SET NULL,
  amount      numeric(12, 2) NOT NULL CHECK (amount > 0),
  date        date           NOT NULL,
  description text,
  created_at  timestamptz    DEFAULT now(),
  updated_at  timestamptz    DEFAULT now()
);

-- ============================================================
-- Índices de performance
-- ============================================================
CREATE INDEX idx_profiles_family_id   ON public.profiles(family_id);
CREATE INDEX idx_categories_family_id ON public.categories(family_id);
CREATE INDEX idx_expenses_family_id   ON public.expenses(family_id);
CREATE INDEX idx_expenses_user_id     ON public.expenses(user_id);
CREATE INDEX idx_expenses_date        ON public.expenses(date);
CREATE INDEX idx_expenses_category_id ON public.expenses(category_id);
