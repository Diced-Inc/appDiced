import Link from "next/link";
import { auth } from "@clerk/nextjs/server";
import { TriangleAlert, UserRound, Store, CircleHelp } from "lucide-react";
import { Header } from "@/components/header";
import { PeriodSelector } from "@/components/period-selector";
import { AppIcon } from "@/components/app-icon";
import { Card } from "@diced/ui/card";
import { KpiCard } from "@diced/ui/kpi-card";
import { Badge } from "@diced/ui/badge";
import { getManagerRevenue } from "@/lib/manager-revenue";
import { MANAGERS } from "@/lib/managers";
import { isPeriodKey, resolvePeriod, PERIOD_LABELS, type PeriodKey } from "@/lib/period";

export const dynamic = "force-dynamic";

const icon = { size: 20, strokeWidth: 1.75 };
const fmt = (v: number) => `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (v: number, total: number) => (total > 0 ? `${((v / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%` : "—");

export default async function ManagersPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { userId } = await auth();
  if (!userId) return null;

  const { period } = await searchParams;
  const periodKey: PeriodKey = isPeriodKey(period) ? period : "month";
  const data = await getManagerRevenue(userId, resolvePeriod(periodKey));
  const measured = data.total - data.unattributed;
  const apps = [...data.apps].sort((a, b) => b.total - a.total);

  return (
    <div>
      <Header title="Gestores" />
      <div className="space-y-4 p-4 md:space-y-6 md:p-6">
        <PeriodSelector />

        {data.googleError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-500/20 bg-rose-500/[0.06] p-3 text-sm text-rose-200">
            <TriangleAlert size={18} strokeWidth={1.75} className="mt-0.5 shrink-0" />
            <p>
              {data.googleError}{" "}
              <Link href="/settings" className="underline underline-offset-2">Abrir Configurações</Link>
            </p>
          </div>
        )}

        {data.failedProperties > 0 && (
          <p className="text-xs text-amber-300">
            {data.failedProperties} propriedade(s) do Google Analytics não responderam; os apps delas estão em &quot;sem atribuição&quot;.
          </p>
        )}

        <div className="grid grid-cols-2 items-stretch gap-2 sm:gap-3 md:gap-4 lg:grid-cols-4">
          {MANAGERS.map((m) => (
            <KpiCard
              key={m.key}
              title={m.label}
              value={fmt(data.managers[m.key])}
              subtitle={`${pct(data.managers[m.key], data.total)} da receita · ${data.installs[m.key].toLocaleString("pt-BR")} instalações`}
              icon={<UserRound {...icon} />}
            />
          ))}
          <KpiCard
            title="Por fora"
            value={fmt(data.other)}
            subtitle={`${pct(data.other, data.total)} · orgânico e outras origens`}
            icon={<Store {...icon} />}
          />
          <KpiCard
            title="Sem atribuição"
            value={fmt(data.unattributed)}
            subtitle={`${pct(data.unattributed, data.total)} · app ou mês sem Analytics`}
            icon={<CircleHelp {...icon} />}
          />
        </div>

        <p className="text-xs text-zinc-500">
          {PERIOD_LABELS[periodKey]}: receita AdMob de {fmt(data.total)}, com origem medida em {pct(measured, data.total)} dela.
          Estimativa: a proporção de cada origem no Google Analytics (por mês e por app) é aplicada sobre a receita do AdMob.
        </p>

        <Card>
          <h2 className="text-base font-semibold font-heading md:text-lg">Por app</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead>
                <tr className="text-left text-xs text-zinc-500">
                  <th className="pb-2 font-medium">App</th>
                  <th className="pb-2 text-right font-medium">Total</th>
                  {MANAGERS.map((m) => <th key={m.key} className="pb-2 text-right font-medium">{m.label}</th>)}
                  <th className="pb-2 text-right font-medium">Por fora</th>
                  <th className="pb-2 text-right font-medium">Sem atribuição</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {apps.map((a) => {
                  const meta = data.appMeta.get(a.appId);
                  return (
                    <tr key={a.appId}>
                      <td className="py-2.5 pr-3">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <AppIcon icon={meta?.icon ?? ""} name={meta?.name ?? a.appId} size="sm" />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-white">{meta?.name ?? a.appId}</p>
                            {a.status === "no_stream" && <Badge variant="default">sem Analytics</Badge>}
                            {a.status === "failed" && <Badge variant="error">falha no GA4</Badge>}
                            {a.status === "ok" && a.noGa4Revenue && <Badge variant="warning">AdMob não ligado ao Firebase</Badge>}
                            {a.status === "ok" && !a.noGa4Revenue && a.thresholded && <Badge variant="warning">limite de privacidade</Badge>}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 text-right font-medium tabular-nums text-white">{fmt(a.total)}</td>
                      {MANAGERS.map((m) => (
                        <td key={m.key} className={`py-2.5 text-right tabular-nums ${a.managers[m.key] > 0 ? "text-violet-300" : "text-zinc-600"}`}>
                          {fmt(a.managers[m.key])}
                        </td>
                      ))}
                      <td className="py-2.5 text-right tabular-nums text-zinc-300">{fmt(a.other)}</td>
                      <td className="py-2.5 text-right tabular-nums text-zinc-500">{fmt(a.unattributed)}</td>
                    </tr>
                  );
                })}
                {apps.length === 0 && (
                  <tr><td colSpan={4 + MANAGERS.length} className="py-6 text-center text-zinc-500">Sem receita no período.</td></tr>
                )}
              </tbody>
            </table>
          </div>
          <p className="mt-3 border-t border-white/5 pt-3 text-xs text-zinc-500">
            &quot;Limite de privacidade&quot;: com pouco volume o Google Analytics esconde linhas pequenas; essa parte entra em &quot;por fora&quot; e o valor do gestor pode estar abaixo do real.
          </p>
        </Card>

        <Card>
          <h2 className="text-base font-semibold font-heading md:text-lg">Origens dentro de &quot;por fora&quot;</h2>
          <p className="mt-1 text-xs text-zinc-400">
            utm_source que o Analytics registrou fora dos gestores. Se aparecer uma tag de gestor escrita diferente, ela está aqui.
          </p>
          <ul className="mt-4 space-y-1.5">
            {data.otherSources.slice(0, 12).map((s) => (
              <li key={s.source} className="flex items-center justify-between gap-3 rounded-lg bg-white/[0.03] px-3 py-2 text-sm">
                <code className="min-w-0 truncate text-zinc-200">{s.source}</code>
                <span className="shrink-0 tabular-nums text-white">
                  {fmt(s.revenue)} <span className="text-xs text-zinc-500">{pct(s.revenue, data.total)}</span>
                </span>
              </li>
            ))}
            {data.otherSources.length === 0 && <li className="text-sm text-zinc-500">Nenhuma origem medida no período.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
