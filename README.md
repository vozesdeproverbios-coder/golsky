# golsky
GOLSKY - Plataforma mundial de futebol com placares ao vivo, resultados, estatisticas e acompanhamento de partidas em tempo real.

## Desenvolvimento com dados simulados

O ambiente Cloud inicia em modo simulado por padrão pelo script salvo na configuração. Com Wrangler 4.170.0 e Node.js 24, também é possível iniciar diretamente a partir da raiz do repositório:

```sh
wrangler dev --local --config wrangler.local.jsonc --ip 127.0.0.1 --port 8787
```

O modo simulado fornece partidas ao vivo, programadas e encerradas, lances, escudos genéricos e cartões da TV. O controle **Testar GOL FLASH** está disponível na página. Os cartões simulados exibem uma mensagem ao serem abertos. A página usa dados locais e o painel ScoreBat fica desativado nesse modo. A configuração local usa a entrada `worker-local.js` em loopback. O pacote padrão, construído com `wrangler.jsonc`, usa `worker.js` e exclui o módulo de dados simulados.

## GOLSKY TV 14.0

O catálogo consulta os uploads dos canais selecionados e valida a origem e as permissões de reprodução de cada vídeo. Mirassol e as fontes de cobertura nacional, incluindo a TNT Sports Brasil, fazem parte de toda atualização. UEFA, Goiás e os demais canais são consultados em rodízio. O catálogo compartilhado é atualizado sob demanda, com intervalo normal de uma hora, resolução de identificadores em cache por 14 dias e verificação em lotes de até 50 vídeos. Os clipes classificados como Champions League podem ter até 14 dias desde a publicação. Os demais ficam por até sete dias. O volume máximo estimado por atualização é de 44 unidades pelas rotas atuais da API do YouTube. O limite interno da TV é de 8.000 unidades por dia no horário do Pacífico.

`GET /api/videos/diagnostico` mostra a referência oficial quando disponível, o estado de cada canal, o ID resolvido pelo YouTube, candidatos, vídeos elegíveis e a estimativa de cota. A rota consulta o estado já registrado. A primeira visita ao catálogo inicia o rodízio. O site oficial do Mirassol aponta para `@CanalMirassolFC`. Identificadores sem referência oficial registrada no catálogo aparecem como candidatos e podem ser revisados após resolução pela API.

### Testes

Com o Worker local em execução, na raiz do repositório:

```sh
GOLSKY_TEST_URL=http://127.0.0.1:8787 node --test tests/*.test.mjs
node --check worker.js
node --check worker-local.js
node --check tv.js
node --check mock-data.js
wrangler deploy --dry-run --outdir /tmp/golsky-build
```

### Limites gratuitos e validação para lançamento

| Provedor | Limite publicado | Proteção do GOLSKY |
| --- | --- | --- |
| YouTube Data API | 10.000 unidades/dia para as rotas de listagem utilizadas, conforme a cota padrão | Até 44 consultas por atualização, com reserva persistente antes do acesso à API, teto interno de 8.000 unidades/dia e espera em caso de limite |
| API-Football | 100 consultas/dia no plano gratuito | Até 90 consultas globais/dia, incluindo até 20 secundárias, e intervalo mínimo de 15 segundos entre consultas ao provedor |
| Cloudflare Workers Free | 100.000 requisições/dia por conta, 10 ms de CPU por requisição e 50 subrequisições externas por invocação | Página estática servida diretamente, cache curto para placares de hoje e catálogo, e consultas do navegador em abas visíveis |
| Cloudflare Durable Objects Free | 100.000 requisições/dia, 13.000 GB-s/dia, 5 milhões de linhas lidas/dia, 100.000 gravadas/dia e 5 GB de armazenamento SQLite por conta | Atualizações simultâneas compartilham a consulta em curso. As permissões dos vídeos são processadas durante a atualização do catálogo |

Fontes: [YouTube Data API](https://developers.google.com/youtube/v3/determine_quota_cost), [API-Football](https://www.api-football.com/pricing), [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/limits/) e [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).

Antes do lançamento, confira a cota realmente atribuída a cada conta, a cobertura da temporada no plano gratuito e as referências oficiais dos candidatos. Valide a reprodução no Brasil em dispositivos reais e as condições de uso comercial dos provedores e dos embeds. Meça o consumo de CPU, requisições e armazenamento no Cloudflare com carga representativa. A política dá prioridade à Série A e publica o próximo horário de consulta para o cliente. Veja [a auditoria e o modelo de capacidade](LANCAMENTO.md).

### Homologação local com APIs reais

No ambiente Cloud já configurado, use a saída HTTPS autorizada do processo Node para as chamadas dos Durable Objects:

```sh
NODE_PATH=/workspace/.golsky-tools/node_modules node --use-env-proxy tools/homologacao.cjs
```

O processo escuta apenas em `127.0.0.1:8791`. Em `/api/status`, confirme `simulado: false` e a presença do controlador. Abra `/api/videos` uma vez e confira o saldo estimado em `/api/videos/diagnostico`. Para futebol, use `/api/jogos` uma vez e leia `/api/controle` antes de repetir. O conector só aceita as rotas HTTPS de leitura usadas pelo aplicativo e aplica as credenciais no cliente local. Em caso de bloqueio do fornecedor, respeite o horário de nova consulta.

Na URL autenticada da prévia, a rota `/api/status` deve responder JSON com `controleCentral: true`. `youtubeConfigurado: true` indica que a credencial está presente. A confirmação da conexão com o YouTube vem de `/api/videos` e de seu diagnóstico. Durante a primeira atualização, `/api/videos` pode responder 202 com o intervalo de nova consulta. Quando já há vídeos com permissões em cache dentro da validade, eles continuam visíveis durante a atualização. Para futebol, um 503 com `golsky.provedor.http: 403` indica a recusa registrada pelo controlador. `golsky.proximaConsultaEm` informa o fim da pausa.

O ponto de entrada da homologação fica fora do pacote Wrangler de produção. As credenciais continuam vinculadas às origens já configuradas no gerenciador de segredos.

Quando o acesso à API-Football estiver liberado, entre antes de uma partida da Série A e acompanhe o placar, o minuto e os lances no modal durante o jogo. Ative o som do GOL FLASH com um clique ou toque. Compare os horários do gol, da atualização do provedor e do alerta. Consulte `/api/controle` para conferir a última resposta e o saldo interno. Use os controles **Ontem**, **Hoje**, **Amanhã** e o calendário dos jogos para validar, com poucas datas, o resultado publicado e o horário local previsto. Lances avulsos e datas diferentes de Hoje compartilham o orçamento secundário. O calendário da TV filtra a publicação dos vídeos de forma independente.

Para testar em um celular ou em outro navegador, adicione a porta **8791** em **Edit Environment → HTTP Previews** e aplique a configuração à conversa. Com a prévia autenticada ativa, inicie a homologação assim:

```sh
GOLSKY_PREVIEW_AUTHENTICADO=1 NODE_PATH=/workspace/.golsky-tools/node_modules \
  node --use-env-proxy tools/homologacao.cjs
```

Use o endereço HTTPS autenticado exibido pelo Codex. A URL de loopback funciona dentro da máquina Cloud. A prévia depende da sessão e das credenciais do ambiente.

Para um ambiente separado no Cloudflare, veja [Homologação privada](HOMOLOGACAO-CLOUDFLARE.md).
