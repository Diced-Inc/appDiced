import { describe, it, expect } from "vitest";
import { splitRevenue, type Ga4AppData } from "@/lib/managers";

const months = (entries: Record<string, number>) => new Map(Object.entries(entries));
const ga4Month = (total: number, sources: Record<string, [number, number]>) => ({
  total,
  bySource: new Map(Object.entries(sources).map(([k, [revenue, users]]) => [k, { revenue, users }])),
});

function sumBuckets(r: { managers: Record<string, number>; other: number; unattributed: number }) {
  return Object.values(r.managers).reduce((a, b) => a + b, 0) + r.other + r.unattributed;
}

describe("splitRevenue", () => {
  const admob = new Map([
    ["louvai", months({ "2026-10": 100, "2026-11": 200 })],
    ["semFirebase", months({ "2026-11": 50 })],
    ["falhou", months({ "2026-11": 30 })],
  ]);
  const ga4 = new Map<string, Ga4AppData>([
    ["louvai", {
      status: "ok",
      thresholded: true,
      months: new Map([
        // out: sem dado do GA4 no mês → sem atribuição (não vira "por fora")
        // nov: GA4 em outra moeda/escala — só a proporção importa
        ["2026-11", ga4Month(1000, { matheus: [250, 12], thiago: [100, 3], "google-play": [500, 40] })],
      ]),
    }],
    ["falhou", { status: "failed", months: new Map([["2026-11", ga4Month(10, { matheus: [10, 1] })]]) }],
  ]);

  const r = splitRevenue(admob, ga4);
  const app = (id: string) => r.apps.find((a) => a.appId === id)!;

  it("aplica a proporção do GA4 do mês sobre a receita do AdMob", () => {
    expect(app("louvai").managers.matheus).toBeCloseTo(50); // 25% de 200
    expect(app("louvai").managers.thiago).toBeCloseTo(20); // 10% de 200
    expect(app("louvai").installs).toEqual({ matheus: 12, thiago: 3 });
  });

  it("mês sem GA4, app sem stream e leitura falha viram sem atribuição", () => {
    expect(app("louvai").unattributed).toBeCloseTo(100);
    expect(app("semFirebase")).toMatchObject({ status: "no_stream", unattributed: 50, other: 0 });
    expect(app("falhou")).toMatchObject({ status: "failed", unattributed: 30 });
    expect(app("falhou").managers.matheus).toBe(0);
  });

  it("linhas omitidas pelo limite de privacidade ficam em outra origem", () => {
    // 200 - 50 - 20 = 130 (google-play 100 + 30 sem linha)
    expect(app("louvai").other).toBeCloseTo(130);
    expect(app("louvai").thresholded).toBe(true);
    expect(r.otherSources[0]).toEqual({ source: "google-play", revenue: 100 });
  });

  it("GA4 total zero não divide por zero", () => {
    const z = splitRevenue(new Map([["a", months({ "2026-11": 10 })]]),
      new Map([["a", { status: "ok", months: new Map([["2026-11", ga4Month(0, { matheus: [0, 2] })]]) } as Ga4AppData]]));
    expect(z.apps[0]).toMatchObject({ unattributed: 10, other: 0 });
  });

  it("origens que somam mais que o total são limitadas a 100%", () => {
    const o = splitRevenue(new Map([["a", months({ "2026-11": 10 })]]),
      new Map([["a", { status: "ok", months: new Map([["2026-11", ga4Month(5, { matheus: [4, 1], thiago: [4, 1] })]]) } as Ga4AppData]]));
    expect(o.managers.matheus + o.managers.thiago).toBeCloseTo(10);
    expect(o.other).toBeCloseTo(0);
  });

  it("baldes somam exatamente o total do AdMob", () => {
    expect(r.total).toBe(380);
    expect(sumBuckets(r)).toBeCloseTo(380, 9);
    for (const a of r.apps) expect(sumBuckets(a)).toBeCloseTo(a.total, 9);
  });
});
