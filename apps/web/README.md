# Diced Dashboard

Dashboard interno da Diced (`app.diced.com.br`): receita AdMob, status dos apps na Play Store, pipeline de lançamento e extrato de pagamentos.

Também mostra quanto da receita veio de cada gestor (página **Gestores**).

O painel de campanhas da Meta foi removido em 30/11/2026. Ver `docs/banco.md` para o que sobrou dele no Banco.

## Gestores (receita por origem)

Os gestores divulgam os apps com link da Play com `referrer=utm_source%3D<gestor>...`. O Firebase/GA4 grava isso como `firstUserSource` do usuário. A página `/gestores`:

- lê no GA4, por mês × stream × `firstUserSource`, a receita de anúncio (`totalAdRevenue`) e os novos usuários; o total por mês × stream vem de um relatório separado, sem a dimensão de origem;
- usa o GA4 **só como proporção**: em cada mês e app, `receita AdMob × (GA4 do gestor ÷ GA4 total)`. A moeda da propriedade e a subcontagem do GA4 não entram no valor;
- separa 4 baldes que somam exatamente o total do AdMob: cada gestor, **por fora** (outras origens medidas) e **sem atribuição** (app sem stream visível pela conta Google conectada, mês sem dado no GA4 ou falha de leitura).

Gestores = lista fixa `MANAGERS` em `lib/managers.ts` (`utm_source` em minúsculas). A seção "Origens dentro de por fora" mostra as tags que chegaram e não são de gestor; uma tag escrita errado aparece ali. Com pouco volume o GA4 omite linhas (`subjectToThresholding`); essa parte cai em "por fora".

Só aparecem apps cuja stream Android está numa propriedade GA4 visível pela conta do OAuth do AdMob (`analytics.readonly`). App sem Firebase fica inteiro em "sem atribuição".

## Stack

Next.js (App Router) · Clerk · Supabase · Recharts · Tailwind · Vercel

## Arquitetura de dados

- **`daily_revenue` é o livro-razão**: uma linha por app por dia, acumulativa, alimentada por upsert — nunca deletada. Todo número de receita da UI é agregação derivada dela (`lib/data.ts`).
- `country_revenue` e `ad_unit_revenue` seguem o mesmo modelo (série diária por usuário).
- `monthly_earnings` materializa o extrato mensal (aberto → fechado → pago) a partir do razão; a página Banco modela o ciclo real do AdMob (mês N pago ~dia 21 de N+1, threshold $100).
- Os campos `apps.revenue/impressions/ecpm` são legados — o código não lê nem escreve neles.
- `marketing_integrations` / `marketing_daily_metrics` são legado das campanhas: nada escreve mais nelas; o Banco só lê o gasto Meta histórico.

## Coleta

| Gatilho | Frequência | O que faz |
|---|---|---|
| cron-job.org → `GET /api/cron/sync` (`mode=hourly`) | de hora em hora | snapshot + AdMob 7d |
| Vercel cron → `GET /api/cron/sync?mode=daily` | 1x/dia 04h BRT | AdMob 90d + Play Store + fechamento mensal + notificações |
| Load do dashboard | 1x por sessão | sync leve 7d (fallback) |

Ambos exigem header `Authorization: Bearer $CRON_SECRET`.

**Backfill** (reconstruir histórico): `POST /api/sync/admob` com `{"backfillFrom": "YYYY-MM-DD"}` (autenticado via Clerk — rodar logado no dashboard).

## Sync engine

Toda a lógica vive em `lib/sync/` (as rotas são cascas finas):

- `parse.ts` — parsers puros do relatório AdMob
- `persist.ts` — upsert em lote + fetch paginado
- `admob.ts` — `syncAdMob(userId, { lookbackDays | backfillFrom })`
- `play.ts` — scrape da Play (rating, downloads, removido/restaurado)
- `monthly.ts` — fechamento mensal
- `snapshot.ts` — snapshot horário ("Ontem nesse horário")
- `../notifications/rules.ts` — regras de push (queda anômala, app removido, threshold, sync parado) com dedup em `notifications_sent`

## Desenvolvimento

```bash
pnpm dev          # dev server
pnpm test         # vitest (lógica pura)
pnpm check-types  # tsc
pnpm build        # build de produção
```

Banco: Supabase `srkkfuhkavketkrmadda` (desde 16/12/2026). Schema = `supabase/migrations/20261217000000_baseline.sql`; migrations novas ficam em `supabase/migrations/` depois dela. `supabase/historico/` é só histórico do banco antigo.

Env: ver `.env.example`. `CRON_SECRET` protege os endpoints de cron.
