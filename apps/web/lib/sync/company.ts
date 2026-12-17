import { getSupabaseAdmin } from "@/lib/supabase/server";
import { fetchDailyEarningsUsd, firstAdMobAccount, getAdMobAccessToken } from "@/lib/google/admob";
import { extractRows, formatAdMobDate, microsToUsd } from "@/lib/sync/parse";
import { COMPANIES, EXTRA_COMPANIES, sameAdMobAccount } from "@/lib/companies";
import { toBrazilDateStr } from "@/lib/date";

/**
 * Coleta o ganho total por dia da conta AdMob de cada empresa conectada
 * (Trek, TN). Upsert por dia — nunca apaga; dia sem linha no relatório
 * não sobrescreve nada.
 */
export async function syncCompanyRevenue(userId: string, opts: { lookbackDays: number }) {
  const supabase = getSupabaseAdmin();
  const results: Record<string, string> = {};
  // Conta AdMob já usada por outra empresa: conectar a Trek com a conta da Diced contaria a Diced duas vezes
  const { data: allConns } = await supabase.from("api_connections").select("provider, config")
    .eq("user_id", userId).in("provider", COMPANIES.map((c) => c.provider));
  const accountOf = new Map(((allConns as { provider: string; config: Record<string, string> | null }[] | null) ?? [])
    .map((c) => [c.provider, c.config?.account_id ?? null]));
  const today = toBrazilDateStr();
  const from = new Date(`${today}T12:00:00`);
  // Mínimo de 62 dias: o card mostra o mês passado inteiro e o relatório é um só (barato)
  from.setDate(from.getDate() - Math.max(opts.lookbackDays, 62));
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
      const clash = COMPANIES.find((c) => c.provider !== company.provider && sameAdMobAccount(accountOf.get(c.provider), accountId));
      if (clash) {
        throw new Error(`Essa conta Google é a do AdMob da ${clash.name}. Reconecte a ${company.name} escolhendo a conta Google da ${company.name}.`);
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
