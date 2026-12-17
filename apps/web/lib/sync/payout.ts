import { getSupabaseAdmin } from "@/lib/supabase/server";
import { COMPANIES, ledgerOwner, PAYOUT_THRESHOLD_USD, type AdMobConnectionRow } from "@/lib/companies";

/**
 * Regra de pagamento do AdMob: por volta do dia 21 do mês M ele paga tudo que
 * fechou até M-1, se o saldo passar do mínimo (US$ 100). A API do AdMob não
 * expõe pagamentos, então a partir do dia 22 marcamos esses meses como pagos.
 * Devolve os meses (YYYY-MM-01) a marcar e a data do pagamento, ou null.
 */
export function payoutToMark(months: { month: string; gross: number; status: string }[], today: string) {
  if (Number(today.slice(8, 10)) < 22) return null;
  const current = `${today.slice(0, 7)}-01`;
  const due = months.filter((m) => m.status === "closed" && m.month < current);
  const total = due.reduce((s, m) => s + Number(m.gross), 0);
  if (due.length === 0 || total < PAYOUT_THRESHOLD_USD) return null;
  return { months: due.map((m) => m.month), paidAt: `${today.slice(0, 7)}-21`, totalUsd: total };
}

/**
 * Dá baixa automática nas empresas que não são a Diced (a Diced é marcada à mão
 * no Banco, com o valor que caiu). Roda no cron diário.
 */
export async function autoMarkPayouts(today: string) {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.from("api_connections").select("user_id,status,config,updated_at")
    .eq("provider", "admob").not("user_id", "is", null).not("refresh_token", "is", null);
  const conns: AdMobConnectionRow[] = ((data as { user_id: string; status: string; config: { account_id?: string } | null; updated_at: string | null }[] | null) ?? [])
    .map((c) => ({ user_id: c.user_id, status: c.status, account_id: c.config?.account_id ?? null, updated_at: c.updated_at }));

  const results: Record<string, string> = {};
  for (const c of COMPANIES) {
    if (c.key === "diced") continue;
    const owner = ledgerOwner(conns, c.publisher);
    if (!owner) continue;
    const { data: months } = await supabase.from("monthly_earnings").select("month,gross,status").eq("user_id", owner);
    const mark = payoutToMark((months as { month: string; gross: number; status: string }[] | null) ?? [], today);
    if (!mark) continue;
    const { error } = await supabase.from("monthly_earnings")
      .update({ status: "paid", paid_at: mark.paidAt, updated_at: new Date().toISOString() })
      .eq("user_id", owner).eq("status", "closed").in("month", mark.months);
    results[c.key] = error ? `error: ${error.message}` : `pago em ${mark.paidAt}: ${mark.months.join(", ")} (US$ ${mark.totalUsd.toFixed(2)})`;
  }
  return results;
}
