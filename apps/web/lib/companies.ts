/**
 * Empresas em que o Marcelo tem participação, cada uma com a própria conta AdMob
 * (`publisher`). A receita de uma empresa vem do livro-razão do login cuja conexão
 * AdMob principal é a conta dela (ex.: um login conectou a Diced, outro a Trek);
 * sem esse login, do total diário em `company_daily_revenue` (botão "Outras empresas").
 */
// ponytail: % fixas no código; se mudarem com frequência, vira coluna no banco.
export const COMPANIES = [
  { key: "diced", name: "Diced", share: 1, provider: "admob", publisher: "pub-9056618302050353" },
  { key: "trek", name: "Trek", share: 0.4, provider: "admob_trek", publisher: "pub-2958802573030458" },
  { key: "tn", name: "TN", share: 0.5, provider: "admob_tn", publisher: null },
] as const;

export type CompanyKey = (typeof COMPANIES)[number]["key"];
export type Company = (typeof COMPANIES)[number];
/** Empresas cuja receita vem de `company_daily_revenue` (todas menos a Diced). */
export const EXTRA_COMPANIES = COMPANIES.filter((c) => c.key !== "diced");

/** "accounts/pub-1" e "pub-1" são a mesma conta AdMob. */
export function sameAdMobAccount(a: string | null | undefined, b: string | null | undefined): boolean {
  const norm = (s: string | null | undefined) => (s ?? "").replace(/^accounts\//, "").trim();
  return !!norm(a) && norm(a) === norm(b);
}

export interface AdMobConnectionRow {
  user_id: string;
  status: string;
  account_id: string | null;
  updated_at: string | null;
}

/** Login cujo AdMob principal é a conta `publisher` (conectado primeiro, depois o mais recente). */
export function ledgerOwner(conns: AdMobConnectionRow[], publisher: string | null): string | null {
  if (!publisher) return null;
  const matches = conns
    .filter((c) => sameAdMobAccount(c.account_id, publisher))
    .sort((a, b) => Number(b.status === "connected") - Number(a.status === "connected") || (b.updated_at ?? "").localeCompare(a.updated_at ?? ""));
  return matches[0]?.user_id ?? null;
}

export function companyByKey(key: unknown): Company | undefined {
  return COMPANIES.find((c) => c.key === key);
}

export interface CompanyDay {
  company: CompanyKey;
  date: string;
  revenueUsd: number;
}

export interface ProfitWindow {
  /** Receita bruta da conta AdMob (100%). */
  grossUsd: number;
  /** A parte do Marcelo (bruto × %). */
  mineUsd: number;
}

export interface ProfitSummary {
  today: ProfitWindow;
  yesterday: ProfitWindow;
  month: ProfitWindow;
  /** Mês anterior: é o que o AdMob paga por volta do dia 21 deste mês. */
  lastMonth: ProfitWindow;
  byCompany: { key: CompanyKey; name: string; share: number; today: ProfitWindow; yesterday: ProfitWindow; month: ProfitWindow; lastMonth: ProfitWindow }[];
}

/** "2026-12-17" → "2026-11" */
export function previousMonth(today: string): string {
  const [y, m] = today.split("-").map(Number) as [number, number];
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

const empty = (): ProfitWindow => ({ grossUsd: 0, mineUsd: 0 });
const add = (w: ProfitWindow, gross: number, share: number) => {
  w.grossUsd += gross;
  w.mineUsd += gross * share;
};

/** Soma por janela (hoje, ontem, mês corrente, mês passado) e por empresa, aplicando a % de cada uma. */
export function summarizeProfit(days: CompanyDay[], today: string, yesterday: string): ProfitSummary {
  const month = today.slice(0, 7);
  const lastMonth = previousMonth(today);
  const WINDOWS = ["today", "yesterday", "month", "lastMonth"] as const;
  const result: ProfitSummary = { today: empty(), yesterday: empty(), month: empty(), lastMonth: empty(), byCompany: [] };
  for (const c of COMPANIES) {
    const row = { key: c.key, name: c.name, share: c.share, today: empty(), yesterday: empty(), month: empty(), lastMonth: empty() };
    for (const d of days) {
      if (d.company !== c.key) continue;
      if (d.date === today) add(row.today, d.revenueUsd, c.share);
      if (d.date === yesterday) add(row.yesterday, d.revenueUsd, c.share);
      if (d.date.slice(0, 7) === month) add(row.month, d.revenueUsd, c.share);
      if (d.date.slice(0, 7) === lastMonth) add(row.lastMonth, d.revenueUsd, c.share);
    }
    for (const k of WINDOWS) add(result[k], row[k].grossUsd, c.share);
    result.byCompany.push(row);
  }
  // mineUsd do total = soma das partes (não bruto × uma % só)
  for (const k of WINDOWS)
    result[k].mineUsd = result.byCompany.reduce((s, r) => s + r[k].mineUsd, 0);
  return result;
}

export const PAYOUT_THRESHOLD_USD = 100;

export interface ReceivableInfo {
  /** Meses fechados ainda não pagos (YYYY-MM). */
  months: string[];
  grossUsd: number;
  mineUsd: number;
  /** true = passou do mínimo do AdMob e sai no próximo dia ~21; false = continua acumulando. */
  payable: boolean;
}

/**
 * Saldo a receber de uma conta AdMob: os meses fechados e não pagos se acumulam
 * até passar de US$ 100; aí tudo sai junto por volta do dia 21.
 */
export function receivableFrom(months: { month: string; gross: number; status: string }[], share: number): ReceivableInfo {
  const closed = months.filter((m) => m.status === "closed").sort((a, b) => a.month.localeCompare(b.month));
  const grossUsd = closed.reduce((s, m) => s + Number(m.gross), 0);
  return {
    months: closed.map((m) => m.month.slice(0, 7)),
    grossUsd,
    mineUsd: grossUsd * share,
    payable: grossUsd >= PAYOUT_THRESHOLD_USD,
  };
}
