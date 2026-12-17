/**
 * Empresas em que o Marcelo tem participação. Cada uma tem a própria conta
 * Google/AdMob; a Diced é a conexão principal do painel (provider "admob",
 * receita por app no livro-razão). Trek e TN guardam só o total diário da
 * conta em `company_daily_revenue`.
 */
// ponytail: % fixas no código; se mudarem com frequência, vira coluna no banco.
export const COMPANIES = [
  { key: "diced", name: "Diced", share: 1, provider: "admob" },
  { key: "trek", name: "Trek", share: 0.4, provider: "admob_trek" },
  { key: "tn", name: "TN", share: 0.5, provider: "admob_tn" },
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
  byCompany: { key: CompanyKey; name: string; share: number; today: ProfitWindow; yesterday: ProfitWindow; month: ProfitWindow }[];
}

const empty = (): ProfitWindow => ({ grossUsd: 0, mineUsd: 0 });
const add = (w: ProfitWindow, gross: number, share: number) => {
  w.grossUsd += gross;
  w.mineUsd += gross * share;
};

/** Soma por janela (hoje, ontem, mês corrente) e por empresa, aplicando a % de cada uma. */
export function summarizeProfit(days: CompanyDay[], today: string, yesterday: string): ProfitSummary {
  const month = today.slice(0, 7);
  const result: ProfitSummary = { today: empty(), yesterday: empty(), month: empty(), byCompany: [] };
  for (const c of COMPANIES) {
    const row = { key: c.key, name: c.name, share: c.share, today: empty(), yesterday: empty(), month: empty() };
    for (const d of days) {
      if (d.company !== c.key) continue;
      if (d.date === today) add(row.today, d.revenueUsd, c.share);
      if (d.date === yesterday) add(row.yesterday, d.revenueUsd, c.share);
      if (d.date.slice(0, 7) === month) add(row.month, d.revenueUsd, c.share);
    }
    for (const k of ["today", "yesterday", "month"] as const) add(result[k], row[k].grossUsd, c.share);
    result.byCompany.push(row);
  }
  // mineUsd do total = soma das partes (não bruto × uma % só)
  for (const k of ["today", "yesterday", "month"] as const)
    result[k].mineUsd = result.byCompany.reduce((s, r) => s + r[k].mineUsd, 0);
  return result;
}
