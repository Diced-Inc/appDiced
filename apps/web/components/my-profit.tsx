import Link from "next/link";
import { Card } from "@diced/ui/card";
import type { Profit } from "@/lib/profit";
import { COMPANIES, PAYOUT_THRESHOLD_USD } from "@/lib/companies";

const usd = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const STATUS: Record<string, string> = {
  disconnected: "não conectada",
  error: "erro na conexão",
  pending_migration: "aguardando migração do banco",
};

function monthShort(yyyymm: string) {
  const s = new Date(`${yyyymm}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Próximo dia 21 (data em que o AdMob paga). */
function nextPayday(today: string) {
  const d = new Date(`${today}T12:00:00`);
  const target = d.getDate() <= 21 ? new Date(d.getFullYear(), d.getMonth(), 21, 12) : new Date(d.getFullYear(), d.getMonth() + 1, 21, 12);
  return target.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

/** "Meu lucro": a parte do Marcelo em cada empresa (Diced 100%, Trek 40%, TN 50%), em R$. */
export function MyProfit({ profit }: { profit: Profit }) {
  const money = (v: number) => (profit.usdBrl ? brl(v * profit.usdBrl) : usd(v));
  const payday = nextPayday(profit.today_date);
  const waiting = profit.receivable.filter((r) => !r.payable && r.grossUsd > 0);
  const windows = [
    { label: "Hoje (parcial)", value: profit.today.mineUsd, hint: null },
    { label: "Ontem", value: profit.yesterday.mineUsd, hint: null },
    { label: "Este mês", value: profit.month.mineUsd, hint: "acumulando" },
    {
      label: `A receber ~${payday}`,
      value: profit.payableMineUsd,
      hint: waiting.length ? `+ ${waiting.map((w) => `${w.name} ${money(w.mineUsd)}`).join(", ")} acumulando` : "meses fechados",
      highlight: true,
    },
  ];

  return (
    <Card>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold font-heading md:text-lg">Meu lucro</h2>
        <p className="text-xs text-zinc-500">
          {profit.usdBrl ? `dólar a ${brl(profit.usdBrl)}` : "cotação indisponível, valores em USD"}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        {windows.map((w) => (
          <div
            key={w.label}
            className={`min-w-0 rounded-xl border p-3 ${w.highlight ? "border-violet-500/30 bg-violet-500/[0.07]" : "border-white/5 bg-white/[0.02]"}`}
          >
            <p className={`text-[11px] md:text-xs ${w.highlight ? "text-violet-200" : "text-zinc-400"}`}>{w.label}</p>
            <p className="mt-1 truncate text-lg font-bold tabular-nums text-white font-heading md:text-2xl">{money(w.value)}</p>
            {w.hint && <p className="mt-0.5 text-[11px] text-zinc-500">{w.hint}</p>}
          </div>
        ))}
      </div>

      <ul className="mt-4 space-y-1.5">
        {profit.byCompany.map((c) => {
          const status = profit.companies.find((s) => s.key === c.key);
          const problem = status && status.status !== "connected" ? STATUS[status.status] ?? status.status : null;
          const r = profit.receivable.find((x) => x.key === c.key);
          return (
            <li key={c.key} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
              <span className="text-zinc-200">
                {c.name} <span className="text-xs text-zinc-500">{Math.round(c.share * 100)}%</span>
                {problem && (
                  <Link href="/settings" className="ml-2 text-xs text-amber-300 underline underline-offset-2">{problem}</Link>
                )}
              </span>
              <span className="text-xs tabular-nums text-zinc-400">
                {r && r.grossUsd > 0 ? (
                  <>
                    <span className="text-zinc-500">{r.months.map(monthShort).join(" + ")}</span>{" "}
                    <span className="text-sm text-white">{money(r.mineUsd)}</span>{" "}
                    <span className={r.payable ? "text-emerald-400" : "text-amber-300"}>
                      {r.payable ? `cai ~${payday}` : `acumulando (bruto ${usd(r.grossUsd)} < ${usd(PAYOUT_THRESHOLD_USD)})`}
                    </span>
                  </>
                ) : (
                  <span className="text-zinc-500">nada fechado a receber</span>
                )}
                <span className="mx-2 text-zinc-600">·</span>
                <span className="text-zinc-500">este mês</span> <span className="text-sm text-white">{money(c.month.mineUsd)}</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-xs text-zinc-500">
        Ganho estimado do AdMob × sua participação ({COMPANIES.map((c) => `${c.name} ${Math.round(c.share * 100)}%`).join(", ")}).
        Trek: o AdMob só paga quando o saldo passa de {usd(PAYOUT_THRESHOLD_USD)}; abaixo disso os meses se juntam. Baixa automática no dia 22.
      </p>
    </Card>
  );
}
