import { NextRequest, NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getProfit } from "@/lib/profit";

/**
 * Lucro do dia para a automação do PC. Protegido pelo CRON_SECRET (sem sessão Clerk).
 * ponytail: painel de um usuário só — usa o dono da conexão AdMob da Diced
 * (a conectada mais recente). Com mais usuários, passar a identificar por token próprio.
 */
export async function GET(req: NextRequest) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data } = await getSupabaseAdmin()
    .from("api_connections")
    .select("user_id,status")
    .eq("provider", "admob")
    .not("user_id", "is", null)
    .not("refresh_token", "is", null)
    .order("updated_at", { ascending: false });
  const rows = (data as { user_id: string; status: string }[] | null) ?? [];
  const userId = (rows.find((r) => r.status === "connected") ?? rows[0])?.user_id;
  if (!userId) return NextResponse.json({ error: "Nenhuma conta AdMob conectada." }, { status: 404 });

  return NextResponse.json(await getProfit(userId), { headers: { "Cache-Control": "no-store" } });
}
