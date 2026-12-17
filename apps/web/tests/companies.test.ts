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

describe("ledgerOwner", () => {
  it("acha o login pela conta AdMob, preferindo o conectado e depois o mais recente", async () => {
    const { ledgerOwner } = await import("@/lib/companies");
    const conns = [
      { user_id: "velho", status: "error", account_id: "accounts/pub-9056618302050353", updated_at: "2026-12-17T03:00:00Z" },
      { user_id: "diced", status: "connected", account_id: "accounts/pub-9056618302050353", updated_at: "2026-12-16T00:00:00Z" },
      { user_id: "trek", status: "connected", account_id: "accounts/pub-2958802573030458", updated_at: "2026-12-17T03:05:00Z" },
    ];
    expect(ledgerOwner(conns, "pub-9056618302050353")).toBe("diced");
    expect(ledgerOwner(conns, "pub-2958802573030458")).toBe("trek");
    expect(ledgerOwner(conns, null)).toBeNull();
    expect(ledgerOwner(conns, "pub-1")).toBeNull();
  });
});

describe("mês passado (a receber)", () => {
  it("soma o mês anterior com a % de cada empresa, inclusive na virada do ano", async () => {
    const { summarizeProfit, previousMonth } = await import("@/lib/companies");
    expect(previousMonth("2026-12-17")).toBe("2026-11");
    expect(previousMonth("2027-01-05")).toBe("2026-12");
    const r = summarizeProfit([
      { company: "diced", date: "2026-11-30", revenueUsd: 200 },
      { company: "trek", date: "2026-11-02", revenueUsd: 100 },
      { company: "trek", date: "2026-10-31", revenueUsd: 999 },
      { company: "diced", date: "2026-12-01", revenueUsd: 5 },
    ], "2026-12-17", "2026-12-16");
    expect(r.lastMonth).toEqual({ grossUsd: 300, mineUsd: 240 });
    expect(r.month.mineUsd).toBe(5);
  });
});

describe("receivableFrom (mínimo de US$ 100 do AdMob)", () => {
  it("junta meses fechados abaixo do mínimo e só libera quando passa de 100 (caso real da Trek)", async () => {
    const { receivableFrom } = await import("@/lib/companies");
    const trek = [
      { month: "2026-09-01", gross: 30.2, status: "paid" },
      { month: "2026-10-01", gross: 39.41, status: "closed" },
      { month: "2026-11-01", gross: 86.93, status: "closed" },
      { month: "2026-12-01", gross: 134.45, status: "open" },
    ];
    const r = receivableFrom(trek, 0.4);
    expect(r.months).toEqual(["2026-10", "2026-11"]);
    expect(r.grossUsd).toBeCloseTo(126.34);
    expect(r.mineUsd).toBeCloseTo(50.536);
    expect(r.payable).toBe(true);
  });

  it("abaixo de 100 continua acumulando", async () => {
    const { receivableFrom } = await import("@/lib/companies");
    const r = receivableFrom([{ month: "2026-10-01", gross: 38.99, status: "closed" }], 0.4);
    expect(r.payable).toBe(false);
    expect(r.months).toEqual(["2026-10"]);
  });

  it("nada fechado = nada a receber", async () => {
    const { receivableFrom } = await import("@/lib/companies");
    expect(receivableFrom([{ month: "2026-12-01", gross: 50, status: "open" }], 1)).toEqual({ months: [], grossUsd: 0, mineUsd: 0, payable: false });
  });
});
