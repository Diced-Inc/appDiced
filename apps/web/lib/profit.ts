import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getLedger } from "@/lib/data";
import { toBrazilDateStr } from "@/lib/date";
import { COMPANIES, EXTRA_COMPANIES, summarizeProfit, type CompanyDay, type CompanyKey, type ProfitSummary } from "@/lib/companies";

const valid = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 && v < 1000 ? v : null);

/** Dólar em reais: AwesomeAPI (intradia) e, se falhar — ela recusa IP de datacenter às vezes —, Frankfurter (BCE, diária). */
export async function getUsdBrl(): Promise<number | null> {
  const sources = [
    ["https://economia.awesomeapi.com.br/json/last/USD-BRL", (d: { USDBRL?: { bid?: string } }) => parseFloat(d?.USDBRL?.bid ?? "")],
    ["https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL", (d: { rates?: { BRL?: number } }) => d?.rates?.BRL],
  ] as const;
  for (const [url, pick] of sources) {
    try {
      const res = await fetch(url, { next: { revalidate: 3600 }, signal: AbortSignal.timeout(8000) });
      const rate = valid(res.ok ? pick(await res.json()) : null);
      if (rate) return rate;
    } catch {
      // tenta a próxima fonte
    }
  }
  return null;
}

export interface CompanyStatus {
  key: CompanyKey;
  /** connected | error | disconnected | pending_migration */
  status: string;
  error: string | null;
  lastSync: string | null;
}

export interface Profit extends ProfitSummary {
  today_date: string;
  yesterday_date: string;
  usdBrl: number | null;
  companies: CompanyStatus[];
}

function shift(date: string, days: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Lucro do Marcelo = Σ receita AdMob de cada empresa × participação dele. */
export async function getProfit(userId: string): Promise<Profit> {
  const supabase = getSupabaseAdmin();
  const today = toBrazilDateStr();
  const yesterday = shift(today, -1);
  const from = `${today.slice(0, 7)}-01` < yesterday ? `${today.slice(0, 7)}-01` : yesterday;

  const [ledger, extra, conns, usdBrl] = await Promise.all([
    getLedger(userId, { from, to: today }),
    supabase.from("company_daily_revenue").select("company,date,revenue_usd").eq("user_id", userId).gte("date", from).lte("date", today),
    supabase.from("api_connections").select("provider,status,error_message,last_sync,refresh_token").eq("user_id", userId)
      .in("provider", COMPANIES.map((c) => c.provider)),
    getUsdBrl(),
  ]);

  const days: CompanyDay[] = ledger.map((r) => ({ company: "diced", date: r.date, revenueUsd: r.revenue }));
  for (const r of (extra.data as { company: CompanyKey; date: string; revenue_usd: number }[] | null) ?? [])
    days.push({ company: r.company, date: r.date, revenueUsd: Number(r.revenue_usd) });

  // Tabela nova ainda não criada no Supabase → empresas extras aparecem como pendentes, Diced segue normal
  const migrationPending = !!extra.error;
  const rows = (conns.data as { provider: string; status: string; error_message: string | null; last_sync: string | null; refresh_token: string | null }[] | null) ?? [];
  const companies: CompanyStatus[] = COMPANIES.map((c) => {
    const row = rows.find((r) => r.provider === c.provider);
    const pending = migrationPending && EXTRA_COMPANIES.some((e) => e.key === c.key);
    return {
      key: c.key,
      status: pending ? "pending_migration" : !row?.refresh_token ? "disconnected" : row.status,
      error: pending ? null : row?.error_message ?? null,
      lastSync: row?.last_sync ?? null,
    };
  });

  return { ...summarizeProfit(days, today, yesterday), today_date: today, yesterday_date: yesterday, usdBrl, companies };
}
