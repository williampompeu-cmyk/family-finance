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
    const inviteCode = body?.invite_code?.trim();

    if (!inviteCode || typeof inviteCode !== "string") {
      return json({ error: "Campo 'invite_code' é obrigatório" }, 400);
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

    const supabaseAdmin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    // maybeSingle() retorna null (não erro) quando o código não existe
    const { data: family, error: familyError } = await supabaseAdmin
      .from("families")
      .select("id, name")
      .eq("invite_code", inviteCode)
      .maybeSingle();

    if (familyError) throw familyError;

    if (!family) {
      return json({ error: "Código de convite inválido" }, 404);
    }

    const { error: updateError } = await supabaseAdmin
      .from("profiles")
      .update({ family_id: family.id })
      .eq("id", user.id);

    if (updateError) throw updateError;

    return json({ family_id: family.id, family_name: family.name });
  } catch (err) {
    console.error("join-family error:", err);
    return json({ error: (err as Error).message }, 500);
  }
});

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
