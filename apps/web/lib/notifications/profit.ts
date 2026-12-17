import { getSupabaseAdmin } from "@/lib/supabase/server";
import { sendPushToUsers } from "@/lib/push";
import { getProfit, type Profit } from "@/lib/profit";
import { COMPANIES, ledgerOwner, PAYOUT_THRESHOLD_USD, type AdMobConnectionRow } from "@/lib/companies";

/** Hora cheia em São Paulo (0–23). */
export function brazilHour(date = new Date()): number {
  return Number(date.toLocaleString("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false })) % 24;
}

const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const usd = (v: number) => `US$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export interface ProfitPush {
  kind: string;
  key: string;
  title: string;
  body: string;
  url: string;
}

/** Quais avisos de lucro cabem agora (pura: decide, não envia). */
export function profitPushes(p: Profit, hour: number): ProfitPush[] {
  if (hour < 9) return [];
  const money = (v: number) => (p.usdBrl ? brl(v * p.usdBrl) : usd(v));
  const day = Number(p.today_date.slice(8, 10));
  const month = p.today_date.slice(0, 7);
  const out: ProfitPush[] = [];
  const payable = p.receivable.filter((r) => r.payable && r.grossUsd > 0);

  if (day === 21 && payable.length) {
    const parts = payable.map((r) =>
      r.key === "diced" ? `Diced ${money(r.mineUsd)}` : `${r.name} repassa ${usd(r.mineUsd)} (${Math.round(r.share * 100)}% de ${usd(r.grossUsd)})`
    );
    out.push({ kind: "profit_payday", key: month, title: `AdMob paga hoje: ${money(p.payableMineUsd)} pra você`, body: parts.join(" · "), url: "/" });
  } else {
    const byCompany = p.byCompany.filter((c) => c.yesterday.grossUsd > 0).map((c) => `${c.name} ${money(c.yesterday.mineUsd)}`).join(" · ");
    out.push({
      kind: "profit_daily",
      key: p.today_date,
      title: `Lucro ontem: ${money(p.yesterday.mineUsd)}`,
      body: `Mês ${money(p.month.mineUsd)} · dia 21 ${money(p.payableMineUsd)}${byCompany ? `\n${byCompany}` : ""}`,
      url: "/",
    });
  }

  // Trek (ou outra sócia) com saldo abaixo do mínimo: avisa quando o mês corrente fizer passar de US$ 100
  for (const r of p.receivable) {
    if (r.key === "diced" || r.payable) continue;
    const c = p.byCompany.find((b) => b.key === r.key);
    if (!c || r.grossUsd + c.month.grossUsd < PAYOUT_THRESHOLD_USD) continue;
    out.push({
      kind: "profit_threshold",
      key: `${r.key}:${month}`,
      title: `${r.name} passou de ${usd(PAYOUT_THRESHOLD_USD)}`,
      body: `Saldo ${usd(r.grossUsd + c.month.grossUsd)}: entra no pagamento do dia 21 do mês que vem`,
      url: "/",
    });
  }
  return out;
}

/** Roda no cron horário; cada aviso sai uma vez (dedup em notifications_sent). */
export async function runProfitNotifications() {
  const supabase = getSupabaseAdmin();
  const { data } = await supabase.from("api_connections").select("user_id,status,config,updated_at")
    .eq("provider", "admob").not("user_id", "is", null).not("refresh_token", "is", null);
  const conns: AdMobConnectionRow[] = ((data as { user_id: string; status: string; config: { account_id?: string } | null; updated_at: string | null }[] | null) ?? [])
    .map((c) => ({ user_id: c.user_id, status: c.status, account_id: c.config?.account_id ?? null, updated_at: c.updated_at }));
  const owners = [...new Set(COMPANIES.map((c) => ledgerOwner(conns, c.publisher)).filter((u): u is string => !!u))];
  const main = ledgerOwner(conns, COMPANIES[0].publisher);
  if (!main) return [];

  const sent: string[] = [];
  for (const push of profitPushes(await getProfit(main), brazilHour())) {
    const { error } = await supabase.from("notifications_sent").insert({ user_id: main, kind: push.kind, key: push.key });
    if (error) continue; // já enviado (unique) ou falha ao registrar: não arrisca mandar duplicado
    const n = await sendPushToUsers(owners, { title: push.title, body: push.body, url: push.url });
    sent.push(`${push.kind}:${push.key} → ${n} aparelho(s)`);
  }
  return sent;
}
