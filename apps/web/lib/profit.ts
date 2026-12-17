import { getSupabaseAdmin } from "@/lib/supabase/server";
import { getLedger } from "@/lib/data";
import { toBrazilDateStr } from "@/lib/date";
import { COMPANIES, EXTRA_COMPANIES, ledgerOwner, previousMonth, receivableFrom, type ReceivableInfo, summarizeProfit, type AdMobConnectionRow, type CompanyDay, type CompanyKey, type ProfitSummary } from "@/lib/companies";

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

export interface CompanyReceivable extends ReceivableInfo {
  key: CompanyKey;
  name: string;
  share: number;
}

export interface Profit extends ProfitSummary {
  today_date: string;
  yesterday_date: string;
  usdBrl: number | null;
  companies: CompanyStatus[];
  /**
   * O que cai no próximo dia ~21. Diced: o mês passado inteiro (paga todo mês).
   * Trek: meses fechados e não pagos, só se passarem de US$ 100 (senão acumulam).
   */
  receivable: CompanyReceivable[];
  /** Soma da sua parte só das empresas que pagam neste ciclo. */
  payableMineUsd: number;
}

function shift(date: string, days: number) {
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Lucro do Marcelo = Σ receita AdMob de cada empresa × participação dele.
 * Independe de qual login abriu o painel: cada empresa é achada pela conta AdMob.
 */
export async function getProfit(userId: string): Promise<Profit> {
  const supabase = getSupabaseAdmin();
  const today = toBrazilDateStr();
  const yesterday = shift(today, -1);
  // Desde o dia 1 do mês passado (cobre "ontem" mesmo no dia 1)
  const from = `${previousMonth(today)}-01`;

  const [admobConns, extra, conns, usdBrl] = await Promise.all([
    supabase.from("api_connections").select("user_id,status,config,updated_at").eq("provider", "admob").not("user_id", "is", null).not("refresh_token", "is", null),
    supabase.from("company_daily_revenue").select("company,date,revenue_usd").eq("user_id", userId).gte("date", from).lte("date", today),
    supabase.from("api_connections").select("provider,status,error_message,last_sync,refresh_token").eq("user_id", userId)
      .in("provider", COMPANIES.map((c) => c.provider)),
    getUsdBrl(),
  ]);

  const admobRows: AdMobConnectionRow[] = ((admobConns.data as { user_id: string; status: string; config: { account_id?: string } | null; updated_at: string | null }[] | null) ?? [])
    .map((c) => ({ user_id: c.user_id, status: c.status, account_id: c.config?.account_id ?? null, updated_at: c.updated_at }));
  const extraRows = (extra.data as { company: CompanyKey; date: string; revenue_usd: number }[] | null) ?? [];

  const days: CompanyDay[] = [];
  const owners = new Map<CompanyKey, string>();
  for (const c of COMPANIES) {
    // Diced sem login identificado pela conta: cai no login atual (comportamento antigo)
    const owner = ledgerOwner(admobRows, c.publisher) ?? (c.key === "diced" ? userId : null);
    if (owner) {
      owners.set(c.key, owner);
      for (const r of await getLedger(owner, { from, to: today })) days.push({ company: c.key, date: r.date, revenueUsd: r.revenue });
    } else {
      for (const r of extraRows) if (r.company === c.key) days.push({ company: c.key, date: r.date, revenueUsd: Number(r.revenue_usd) });
    }
  }

  // Tabela nova ainda não criada no Supabase → empresas extras aparecem como pendentes, Diced segue normal
  const migrationPending = !!extra.error;
  const rows = (conns.data as { provider: string; status: string; error_message: string | null; last_sync: string | null; refresh_token: string | null }[] | null) ?? [];
  const companies: CompanyStatus[] = COMPANIES.map((c) => {
    if (owners.has(c.key)) {
      const own = admobRows.find((r) => r.user_id === owners.get(c.key));
      return { key: c.key, status: own?.status ?? "connected", error: null, lastSync: own?.updated_at ?? null };
    }
    const row = rows.find((r) => r.provider === c.provider);
    const pending = migrationPending && EXTRA_COMPANIES.some((e) => e.key === c.key);
    return {
      key: c.key,
      status: pending ? "pending_migration" : !row?.refresh_token ? "disconnected" : row.status,
      error: pending ? null : row?.error_message ?? null,
      lastSync: row?.last_sync ?? null,
    };
  });

  const summary = summarizeProfit(days, today, yesterday);

  // A receber: Diced = mês passado (paga todo mês); outras com login próprio = regra do mínimo do AdMob
  const receivable: CompanyReceivable[] = [];
  for (const c of COMPANIES) {
    const row = summary.byCompany.find((b) => b.key === c.key)!;
    const owner = owners.get(c.key);
    let info: ReceivableInfo;
    if (c.key !== "diced" && owner) {
      const { data } = await supabase.from("monthly_earnings").select("month,gross,status").eq("user_id", owner);
      info = receivableFrom((data as { month: string; gross: number; status: string }[] | null) ?? [], c.share);
    } else {
      info = { months: [previousMonth(today)], grossUsd: row.lastMonth.grossUsd, mineUsd: row.lastMonth.mineUsd, payable: row.lastMonth.grossUsd > 0 };
    }
    receivable.push({ key: c.key, name: c.name, share: c.share, ...info });
  }
  const payableMineUsd = receivable.filter((r) => r.payable).reduce((s, r) => s + r.mineUsd, 0);

  return { ...summary, today_date: today, yesterday_date: yesterday, usdBrl, companies, receivable, payableMineUsd };
}
