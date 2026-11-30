/**
 * Receita por gestor: o AdMob não sabe de onde o usuário veio; o GA4 sabe
 * (`firstUserSource` = utm_source do Install Referrer da Play). O GA4 entra
 * SÓ como proporção — moeda da propriedade e subcontagem não importam — e a
 * proporção é aplicada mês a mês sobre a receita do livro-razão do AdMob.
 */

// ponytail: lista fixa; gestor novo = nova linha aqui (utm_source em minúsculas).
export const MANAGERS = [
  { key: "matheus", label: "Matheus" },
  { key: "thiago", label: "Thiago" },
] as const;
export type ManagerKey = (typeof MANAGERS)[number]["key"];

/** Por app: status da leitura do GA4 + dados por mês (YYYY-MM). */
export interface Ga4AppData {
  status: "ok" | "no_stream" | "failed";
  thresholded?: boolean;
  months: Map<string, { total: number; bySource: Map<string, { revenue: number; users: number }> }>;
}

export interface AppSplit {
  appId: string;
  total: number;
  managers: Record<ManagerKey, number>;
  installs: Record<ManagerKey, number>;
  /** Medido pelo GA4 como vindo de outra origem (orgânico, outros links...). */
  other: number;
  /** Receita do AdMob em meses sem dado utilizável do GA4 (não é "por fora"). */
  unattributed: number;
  status: Ga4AppData["status"];
  thresholded: boolean;
  /** Stream existe mas o GA4 não tem receita de anúncio no período (AdMob provavelmente não ligado ao Firebase). */
  noGa4Revenue: boolean;
}

export interface SplitResult {
  apps: AppSplit[];
  total: number;
  managers: Record<ManagerKey, number>;
  installs: Record<ManagerKey, number>;
  other: number;
  unattributed: number;
  /** Receita estimada por origem fora dos gestores (google-play, (direct), tags desconhecidas...). */
  otherSources: { source: string; revenue: number }[];
}

const zero = () => Object.fromEntries(MANAGERS.map((m) => [m.key, 0])) as Record<ManagerKey, number>;
const isManager = (source: string): source is ManagerKey => MANAGERS.some((m) => m.key === source);

/**
 * `admob`: appId → mês (YYYY-MM) → receita USD do razão.
 * `ga4`: appId → dados do GA4 (ausente = app sem stream).
 * Invariante: managers + other + unattributed == total (por app e no geral).
 */
export function splitRevenue(
  admob: Map<string, Map<string, number>>,
  ga4: Map<string, Ga4AppData>
): SplitResult {
  const result: SplitResult = { apps: [], total: 0, managers: zero(), installs: zero(), other: 0, unattributed: 0, otherSources: [] };
  const otherSources = new Map<string, number>();

  for (const [appId, months] of admob) {
    const data: Ga4AppData = ga4.get(appId) ?? { status: "no_stream", months: new Map() };
    const app: AppSplit = {
      appId, total: 0, managers: zero(), installs: zero(), other: 0, unattributed: 0,
      status: data.status, thresholded: !!data.thresholded,
      noGa4Revenue: data.status === "ok" && ![...data.months.values()].some((g) => g.total > 0),
    };

    for (const [month, revenue] of months) {
      app.total += revenue;
      const g = data.status === "ok" ? data.months.get(month) : undefined;
      if (!g || g.total <= 0) {
        app.unattributed += revenue;
        continue;
      }
      // Linhas por origem nunca podem passar do total do mês (cap no que resta).
      // O que sobra (linhas omitidas pelo limite de privacidade) fica em "outra origem".
      let share = 0;
      for (const [source, row] of g.bySource) {
        const s = Math.max(0, Math.min(1 - share, row.revenue / g.total));
        share += s;
        if (isManager(source)) app.managers[source] += revenue * s;
        else otherSources.set(source, (otherSources.get(source) ?? 0) + revenue * s);
      }
    }

    // "outra origem" fechada pela invariante: tudo que não é gestor nem sem atribuição
    const managed = MANAGERS.reduce((s, m) => s + app.managers[m.key], 0);
    app.other = app.total - app.unattributed - managed;

    for (const [, g] of data.status === "ok" ? data.months : []) {
      for (const m of MANAGERS) app.installs[m.key] += g.bySource.get(m.key)?.users ?? 0;
    }

    result.apps.push(app);
    result.total += app.total;
    result.other += app.other;
    result.unattributed += app.unattributed;
    for (const m of MANAGERS) {
      result.managers[m.key] += app.managers[m.key];
      result.installs[m.key] += app.installs[m.key];
    }
  }

  result.otherSources = [...otherSources]
    .map(([source, revenue]) => ({ source, revenue }))
    .filter((s) => s.revenue > 0)
    .sort((a, b) => b.revenue - a.revenue);
  return result;
}
