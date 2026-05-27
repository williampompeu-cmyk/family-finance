-- ============================================================
-- 002_rls.sql
-- Row Level Security — FamilyFinance
-- ============================================================

-- ------------------------------------------------------------
-- Função helper: retorna o family_id do usuário autenticado
--
-- SECURITY DEFINER é obrigatório aqui: sem ele, chamar
-- get_my_family_id() dentro de uma policy de profiles causaria
-- recursão infinita (policy → função → lê profiles → policy…).
-- SET search_path = public previne ataques de search_path em
-- funções SECURITY DEFINER.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_family_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT family_id FROM public.profiles WHERE id = auth.uid();
$$;

-- ============================================================
-- Ativar RLS em todas as tabelas
-- ============================================================
ALTER TABLE public.families  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses  ENABLE ROW LEVEL SECURITY;

-- ============================================================
-- families
-- INSERT é bloqueado para o cliente — criação somente via
-- Edge Function com service role key.
-- ============================================================
CREATE POLICY "families_select_own"
  ON public.families
  FOR SELECT
  USING (id = public.get_my_family_id());

-- ============================================================
-- profiles
-- As duas políticas SELECT são aditivas (OR implícito do Postgres):
--   • Um usuário sem família pode ler apenas o próprio perfil.
--   • Um usuário com família pode ler todos os perfis da família.
-- ============================================================
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  USING (id = auth.uid());

CREATE POLICY "profiles_select_same_family"
  ON public.profiles
  FOR SELECT
  USING (
    family_id IS NOT NULL
    AND family_id = public.get_my_family_id()
  );

CREATE POLICY "profiles_update_own"
  ON public.profiles
  FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ============================================================
-- categories
-- ============================================================
CREATE POLICY "categories_select_family"
  ON public.categories
  FOR SELECT
  USING (family_id = public.get_my_family_id());

CREATE POLICY "categories_insert_admin"
  ON public.categories
  FOR INSERT
  WITH CHECK (
    family_id = public.get_my_family_id()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

CREATE POLICY "categories_update_admin"
  ON public.categories
  FOR UPDATE
  USING (family_id = public.get_my_family_id())
  WITH CHECK (
    family_id = public.get_my_family_id()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

-- ============================================================
-- expenses
-- ============================================================
CREATE POLICY "expenses_select_family"
  ON public.expenses
  FOR SELECT
  USING (family_id = public.get_my_family_id());

-- O frontend deve sempre incluir family_id ao inserir um gasto.
CREATE POLICY "expenses_insert_own"
  ON public.expenses
  FOR INSERT
  WITH CHECK (
    user_id = auth.uid()
    AND family_id = public.get_my_family_id()
  );

CREATE POLICY "expenses_update_own"
  ON public.expenses
  FOR UPDATE
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "expenses_delete_own"
  ON public.expenses
  FOR DELETE
  USING (user_id = auth.uid());
