import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return json({ error: "Missing Authorization header" }, 401);
    }

    // Cliente com o JWT do usuário — para validar identidade e checar estado atual
    const supabaseUser = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } },
    );

    const {
      data: { user },
      error: userError,
    } = await supabaseUser.auth.getUser();

    if (userError || !user) {
      return json({ error: "Unauthorized" }, 401);
    }

    const body = await req.json().catch(() => null);
    const name = body?.name?.trim();

    if (!name || typeof name !== "string") {
      return json({ error: "Campo 'name' é obrigatório" }, 400);
    }

    // Verifica se o usuário já pertence a uma família
    const { data: profile, error: profileError } = await supabaseUser
      .from("profiles")
      .select("family_id")
      .eq("id", user.id)
      .single();

    if (profileError) throw profileError;

    if (profile?.family_id) {
      return json({ error: "Usuário já pertence a uma família" }, 409);
    }

    // Cliente service role — para operações que bypassam RLS
    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // Cria a família
    const { data: family, error: familyError } = await supabaseAdmin
      .from("families")
      .insert({ name })
      .select("id, invite_code")
      .single();

    if (familyError || !family) {
      throw familyError ?? new Error("Falha ao criar família");
    }

    // Promove o criador a admin e associa à família
    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({ family_id: family.id, role: "admin" })
      .eq("id", user.id);

    if (updateError) throw updateError;

    // Insere as categorias padrão via RPC
    const { error: seedError } = await supabaseAdmin.rpc(
      "seed_default_categories",
      { p_family_id: family.id },
    );

    if (seedError) throw seedError;

    return json({ family_id: family.id, invite_code: family.invite_code }, 201);
  } catch (err) {
    console.error("create-family error:", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
