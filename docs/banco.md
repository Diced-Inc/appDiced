# Banco

Despesas manuais BRL/USD, categorias e cancelamento reversível ficam em `bank_expenses`. A cotação USD/BRL é consultada automaticamente na API pública Frankfurter (https://frankfurter.dev/v1/), com cache de uma hora, limite de oito segundos e validação da resposta. O mês atual usa a última cotação disponível até hoje; meses anteriores usam a cotação disponível até o último dia do mês, nunca a atual. Fonte e data efetiva aparecem no painel. Ajustes manuais opcionais ficam em `bank_month_rates` e têm prioridade; consultas automáticas não sobrescrevem esses valores. Falhas mantêm os gastos visíveis e oferecem nova tentativa ou ajuste manual. O painel de campanhas foi removido em 30/11/2026 e nada mais sincroniza a Meta. O Banco continua lendo o gasto Meta já salvo em `marketing_daily_metrics` (meses até nov/2026), para os saldos antigos não mudarem; a seção "Mídia" só aparece em mês com gasto. A agregação evita repetir campanha/conta/dia/moeda e mantém a linha com sincronização mais recente. Não lance esses gastos de novo como despesas manuais.

O saldo mensal usa receita AdMob gerada, não recebimentos. Cotação ausente/moeda sem conversão mantém saldo indisponível. Não altera o bruto a receber do AdMob nem marca pagamentos. Meses antigos não são recalculados com cotação atual automaticamente.

Migração: `20260908035312_bank_expenses.sql` (já aplicada no DicedDb).
