import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getProfit } from "@/lib/profit";
import { EXTRA_COMPANIES } from "@/lib/companies";

/**
 * Lucro do dia para a automação do PC. Protegido pelo CRON_SECRET (sem sessão Clerk).
 * ponytail: painel de um usuário só — usa quem conectou a Trek/TN; antes disso, o
 * dono da conexão AdMob da Diced mais recente. Com mais usuários, token próprio por usuário.
 */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = getSupabaseAdmin();
  // Quem conectou a Trek/TN é o usuário certo (há mais de um login com a conta da Diced)
  const { data: owners } = await db.from("api_connections").select("user_id")
    .in("provider", EXTRA_COMPANIES.map((c) => c.provider)).not("refresh_token", "is", null).not("user_id", "is", null)
    .order("updated_at", { ascending: false }).limit(1);
  const { data } = await db
    .from("api_connections")
    .select("user_id,status")
    .eq("provider", "admob")
    .not("user_id", "is", null)
    .not("refresh_token", "is", null)
    .order("updated_at", { ascending: false });
  const rows = (data as { user_id: string; status: string }[] | null) ?? [];
  const owner = (owners as { user_id: string }[] | null)?.[0]?.user_id;
  const userId = owner ?? (rows.find((r) => r.status === "connected") ?? rows[0])?.user_id;
  if (!userId) return NextResponse.json({ error: "Nenhuma conta AdMob conectada." }, { status: 404 });

  return NextResponse.json(await getProfit(userId), { headers: { "Cache-Control": "no-store" } });
}
