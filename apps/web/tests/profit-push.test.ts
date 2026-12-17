import { describe, it, expect } from "vitest";
import { profitPushes, brazilHour } from "@/lib/notifications/profit";
import type { Profit } from "@/lib/profit";

const w = (grossUsd: number, mineUsd = grossUsd) => ({ grossUsd, mineUsd });
function profit(today: string, trekCarried: number, trekMonth: number): Profit {
  return {
    today: w(1), yesterday: w(12, 10), month: w(300, 250), lastMonth: w(400, 377),
    byCompany: [
      { key: "diced", name: "Diced", share: 1, today: w(1), yesterday: w(8), month: w(200), lastMonth: w(342) },
      { key: "trek", name: "Trek", share: 0.4, today: w(0), yesterday: w(5, 2), month: w(trekMonth, trekMonth * 0.4), lastMonth: w(87, 35) },
      { key: "tn", name: "TN", share: 0.5, today: w(0), yesterday: w(0), month: w(0), lastMonth: w(0) },
    ],
    today_date: today, yesterday_date: "x", usdBrl: 5, companies: [],
    receivable: [
      { key: "diced", name: "Diced", share: 1, months: ["2026-11"], grossUsd: 342, mineUsd: 342, payable: true },
      { key: "trek", name: "Trek", share: 0.4, months: ["2026-11"], grossUsd: trekCarried, mineUsd: trekCarried * 0.4, payable: trekCarried >= 100 },
    ],
    payableMineUsd: 342 + (trekCarried >= 100 ? trekCarried * 0.4 : 0),
  };
}

describe("profitPushes", () => {
  it("antes das 9h não manda nada", () => {
    expect(profitPushes(profit("2026-12-17", 126, 134), 8)).toEqual([]);
  });

  it("dia comum: resumo do lucro de ontem, chave = data (1 por dia)", () => {
    const [p] = profitPushes(profit("2026-12-17", 126, 134), 9);
    expect(p).toMatchObject({ kind: "profit_daily", key: "2026-12-17", title: "Lucro ontem: R$ 50,00" });
    expect(p!.body).toContain("Trek R$ 10,00");
  });

  it("dia 21: aviso de pagamento com o repasse da Trek no lugar do resumo", () => {
    const pushes = profitPushes(profit("2026-12-21", 126.34, 10), 10);
    expect(pushes.map((p) => p.kind)).toEqual(["profit_payday"]);
    expect(pushes[0]!.body).toContain("Trek repassa US$ 50,54 (40% de US$ 126,34)");
  });

  it("Trek abaixo do mínimo: avisa quando o mês corrente faz passar de US$ 100", () => {
    const kinds = profitPushes(profit("2026-11-25", 38.99, 70), 9).map((p) => p.kind);
    expect(kinds).toContain("profit_threshold");
    expect(profitPushes(profit("2026-11-10", 38.99, 20), 9).map((p) => p.kind)).not.toContain("profit_threshold");
  });

  it("brazilHour usa o fuso de São Paulo", () => {
    expect(brazilHour(new Date("2026-12-17T12:30:00Z"))).toBe(9);
    expect(brazilHour(new Date("2026-12-17T03:00:00Z"))).toBe(0);
  });
});
