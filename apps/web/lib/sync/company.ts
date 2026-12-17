import { getSupabaseAdmin } from "@/lib/supabase/server";
import { fetchDailyEarningsUsd, firstAdMobAccount, getAdMobAccessToken } from "@/lib/google/admob";
import { extractRows, formatAdMobDate, microsToUsd } from "@/lib/sync/parse";
import { EXTRA_COMPANIES } from "@/lib/companies";
import { toBrazilDateStr } from "@/lib/date";

/**
 * Coleta o ganho total por dia da conta AdMob de cada empresa conectada
 * (Trek, TN). Upsert por dia — nunca apaga; dia sem linha no relatório
 * não sobrescreve nada.
 */
export async function syncCompanyRevenue(userId: string, opts: { lookbackDays: number }) {
  const supabase = getSupabaseAdmin();
  const results: Record<string, string> = {};
  const today = toBrazilDateStr();
  const from = new Date(`${today}T12:00:00`);
  from.setDate(from.getDate() - opts.lookbackDays);
  const range = { from: from.toISOString().slice(0, 10), to: today };

  for (const company of EXTRA_COMPANIES) {
    const { data: conn } = await supabase
      .from("api_connections")
      .select("config, refresh_token")
      .eq("provider", company.provider)
      .eq("user_id", userId)
      .maybeSingle();
    const connection = conn as { config: Record<string, string> | null; refresh_token: string | null } | null;
    if (!connection?.refresh_token) continue;

    const mark = (fields: Record<string, unknown>) =>
      supabase.from("api_connections").update({ ...fields, updated_at: new Date().toISOString() })
        .eq("provider", company.provider).eq("user_id", userId);

    try {
      const token = await getAdMobAccessToken(userId, company.provider);
      if (!token) throw new Error("Conexão com o Google caiu. Reconecte em Configurações.");

      let accountId = connection.config?.account_id;
      if (!accountId) {
        accountId = (await firstAdMobAccount(token)) ?? undefined;
        if (!accountId) throw new Error("Essa conta Google não tem conta AdMob.");
        await mark({ config: { account_id: accountId } });
      }

      const rows = extractRows(await fetchDailyEarningsUsd(token, accountId, range)).flatMap((row) => {
        const date = formatAdMobDate(row.dimensionValues?.DATE?.value);
        const e = row.metricValues?.ESTIMATED_EARNINGS;
        return date ? [{ user_id: userId, company: company.key, date, revenue_usd: microsToUsd(e?.microsValue ?? e?.decimalValue), synced_at: new Date().toISOString() }] : [];
      });

      if (rows.length > 0) {
        const { error } = await supabase.from("company_daily_revenue").upsert(rows, { onConflict: "user_id,company,date" });
        if (error) throw new Error(`company_daily_revenue: ${error.message}`);
      }
      await mark({ status: "connected", error_message: null, last_sync: new Date().toISOString() });
      results[company.key] = `ok (${rows.length} dias)`;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      await mark({ status: "error", error_message: message });
      results[company.key] = `error: ${message}`;
    }
  }
  return results;
}
