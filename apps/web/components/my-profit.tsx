import Link from "next/link";
import { Card } from "@diced/ui/card";
import type { Profit } from "@/lib/profit";
import { COMPANIES } from "@/lib/companies";

const usd = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS: Record<string, string> = {
  disconnected: "não conectada",
  error: "erro na conexão",
  pending_migration: "aguardando migração do banco",
};

/** "Meu lucro": a parte do Marcelo em cada empresa (Diced 100%, Trek 40%, TN 50%), em R$. */
export function MyProfit({ profit }: { profit: Profit }) {
  const money = (v: number) => (profit.usdBrl ? brl(v * profit.usdBrl) : usd(v));
  const windows = [
    { label: "Hoje (parcial)", value: profit.today.mineUsd },
    { label: "Ontem", value: profit.yesterday.mineUsd },
    { label: "Este mês", value: profit.month.mineUsd },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold font-heading md:text-lg">Meu lucro</h2>
        <p className="text-xs text-zinc-500">
          {profit.usdBrl ? `dólar a ${brl(profit.usdBrl)}` : "cotação indisponível, valores em USD"}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
        {windows.map((w) => (
          <div key={w.label} className="min-w-0 rounded-xl border border-white/5 bg-white/[0.02] p-3">
            <p className="text-[11px] text-zinc-400 md:text-xs">{w.label}</p>
            <p className="mt-1 truncate text-lg font-bold tabular-nums text-white font-heading md:text-2xl">{money(w.value)}</p>
          </div>
        ))}
      </div>

      <ul className="mt-4 space-y-1.5">
        {profit.byCompany.map((c) => {
          const status = profit.companies.find((s) => s.key === c.key);
          const problem = status && status.status !== "connected" ? STATUS[status.status] ?? status.status : null;
          return (
            <li key={c.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
              <span className="text-zinc-200">
                {c.name} <span className="text-xs text-zinc-500">{Math.round(c.share * 100)}%</span>
                {problem && (
                  <Link href="/settings" className="ml-2 text-xs text-amber-300 underline underline-offset-2">{problem}</Link>
                )}
              </span>
              <span className="tabular-nums text-white">
                {money(c.month.mineUsd)}
                <span className="ml-2 text-xs text-zinc-500">
                  ontem {money(c.yesterday.mineUsd)} · bruto no mês {usd(c.month.grossUsd)}
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-zinc-500">
        Ganho estimado do AdMob de cada empresa × sua participação ({COMPANIES.map((c) => `${c.name} ${Math.round(c.share * 100)}%`).join(", ")}).
      </p>
    </Card>
  );
}
