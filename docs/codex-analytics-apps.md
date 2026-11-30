# Tarefa: ligar o Google Analytics (Firebase) em todos os apps da Diced

## Por que

O painel `https://app.diced.com.br/gestores` mostra quanto da receita do AdMob veio de cada gestor (Matheus, Thiago) e quanto veio por fora. A origem vem do Google Analytics: o gestor divulga o link da Play com `referrer=utm_source%3D<gestor>...`, o Firebase grava isso como `firstUserSource` e o painel lê essa informação pela API do GA4.

Um app só entra na conta se cumprir **4 condições**:

1. Tem **Firebase Analytics** no código, numa versão publicada na Play, e lê o **Install Referrer** da Play.
2. Tem uma **stream Android no GA4** com o package name **idêntico** ao da Play.
3. O app no **AdMob está ligado ao Firebase**. Sem isso o GA4 não recebe a receita de anúncio, e o painel mostra o aviso "AdMob não ligado ao Firebase".
4. A **conta Google conectada no appDiced** (a dona do AdMob, a que aparece no card "Google AdMob + Analytics" em `/settings`) tem acesso de **leitura à propriedade do GA4**.

Hoje, 30/11/2026, a conta conectada só enxerga GA4 de 8 apps da Diced. Os outros aparecem como "sem Analytics" e a receita deles fica em "sem atribuição".

## Situação atual por app

### A. Já têm GA4 visível: só conferir as condições 1 e 3

| App | Package | Repo (GitHub `Diced-Inc`) | O que conferir |
|---|---|---|---|
| LoveMessage | `com.lovemessage.app` | LoveMessage | ok (origem `meta` chegando); conferir o link com o AdMob |
| Recado de Voz | `com.diced.voicenote` | VoiceNote | **conferir o Install Referrer**: quase tudo chega como `(direct)` |
| WatchIO | `com.watchio.app` | WatchIO | ok; conferir o link com o AdMob |
| Letrus | `com.letrus.app` | Letrus | ok; conferir o link com o AdMob |
| Pesagem de Gado | `com.diced.cattleweight` | CattleWeight | ok; conferir o link com o AdMob |
| Foto Retrô | `com.diced.fotoretro` | FotoRetro | ok; conferir o link com o AdMob |
| WaveRadio | `com.dicedinc.waveradio` | WaveRadio | **GA4 sem receita de anúncio**: provavelmente o AdMob não está ligado ao Firebase |
| Sismos | `com.diced.quakealert` | QuakeAlert | **GA4 sem nenhuma linha**: conferir se o SDK está na versão publicada e se o AdMob está ligado |

### B. Sem GA4 visível: fazer tudo

Antes de criar qualquer coisa, **procure um Firebase que já exista** (passo 1). Pode haver projeto em outra conta Google, e aí basta dar acesso.

| App | Package | Repo (GitHub `Diced-Inc`) |
|---|---|---|
| Louvai — Hinário Cristão | `com.louvai.app` | Louvai |
| TarotLume | `com.tarotlume.app` | TarotLume |
| Régua: Kit de Medição | `com.ruler.diced.app` | Ruler |
| PowerPulse | `com.powerpulse.app` | PowerPulse |
| CrochetMaster | `com.diced.crochet` | CrochetMaster |
| Plantário | `com.diced.plantid` | PlantID |
| Hey Guia | `com.heyguia.app` | confirmar (provavelmente `Alexa`) |
| Câmera Fantasma | `com.diced.ghostcam` | GhostCamera |
| Amplo | `com.diced.amplo` | Amplo |
| Retrato da Alma Gêmea | `com.diced.soulmate` | Soulmate |
| Kroma: Teclado Colorido | `com.diced.colorkeyboard` | Teclado-Colorido |
| Radar WiFi | `com.waveboost.app` | WaveBoost |
| PastLives | `com.pastlives.app` | PastLives |
| PersonaIQ | `com.personaiq.app` | confirmar |
| FishCast | `com.fishcast.app` | FishCast |
| Drivio | `com.easytransit.app` | EasyTransit |
| GlycoApp | `com.glycoapp.app` | GlycoApp |
| Cofre | `com.diced.vault` | Vault |
| Onde Assistir | `com.diced.sportsguide` | SportsGuide |
| Maybe Cut | `com.maybecut.app` | maybeCut |
| WorldCup Hub | `com.diced.cuphub` | wordlcuphub |
| Novelize | `com.dramaverse.app` | DramaVerse |
| Mobbly | `com.mobbly.app` | Mobbly |
| LyricFlow | `com.dicedapps.lyricflow` | sem repo no GitHub; cópia em `C:\Users\marce\backup-E-APPS-2026-11-10\LyricFlow` |
| Accordion | `com.accordion.diced.com` | Accordion |

LyricFlow e Accordion não aparecem no painel do appDiced. Confira se eles têm AdMob; se não tiverem, anote isso no relatório e não faça nada neles.

Para confirmar qual repo é de qual app, procure o `applicationId` / `android.package` (em `app.json`, `app.config.*` ou `android/app/build.gradle`). Ele tem que ser **igual** ao package da tabela.

