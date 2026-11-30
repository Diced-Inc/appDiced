const ADMIN_API = "https://analyticsadmin.googleapis.com/v1beta";
const DATA_API = "https://analyticsdata.googleapis.com/v1beta";
/** Primeira data aceita pela Data API do GA4. */
export const GA4_MIN_DATE = "2015-08-14";

export interface GA4AndroidStream {
  propertyId: string;
  streamId: string;
  packageName: string;
}

export interface SourceReport {
  /** mês (YYYY-MM) → streamId → { total, origem → receita/novos usuários } */
  months: Map<string, Map<string, { total: number; bySource: Map<string, { revenue: number; users: number }> }>>;
  thresholded: boolean;
}

interface Report {
  rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[];
  rowCount?: number;
  metadata?: { subjectToThresholding?: boolean };
}

async function google<T>(url: string, token: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(45000),
  });
  const json = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok || json.error) throw new Error(json.error?.message || `Google Analytics respondeu ${res.status}`);
  return json;
}

/** Todas as streams Android que a conta Google conectada enxerga (propriedade que falhar é contada, não derruba o resto). */
export async function listGA4AndroidStreams(token: string): Promise<{ streams: GA4AndroidStream[]; failedProperties: number }> {
  const propertyIds: string[] = [];
  let pageToken: string | undefined;
  do {
    const url = `${ADMIN_API}/accountSummaries?pageSize=200${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ""}`;
    const body = await google<{ accountSummaries?: { propertySummaries?: { property?: string }[] }[]; nextPageToken?: string }>(url, token);
    for (const account of body.accountSummaries ?? [])
      for (const p of account.propertySummaries ?? []) {
        const id = p.property?.replace(/^properties\//, "");
        if (id) propertyIds.push(id);
      }
    pageToken = body.nextPageToken;
  } while (pageToken);

  const perProperty = await Promise.allSettled(
    propertyIds.map(async (propertyId) => {
      const body = await google<{ dataStreams?: { name?: string; androidAppStreamData?: { packageName?: string } }[] }>(
        `${ADMIN_API}/properties/${propertyId}/dataStreams?pageSize=200`, token
      );
      return (body.dataStreams ?? []).flatMap((s) =>
        s.name && s.androidAppStreamData?.packageName
          ? [{ propertyId, streamId: s.name.split("/").pop()!, packageName: s.androidAppStreamData.packageName }]
          : []
      );
    })
  );
  return {
    streams: perProperty.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
    failedProperties: perProperty.filter((r) => r.status === "rejected").length,
  };
}

const num = (v: string | undefined) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const month = (yyyymm: string | undefined) => (yyyymm && /^\d{6}$/.test(yyyymm) ? `${yyyymm.slice(0, 4)}-${yyyymm.slice(4)}` : null);

/**
 * Receita de anúncio por mês × stream × firstUserSource, mais o total por
 * mês × stream num relatório separado (sem a dimensão de origem o GA4 omite
 * menos linhas por privacidade, então o total é mais fiel).
 */
export async function fetchSourceReport(token: string, propertyId: string, range: { from: string; to: string }): Promise<SourceReport> {
  const dateRanges = [{ startDate: range.from, endDate: range.to }];
  const { reports = [] } = await google<{ reports?: Report[] }>(`${DATA_API}/properties/${propertyId}:batchRunReports`, token, {
    requests: [
      {
        dateRanges,
        dimensions: [{ name: "yearMonth" }, { name: "streamId" }, { name: "firstUserSource" }],
        metrics: [{ name: "totalAdRevenue" }, { name: "newUsers" }],
        limit: "250000",
      },
      { dateRanges, dimensions: [{ name: "yearMonth" }, { name: "streamId" }], metrics: [{ name: "totalAdRevenue" }], limit: "250000" },
    ],
  });
  const [bySource, totals] = reports;
  if (!bySource || !totals) throw new Error("Relatório do GA4 veio vazio.");
  for (const r of reports) if ((r.rowCount ?? 0) > (r.rows?.length ?? 0)) throw new Error("Relatório do GA4 incompleto.");

  const months: SourceReport["months"] = new Map();
  const cell = (m: string, streamId: string) => {
    if (!months.has(m)) months.set(m, new Map());
    const streams = months.get(m)!;
    if (!streams.has(streamId)) streams.set(streamId, { total: 0, bySource: new Map() });
    return streams.get(streamId)!;
  };

  for (const row of totals.rows ?? []) {
    const m = month(row.dimensionValues?.[0]?.value);
    const streamId = row.dimensionValues?.[1]?.value;
    if (m && streamId) cell(m, streamId).total += num(row.metricValues?.[0]?.value);
  }
  for (const row of bySource.rows ?? []) {
    const m = month(row.dimensionValues?.[0]?.value);
    const streamId = row.dimensionValues?.[1]?.value;
    if (!m || !streamId) continue;
    const source = (row.dimensionValues?.[2]?.value || "(not set)").trim().toLowerCase();
    const c = cell(m, streamId);
    const prev = c.bySource.get(source) ?? { revenue: 0, users: 0 };
    c.bySource.set(source, { revenue: prev.revenue + num(row.metricValues?.[0]?.value), users: prev.users + num(row.metricValues?.[1]?.value) });
  }

  return { months, thresholded: reports.some((r) => r.metadata?.subjectToThresholding) };
}
