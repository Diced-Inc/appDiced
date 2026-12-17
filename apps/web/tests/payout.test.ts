import { describe, it, expect } from "vitest";
import { payoutToMark } from "@/lib/sync/payout";

const trek = [
  { month: "2026-09-01", gross: 30.2, status: "paid" },
  { month: "2026-10-01", gross: 39.41, status: "closed" },
  { month: "2026-11-01", gross: 86.93, status: "closed" },
  { month: "2026-12-01", gross: 134.45, status: "open" },
];

describe("payoutToMark", () => {
  it("antes do dia 22 não marca nada (o pagamento ainda não saiu)", () => {
    expect(payoutToMark(trek, "2026-12-21")).toBeNull();
  });

  it("no dia 22 marca out+nov juntos (passaram de US$ 100), pagos no dia 21", () => {
    const r = payoutToMark(trek, "2026-12-22")!;
    expect(r.months).toEqual(["2026-10-01", "2026-11-01"]);
    expect(r.paidAt).toBe("2026-12-21");
    expect(r.totalUsd).toBeCloseTo(126.34);
  });

  it("abaixo de US$ 100 não marca: acumula pro mês seguinte", () => {
    expect(payoutToMark([{ month: "2026-10-01", gross: 38.99, status: "closed" }], "2026-11-25")).toBeNull();
  });

  it("nunca marca o mês corrente", () => {
    expect(payoutToMark([{ month: "2026-12-01", gross: 500, status: "closed" }], "2026-12-25")).toBeNull();
  });
});