## O que fazer, app por app

### 1. Procurar um Firebase que já exista

- No repo do app, procure `google-services.json`. Se existir, o `project_id` dentro dele mostra qual é o projeto Firebase.
- No Firebase Console e no GA4, com a conta dona do AdMob, procure um projeto ou propriedade com esse package.
- Se achar o projeto em **outra conta Google**: não crie outro. Vá ao passo 4 e dê acesso à conta conectada.

### 2. Firebase + GA4 (só se não existir)

- Crie um projeto Firebase por app, com o nome do app, e **ative o Google Analytics** nele.
- O fuso da propriedade deve ser `America/Sao_Paulo`. A moeda pode ser USD ou BRL (o painel só usa proporção).
- Adicione um **app Android** com o package **exatamente** igual ao da Play, e baixe o `google-services.json`.
- Confira em GA4 → Admin → Data streams que a stream Android ficou com o package certo.

### 3. Ligar o AdMob ao Firebase

- No AdMob: **Apps → (app) → App settings → Firebase linking → Link**, e escolha o projeto do passo 1 ou 2.
- Os apps da seção A também precisam estar ligados. Confira todos.

### 4. Dar acesso à conta conectada no appDiced

- No GA4: **Admin → Property access management** → adicionar a conta Google dona do AdMob (a conectada no appDiced) como **Viewer**, se ela ainda não tiver acesso.
- Se não souber qual é essa conta, **pergunte ao Marcelo**. Não adivinhe.

### 5. Código do app

A maioria dos apps é React Native/Expo. Antes de mexer, veja o padrão já usado no **WatchIO** e no **Letrus**, que funcionam, e siga o mesmo.

- Coloque o `google-services.json` onde o projeto espera. No Expo é a raiz, referenciado por `android.googleServicesFile` no `app.json`.
- Use `@react-native-firebase/app` + `@react-native-firebase/analytics`, com o **config plugin** `@react-native-firebase/app` em `plugins` no `app.json`.
- Confirme que `com.android.installreferrer:installreferrer` entra na árvore final de dependências do Gradle (`./gradlew :app:dependencies`). Se não entrar, adicione. Sem isso, o `utm_source` do link não chega e tudo vira `(direct)`.
- Não precisa mandar evento customizado: o `first_open` e a origem são automáticos, e a receita vem pelo link do AdMob.
- Suba a versão (`versionCode`/`versionName`) e gere o **AAB de release** com a assinatura de produção do app.

**Armadilhas conhecidas (já aconteceram nestes apps):**
- **Sem o config plugin no `app.json`, o Analytics vira no-op silencioso**, mesmo com o `google-services.json` no lugar. Nada quebra, mas também nada chega.
- O RN Firebase v26 **exige a New Architecture** (`newArchEnabled: true`).
- No Expo SDK 54, a lib do Google Mobile Ads precisa ficar na **16.2.2**. A 16.5.0 quebra o `compileReleaseKotlin`.
- **Não troque o keystore nem o `applicationId`.** O keystore de cada app mora no repo, ou em `C:\Users\marce\backup-E-APPS-2026-11-10\<App>` (lá há 61 keystores).
- Nunca registre o conteúdo do `google-services.json`, chaves ou senhas no relatório nem em logs.

### 6. Testar

- Instale o AAB num aparelho por um link com referrer de teste:
  `https://play.google.com/store/apps/details?id=PACOTE&referrer=utm_source%3Dteste%26utm_medium%3Dqa`
  (pela Play, via teste interno). Abra o app e confira no GA4 → Realtime / DebugView que chegou `first_open`.
- Em 24 a 48h, `teste` deve aparecer em "Origens dentro de por fora" na página `/gestores` do appDiced.

## Não fazer

- **Não publicar na Play em produção** sem o Marcelo pedir. Deixe o AAB pronto (pode subir em teste interno) e anote no relatório.
- Não apagar nem recriar um projeto Firebase/GA4 que já tenha dados.
- Não mudar package name, keystore ou ID do AdMob.
- Não mexer no código do appDiced.

## Entrega: o relatório

Crie **`docs/analytics-apps.md`** no repo `appDiced` com **uma linha por app** (todos os das tabelas A e B):

| App | Package | Firebase project ID | GA4 property ID | Stream ID | AdMob ligado ao Firebase | SDK no código (versão do app) | Install Referrer no Gradle | Acesso da conta do appDiced | Status | Pendências / observações |
|---|---|---|---|---|---|---|---|---|---|---|

- **Status:** `pronto` (tudo feito e publicado), `aguardando publicação` (AAB pronto, falta subir na Play), `bloqueado` (diga por quê) ou `sem AdMob`.
- Coluna vazia = não verificado. Não escreva "sim" sem ter conferido.
- No fim, liste: (1) o que precisa do Marcelo (publicar, acessos, contas); (2) apps em que o `teste` já apareceu no GA4.

Faça commit e push desse arquivo direto na `main` do appDiced (o deploy é automático, mas o arquivo é só documentação).
