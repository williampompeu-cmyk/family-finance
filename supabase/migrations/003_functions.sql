-- ============================================================
-- 003_functions.sql
-- Funções, triggers e regras de negócio — FamilyFinance
-- ============================================================

-- ------------------------------------------------------------
-- 1. Trigger: criar profile automaticamente ao registrar usuário
--
-- Este trigger é criado em auth.users (schema auth), o que exige
-- permissão de superuser. Execute este arquivo pelo SQL Editor
-- do Supabase Dashboard (que roda como postgres/superuser).
-- SECURITY DEFINER + SET search_path evitam injeção via search_path.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', NEW.email),
    'member'
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ------------------------------------------------------------
-- 2. Trigger: atualizar updated_at em expenses a cada UPDATE
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_expense_updated
  BEFORE UPDATE ON public.expenses
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ------------------------------------------------------------
-- 3. Função: inserir categorias padrão para uma família nova
--
-- Chamada pela Edge Function create-family via supabase.rpc().
-- SECURITY DEFINER permite que a Edge Function chame via service
-- role sem necessitar de policy de INSERT em categories.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_default_categories(p_family_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.categories (family_id, name, is_default)
  VALUES
    (p_family_id, 'Alimentação', true),
    (p_family_id, 'Transporte',  true),
    (p_family_id, 'Moradia',     true),
    (p_family_id, 'Saúde',       true),
    (p_family_id, 'Educação',    true),
    (p_family_id, 'Lazer',       true),
    (p_family_id, 'Assinaturas', true),
    (p_family_id, 'Outros',      true);
END;
$$;

-- ------------------------------------------------------------
-- 4. Trigger: impede remover o último admin de uma família
--
-- Dispara em BEFORE UPDATE de profiles. Se o usuário alterado
-- é o único admin da família e está sendo rebaixado ou saindo,
-- a operação é rejeitada com exceção.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_last_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF OLD.role = 'admin'
     AND (NEW.role <> 'admin' OR NEW.family_id IS DISTINCT FROM OLD.family_id)
  THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE family_id = OLD.family_id
        AND role = 'admin'
        AND id <> OLD.id
    ) THEN
      RAISE EXCEPTION 'Cannot remove the last admin from a family';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER enforce_last_admin
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_last_admin();
