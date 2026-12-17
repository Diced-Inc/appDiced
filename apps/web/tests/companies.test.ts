import { describe, it, expect } from "vitest";
import { summarizeProfit, companyByKey } from "@/lib/companies";

describe("summarizeProfit", () => {
  const r = summarizeProfit(
    [
      { company: "diced", date: "2026-12-16", revenueUsd: 10 },
      { company: "diced", date: "2026-12-15", revenueUsd: 20 },
      { company: "trek", date: "2026-12-16", revenueUsd: 100 },
      { company: "trek", date: "2026-12-01", revenueUsd: 50 },
      { company: "trek", date: "2026-11-30", revenueUsd: 999 }, // mês passado: fora
      { company: "tn", date: "2026-12-15", revenueUsd: 8 },
    ],
    "2026-12-16",
    "2026-12-15"
  );

  it("aplica a % de cada empresa", () => {
    expect(r.today).toEqual({ grossUsd: 110, mineUsd: 10 + 40 });
    expect(r.yesterday).toEqual({ grossUsd: 28, mineUsd: 20 + 4 });
    expect(r.month.mineUsd).toBeCloseTo(30 + 150 * 0.4 + 8 * 0.5);
  });

  it("detalha por empresa e ignora o mês anterior", () => {
    const trek = r.byCompany.find((c) => c.key === "trek")!;
    expect(trek.month).toEqual({ grossUsd: 150, mineUsd: 60 });
    expect(r.byCompany.map((c) => c.key)).toEqual(["diced", "trek", "tn"]);
  });

  it("empresa sem dado fica zerada", () => {
    const e = summarizeProfit([], "2026-12-16", "2026-12-15");
    expect(e.month).toEqual({ grossUsd: 0, mineUsd: 0 });
    expect(e.byCompany).toHaveLength(3);
  });

  it("companyByKey só aceita empresa conhecida", () => {
    expect(companyByKey("trek")?.provider).toBe("admob_trek");
    expect(companyByKey("x")).toBeUndefined();
  });
});

describe("sameAdMobAccount", () => {
  it("compara com e sem o prefixo accounts/", async () => {
    const { sameAdMobAccount } = await import("@/lib/companies");
    expect(sameAdMobAccount("accounts/pub-9056618302050353", "pub-9056618302050353")).toBe(true);
    expect(sameAdMobAccount("accounts/pub-1", "accounts/pub-2")).toBe(false);
    expect(sameAdMobAccount(null, null)).toBe(false);
    expect(sameAdMobAccount("", "accounts/")).toBe(false);
  });
});
