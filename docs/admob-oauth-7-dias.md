# Tarefa: conexão Google AdMob/Analytics cai a cada 7 dias

## Contexto

O painel `https://app.diced.com.br` (repo `appDiced`, Next.js em `apps/web`, deploy na Vercel) se conecta ao Google por OAuth 2.0 para ler a receita do AdMob (escopos `admob.report` e `admob.readonly`) e a origem das instalações no Google Analytics (escopo `analytics.readonly`, usado na página Gestores). Os dois usam o mesmo consentimento e o mesmo refresh token. Os tokens ficam na tabela `api_connections` do Supabase (`provider = 'admob'`).

**Sintoma:** a cada ~7 dias a conexão passa para `status = "error"` e o usuário precisa clicar de novo em "Conectar" na página `/settings` (card "Google AdMob + Analytics").

## Diagnóstico

O código está correto e **não deve ser alterado**:

- `apps/web/lib/google/admob.ts` → `getAdMobAuthUrl()` já pede `access_type=offline` e `prompt=consent`, então recebe o refresh token.
- `getAdMobAccessToken()` renova o access token 5 min antes de expirar, usando o refresh token salvo.
- `apps/web/app/api/auth/admob/callback/route.ts` salva o `refresh_token` no upsert.

Causa provável: o OAuth client usado (env `ADMOB_CLIENT_ID`) pertence a um projeto do Google Cloud cuja tela de consentimento está em **Publishing status = "Testing"**. Nesse modo o Google **invalida o refresh token após 7 dias**. A partir daí o refresh falha com:

```
Token refresh failed: { "error": "invalid_grant", "error_description": "Token has been expired or revoked." }
```

Essa mensagem fica gravada em `api_connections.error_message` e aparece no card do AdMob em `/settings`.

## O que fazer

### 1. Confirmar o diagnóstico

O que decide é o **Publishing status** do app OAuth (passos 2 e 3), não a mensagem de erro: logo depois de uma reconexão a conexão aparece "Conectado" e não há erro para ler, e o Google às vezes devolve só `invalid_grant` / `Bad Request`.

- Se o status estiver **Testing**, siga com os passos abaixo.
- Se já estiver **In production**, **pare e reporte**: a causa é outra (por exemplo, senha da conta Google trocada ou acesso revogado). Junte o texto de erro do card "Google AdMob + Analytics" em `/settings`, se houver.

### 2. Achar o projeto certo no Google Cloud

- Pegue o valor de `ADMOB_CLIENT_ID` nas env vars do projeto na Vercel (produção). **Não copie nem registre o `ADMOB_CLIENT_SECRET`.**
- No Google Cloud Console, encontre o projeto que tem esse OAuth client em **Google Auth Platform → Clients** (ou APIs & Services → Credentials).

### 3. Publicar o app OAuth

- No mesmo projeto: **Google Auth Platform → Audience (Público)**.
- Confirme que o tipo de usuário é **External** e o status é **Testing**.
- Clique em **Publish app** e confirme, para o status virar **In production**.
- Não é preciso enviar o app para verificação do Google. Sem verificação ele continua funcionando: na hora de conectar aparece o aviso "Google hasn't verified this app" (Avançado → continuar), com limite de 100 usuários. Para um painel interno isso basta.
- Não altere escopos, redirect URIs nem o client ID/secret.

### 4. Reconectar uma vez

O refresh token atual foi emitido no modo Testing e continua valendo só 7 dias. Por isso é preciso:

- Entrar em `https://app.diced.com.br/settings` logado.
- No card "Google AdMob + Analytics", clicar em conectar e autorizar com a conta Google dona do AdMob. Se aparecer o aviso de app não verificado, aceitar.
- O badge deve voltar para "conectado".

## Como verificar

- **Na hora:** em `/settings`, o badge do AdMob mostra conectado e "Sincronizar" funciona sem erro.
- **Definitivo:** daqui a 8 dias ou mais a conexão continua `connected`, sem novo login, e `last_sync` segue atualizando de hora em hora (o cron do Cloudflare Worker chama `/api/cron/sync?mode=hourly`).

## Não fazer

- Não mudar código do repo; o problema é só de configuração no Google Cloud.
- Não criar um OAuth client novo nem trocar as env vars na Vercel.
- Não expor `ADMOB_CLIENT_SECRET`, tokens nem o conteúdo de `api_connections` em logs, commits ou respostas.
- Não pedir verificação oficial do app ao Google sem combinar antes (pede site, política de privacidade e vídeo, e é desnecessário aqui).
