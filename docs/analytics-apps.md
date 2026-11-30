# Analytics dos apps Android da Diced

Conferência de 30/11/2026 na conta indicada por Marcelo. Os vínculos foram consultados em AdMob → Configurações → Serviços vinculados. As versões abaixo são declarações do código consultado no GitHub. A correspondência com a release instalada pela Play ainda precisa ser verificada. Nos 14 apps vinculados, marcelodiced@gmail.com conseguiu abrir os detalhes da stream no GA4, e cada pacote Android coincidiu com o solicitado. Campos vazios indicam verificações pendentes.

| App | Package | Firebase project ID | GA4 property ID | Stream ID | AdMob ligado ao Firebase | SDK no código (versão do app) | Install Referrer no Gradle | Acesso da conta do appDiced | Status | Pendências / observações |
|---|---|---|---|---|---|---|---|---|---|---|
| LoveMessage | `com.lovemessage.app` | lovemessage-78e72 | 552457676 | 15579733366 | Sim | RN Firebase Analytics ^26.3.0 (4.0.3, vc40) |  | Leitura observada na conta informada | bloqueado | Verificar build publicado e origem da instalação de teste. |
| Recado de Voz | `com.diced.voicenote` | voicenote-diced | 553100114 | 15736519024 | Sim | RN Firebase Analytics 26.4.0 (1.3.0, vc7) |  | Leitura observada na conta informada | bloqueado | Validar Install Referrer na variante de release e fazer instalação pela Play. |
| WatchIO | `com.watchio.app` | watchio-diced | 555470390 | 15828227339 | Sim | RN Firebase Analytics ^26.4.0 (2.2.0, vc110) |  | Leitura observada na conta informada | bloqueado | Conferir configuração dinâmica do Expo e build publicado. |
| Letrus | `com.letrus.app` | letrus-diced | 555473434 | 15828224016 | Sim | RN Firebase Analytics ~26.3.0 (2.1.0, vc110) |  | Leitura observada na conta informada | bloqueado | Conferir configuração dinâmica do Expo e build publicado. |
| Pesagem de Gado | `com.diced.cattleweight` | pesagem-de-gado-daf69 | 552911238 | 15740370678 | Sim | Sem @react-native-firebase/analytics no package.json (1.0.1) |  | Leitura observada na conta informada | bloqueado | AdMob vinculado. Identificar a revisão usada no build publicado. |
| Foto Retrô | `com.diced.fotoretro` | foto-retro | 553538758 | 15750678908 | Sim | RN Firebase Analytics ^26.4.0 (1.0.1, vc2) |  | Leitura observada na conta informada | bloqueado | Vínculo criado. Conferir configuração dinâmica do Expo e release publicada. |
| WaveRadio | `com.dicedinc.waveradio` | waveradio-92f8c | 553172980 | 15740103925 | Sim | Sem @react-native-firebase/analytics no package.json (0.11) |  | Leitura observada na conta informada | bloqueado | Vínculo desde 08/09/2026. Stream recebeu tráfego nas últimas 48 h. Investigar a receita e identificar o código da release publicada. |
| Sismos | `com.diced.quakealert` | quakealert-05fcde | 550819929 | 15467132046 | Sim | Sem @react-native-firebase/analytics no package.json (1.0.0) |  | Leitura observada na conta informada | bloqueado | Vínculo criado. A dependência de Analytics não consta do package.json conferido. |
| Louvai — Hinário Cristão | `com.louvai.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (2.0.1) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| TarotLume | `com.tarotlume.app` | tarotlume-4c48b | 566268582 | 16443957580 | Sim | Sem @react-native-firebase/analytics no package.json (1.0.0) |  | Leitura observada na conta informada | bloqueado | Projeto e app Android criados. Configuração baixada. Integrar ao build e validar atribuição. |
| Régua: Kit de Medição | `com.ruler.diced.app` | regua---kit-de-medicao | 566254028 | 16443884182 | Sim | Sem @react-native-firebase/analytics no package.json (2.0.0) |  | Leitura observada na conta informada | bloqueado | Projeto e app Android criados. Configuração baixada. Integrar ao build e validar atribuição. |
| PowerPulse | `com.powerpulse.app` | powerpulse-e05ec | 566265225 | 16443671564 | Sim | Sem @react-native-firebase/analytics no package.json (2.1.0) |  | Leitura observada na conta informada | bloqueado | Projeto e app Android criados. Configuração baixada. Integrar ao build e validar atribuição. |
| CrochetMaster | `com.diced.crochet` | crochetmaster-e1bb4 | 566268423 | 16443900202 | Sim | Sem @react-native-firebase/analytics no package.json (1.0.0) |  | Leitura observada na conta informada | bloqueado | Projeto e app Android criados. Configuração baixada. Integrar ao build e validar atribuição. |
| Plantário | `com.diced.plantid` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Hey Guia | `com.heyguia.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (2.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Câmera Fantasma | `com.diced.ghostcam` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.1) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Amplo | `com.diced.amplo` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Retrato da Alma Gêmea | `com.diced.soulmate` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Kroma: Teclado Colorido | `com.diced.colorkeyboard` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.1) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Radar WiFi | `com.waveboost.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.1.1) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| PastLives | `com.pastlives.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (3.0.1) |  |  | bloqueado | O projeto Moodlr PastLives de outro login usa com.pastlives.moodlr. O app da Diced exige com.pastlives.app; localizar o projeto correto ou aguardar cota. |
| PersonaIQ | `com.personaiq.app` |  |  |  | Não |  |  |  | bloqueado | Confirmar repositório pelo applicationId. |
| FishCast | `com.fishcast.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.1.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Drivio | `com.easytransit.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (0.2) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| GlycoApp | `com.glycoapp.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Cofre | `com.diced.vault` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Onde Assistir | `com.diced.sportsguide` | sportsguide-diced | 566217032 | 16443787929 | Sim | Sem @react-native-firebase/analytics no package.json (1.0.3) |  | Leitura observada na conta informada | bloqueado | Analytics ativado no projeto existente e AdMob vinculado. Incluir Analytics no build. |
| Maybe Cut | `com.maybecut.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| WorldCup Hub | `com.diced.cuphub` | worldcuphub | 527323906 | 16443966620 | Sim | Sem @react-native-firebase/analytics no package.json (1.0.0) |  | Leitura observada na conta informada | bloqueado | App Android registrado no projeto existente e vinculado ao AdMob. Conferir versão publicada. |
| Novelize | `com.dramaverse.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.0.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| Mobbly | `com.mobbly.app` |  |  |  | Não | Sem @react-native-firebase/analytics no package.json (1.1.0) |  |  | bloqueado | Localizar projeto existente ou aguardar cota para criar. Validar build e atribuição. |
| LyricFlow | `com.dicedapps.lyricflow` |  |  |  |  |  |  |  | sem AdMob | Ausente nos 33 cadastros da conta AdMob consultada. Cópia local do app não verificada. |
| Accordion | `com.accordion.diced.com` |  |  |  | Não |  |  |  | bloqueado | Consta no AdMob. O app.json consultado não declara android.package. Confirmar a associação ao código antes de editar. |

## Pendências com Marcelo

- A conta atingiu o limite de projetos Firebase. Solicitar aumento da cota para os apps que ainda precisarem de projeto. Informar se há projetos desses apps em outras contas para aproveitar os cadastros existentes.
- Disponibilizar um ambiente de compilação com acesso aos repositórios privados, ao SDK Android e à assinatura de produção de cada app. A consulta pelo GitHub no navegador permitiu verificar código, mas o Git do ambiente de compilação solicitou autenticação.
- Confirmar setor, porte e objetivo de negócios para salvar o fuso America/Sao_Paulo onde o GA4 exige esses campos.
- Depois da compilação, instalar pela faixa de teste interno com o referrer de QA e validar first_open e firstUserSource antes de decidir sobre publicação.

## Teste de atribuição

Nenhum AAB assinado ou instalação de QA foi validado nesta conferência. Nenhum app teve a origem `teste` confirmada no GA4. Essa origem também não apareceu na lista agregada consultada em Gestores.
