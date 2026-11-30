import { getAppMeta, getLedger, type AppMeta } from "@/lib/data";
import { getAdMobAccessToken } from "@/lib/google/admob";
import { fetchSourceReport, GA4_MIN_DATE, listGA4AndroidStreams } from "@/lib/google/analytics";
import { splitRevenue, type Ga4AppData, type SplitResult } from "@/lib/managers";
import type { DateRange } from "@/lib/period";

export interface ManagerRevenue extends SplitResult {
  appMeta: Map<string, AppMeta>;
  /** Erro geral do Google (desconectado, escopo faltando...). Com erro, tudo cai em sem atribuição. */
  googleError: string | null;
  /** Propriedades do GA4 que não responderam à listagem de streams (apps delas caem em sem atribuição). */
  failedProperties: number;
}

export async function getManagerRevenue(userId: string, range: DateRange): Promise<ManagerRevenue> {
  const apps = await getAppMeta(userId);
  const ledger = await getLedger(userId, range, apps.map((a) => a.id));

  const admob = new Map<string, Map<string, number>>();
  for (const row of ledger) {
    if (row.revenue === 0) continue;
    const months = admob.get(row.appId) ?? new Map<string, number>();
    const m = row.date.slice(0, 7);
    months.set(m, (months.get(m) ?? 0) + row.revenue);
    admob.set(row.appId, months);
  }

  const ga4 = new Map<string, Ga4AppData>();
  let googleError: string | null = null;
  let failedProperties = 0;

  // Token uma vez só: chamadas paralelas ao refresh disputariam a mesma linha
  const token = await getAdMobAccessToken(userId);
  if (!token) {
    googleError = "Conexão com o Google caiu. Reconecte em Configurações.";
  } else {
    try {
      const listed = await listGA4AndroidStreams(token);
      const streams = listed.streams;
      failedProperties = listed.failedProperties;
      const byPackage = new Map(apps.map((a) => [a.packageName, a.id]));
      const wanted = streams.filter((s) => byPackage.has(s.packageName));
      const propertyIds = [...new Set(wanted.map((s) => s.propertyId))];
      const gaRange = { from: range.from ?? GA4_MIN_DATE, to: range.to };
      const reports = await Promise.allSettled(propertyIds.map((id) => fetchSourceReport(token, id, gaRange)));
      const reportOf = new Map(propertyIds.map((id, i) => [id, reports[i]!]));

      for (const stream of wanted) {
        const appId = byPackage.get(stream.packageName)!;
        const report = reportOf.get(stream.propertyId)!;
        const current = ga4.get(appId) ?? { status: "ok" as const, thresholded: false, months: new Map() };
        if (report.status === "rejected") {
          ga4.set(appId, { ...current, status: "failed" });
          continue;
        }
        if (current.status === "failed") continue;
        // Mesmo pacote em mais de uma propriedade (Firebase antigo + novo): soma
        for (const [m, streamsOfMonth] of report.value.months) {
          const s = streamsOfMonth.get(stream.streamId);
          if (!s) continue;
          const cur = current.months.get(m) ?? { total: 0, bySource: new Map() };
          cur.total += s.total;
          for (const [src, v] of s.bySource) {
            const p = cur.bySource.get(src) ?? { revenue: 0, users: 0 };
            cur.bySource.set(src, { revenue: p.revenue + v.revenue, users: p.users + v.users });
          }
          current.months.set(m, cur);
        }
        ga4.set(appId, { ...current, thresholded: current.thresholded || report.value.thresholded });
      }
    } catch (e) {
      googleError = `Não foi possível ler o Google Analytics: ${e instanceof Error ? e.message : String(e)}`;
      ga4.clear();
    }
  }

  const split = splitRevenue(admob, googleError ? new Map([...admob.keys()].map((id) => [id, { status: "failed" as const, months: new Map() }])) : ga4);
  return { ...split, appMeta: new Map(apps.map((a) => [a.id, a])), googleError, failedProperties };
}
