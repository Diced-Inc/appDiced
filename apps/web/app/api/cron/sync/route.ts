import { NextRequest, NextResponse } from "next/server";
import { syncAdMob, listConnectedAdMobUsers } from "@/lib/sync/admob";
import { syncPlayStore } from "@/lib/sync/play";
import { saveRevenueSnapshot } from "@/lib/sync/snapshot";
import { runNotificationRules } from "@/lib/notifications/rules";
import { syncCompanyRevenue } from "@/lib/sync/company";
import { autoMarkPayouts } from "@/lib/sync/payout";
import { runProfitNotifications } from "@/lib/notifications/profit";
import { toBrazilDateStr } from "@/lib/date";

export const maxDuration = 300;

/**
 * Cron de coleta. Dois modos:
 *  - ?mode=hourly (padrão): snapshot horário + AdMob lookback 7d — chamado
 *    de hora em hora pelo cron-job.org
 *  - ?mode=daily: AdMob lookback 90d + Play Store + notificações — chamado
 *    1x/dia pelo cron da Vercel
 */
export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization");
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const mode = req.nextUrl.searchParams.get("mode") === "daily" ? "daily" : "hourly";
  const userIds = await listConnectedAdMobUsers();
  const results: Record<string, unknown> = { mode };

  for (const userId of userIds) {
    try {
      const admob = await syncAdMob(userId, {
        lookbackDays: mode === "daily" ? 90 : 7,
      });
      // Resultado completo (contagens + warnings): rota é protegida por CRON_SECRET
      // e os warnings são a única visão de falhas parciais (país / ad unit)
      results[`admob_${userId}`] = admob;
      await saveRevenueSnapshot(userId);

      // Trek / TN: total diário de cada conta AdMob conectada (lucro em /api/lucro)
      results[`companies_${userId}`] = await syncCompanyRevenue(userId, {
        lookbackDays: mode === "daily" ? 90 : 7,
      });

      if (mode === "daily") {
        const play = await syncPlayStore(userId);
        results[`play_${userId}`] = play.success ? "success" : `error: ${play.error}`;

        const sent = await runNotificationRules(userId, { statusChanges: play.statusChanges });
        if (sent.length > 0) results[`notify_${userId}`] = sent;
      }
    } catch (e) {
      results[`user_${userId}`] = `error: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  // Celular: lucro de ontem (~9h), dia do pagamento (21) e Trek passando de US$ 100. Uma vez cada.
  try {
    results.profit_push = await runProfitNotifications();
  } catch (e) {
    results.profit_push = `error: ${e instanceof Error ? e.message : String(e)}`;
  }

  // Trek: baixa automática do pagamento do AdMob (dia 22+, saldo ≥ US$ 100). Diced é marcada à mão no Banco.
  if (mode === "daily") {
    try {
      results.payouts = await autoMarkPayouts(toBrazilDateStr());
    } catch (e) {
      results.payouts = `error: ${e instanceof Error ? e.message : String(e)}`;
    }
  }

  return NextResponse.json({ success: true, results });
}
