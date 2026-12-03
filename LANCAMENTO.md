# GOLSKY TV 14.0 · Candidata comercial

## Série A e fontes

A [tabela do Brasileirão 2026](https://www.espn.com.br/futebol/classificacao/_/liga/bra.1) lista 20 clubes. Todos têm entrada no catálogo e filtro próprio. A TV reserva espaço para cada clube que tiver conteúdo elegível do campeonato. A maioria dos canais prioritários usa até 24 uploads por ciclo. A TNT Sports Brasil usa até 50, a UEFA até 40 e a maioria das fontes em rodízio até 16. A cobertura de cada partida depende de uploads públicos, identificados e incorporáveis.

A auditoria das 34 pendências encontrou cinco identificadores em formato consultável e 11 links oficiais de vaidade cuja equivalência com o identificador da API continua pendente. Nas 18 demais páginas consultadas, o identificador ficou sem comprovação. A lista completa inclui as fontes de cada resultado. A URL do canal confirma a referência publicada pela organização. A resolução numérica de todos os identificadores e os direitos de cada vídeo ainda precisam da validação real.

| Canal | Identificador anterior | Resultado |
| --- | --- | --- |
| ge | `@geglobo` | Identificador pendente de confirmação na [fonte consultada](https://ge.globo.com/) |
| CazéTV | `@CazeTV` | Identificador pendente de confirmação na [fonte consultada](https://www.livemode.com.br/) |
| SporTV | `@sportv` | Identificador pendente de confirmação na [fonte consultada](https://ge.globo.com/sportv/) |
| ESPN Brasil | `@ESPNBrasil` | [Link do YouTube](https://www.youtube.com/espnbrasil) na [página oficial](https://www.espn.com.br/); equivalência com `@ESPNBrasil` pendente |
| CBF | `@CBF` | Identificador pendente de confirmação na [fonte consultada](https://www.cbf.com.br/) |
| Corinthians | `@corinthians` | Identificador pendente de confirmação na [fonte consultada](https://www.corinthians.com.br/) |
| São Paulo | `@saopaulofc` | [Link do YouTube](https://www.youtube.com/spfctv) na [página oficial](https://www.saopaulofc.net/); equivalência com `@saopaulofc` pendente |
| Novorizontino | `@gremionovorizontino` | `user:gremionovorizontino1` consta na [página oficial](https://gremionovorizontino.com.br/) |
| Athletico-PR | `@athleticoparanaense` | Identificador pendente de confirmação na [fonte consultada](https://www.athletico.com.br/) |
| Coritiba | `@Coritiba` | Identificador pendente de confirmação na [fonte consultada](https://www.coritiba.com.br/) |
| Red Bull Bragantino | `@redbullbragantinotvoficial` | [Link do YouTube](https://www.youtube.com/redbullbragantinotvoficial) na [página oficial](https://www.redbullbragantino.com.br/); equivalência com `@redbullbragantinotvoficial` pendente |
| Cruzeiro | `@cruzeiro` | Identificador pendente de confirmação na [fonte consultada](https://www.cruzeiro.com.br/) |
| Flamengo | `@flamengo` | Identificador pendente de confirmação na [fonte consultada](https://www.flamengo.com.br/) |
| Fluminense | `@fluminensefc` | [Link do YouTube](https://www.youtube.com/fluminensefc) na [página oficial](https://www.fluminense.com.br/); equivalência com `@fluminensefc` pendente |
| Vasco | `@VascoTV` | Identificador pendente de confirmação na [fonte consultada](https://vasco.com.br/) |
| Grêmio | `@gremio` | Identificador pendente de confirmação na [fonte consultada](https://gremio.net/) |
| Internacional | `@SCInternacional` | Identificador pendente de confirmação na [fonte consultada](https://internacional.com.br/) |
| Ceará | `@CearaSC` | Identificador pendente de confirmação na [fonte consultada](https://www.cearasc.com/) |
| Sport Recife | `@sportrecife` | `@tvsportrecife` consta na [página oficial](https://sportrecife.com.br/) |
| CONMEBOL | `@CONMEBOL` | Identificador pendente de confirmação na [fonte consultada](https://www.conmebol.com/) |
| Barcelona | `@fcbarcelona` | `user:fcbarcelona` consta na [página oficial](https://www.fcbarcelona.com/) |
| Real Madrid | `@realmadrid` | [Link do YouTube](https://www.youtube.com/realmadrid) na [página oficial](https://www.realmadrid.com/); equivalência com `@realmadrid` pendente |
| Liverpool | `@LiverpoolFC` | [Link do YouTube](https://www.youtube.com/liverpoolfc) na [página oficial](https://www.liverpoolfc.com/); equivalência com `@LiverpoolFC` pendente |
| Manchester City | `@mancity` | `UCkzCjdRMrW2vXLx8mvPVLdQ` consta na [página oficial](https://www.mancity.com/) |
| Manchester United | `@ManchesterUnited` | [Link do YouTube](https://www.youtube.com/manutd) na [página oficial](https://www.manutd.com/); equivalência com `@ManchesterUnited` pendente |
| Arsenal | `@Arsenal` | Identificador pendente de confirmação na [fonte consultada](https://www.arsenal.com/) |
| Chelsea | `@ChelseaFC` | [Link do YouTube](https://www.youtube.com/chelseafc) na [página oficial](https://www.chelseafc.com/); equivalência com `@ChelseaFC` pendente |
| PSG | `@PSG` | [Link do YouTube](https://www.youtube.com/PSGofficiel) na [página oficial](https://www.psg.fr/); equivalência com `@PSG` pendente |
| Bayern | `@FCBayern` | [Link do YouTube](https://www.youtube.com/fcbayern) na [página oficial](https://fcbayern.com/); equivalência com `@FCBayern` pendente |
| Juventus | `@juventus` | Identificador pendente de confirmação na [fonte consultada](https://www.juventus.com/) |
| LaLiga | `@LaLiga` | `user:laliga` consta na [página oficial](https://www.laliga.com/) |
| Premier League | `@premierleague` | [Link do YouTube](https://www.youtube.com/premierleague) na [página oficial](https://www.premierleague.com/); equivalência com `@premierleague` pendente |
| Bundesliga | `@Bundesliga` | Identificador pendente de confirmação na [fonte consultada](https://www.bundesliga.com/) |
| Serie A | `@seriea` | Identificador pendente de confirmação na [fonte consultada](https://www.legaseriea.it/) |

## Cadência e GOL FLASH

- Com partida da Série A em andamento e margem de cota, o Worker agenda a próxima consulta em 120 a 300 segundos, conforme o orçamento restante. Em outros jogos ao vivo, usa 720 segundos e antecipa a consulta se a Série A estiver prestes a começar. Fora dos jogos, consulta na hora prevista para o início ou em até uma hora.
- Um Durable Object coordena a cota entre visitantes. O limite diário interno é de 70 consultas do placar de hoje e 20 secundárias. Quando a margem diminui, o Worker reserva chamadas para as horas seguintes em UTC. Um cache na borda de até 10 segundos e a previsão entregue ao navegador evitam que cada aba determine a cadência do provedor.
- A janela nominal de detecção durante a prioridade acompanha a cadência de 2 a 5 minutos, além do atraso do provedor, da borda e da rede. Atrasos aumentam quando a cota entra em reserva, o provedor falha ou a aba permanece oculta. O alerta também reconhece o primeiro gol depois que o navegador viu a partida como programada.

## Capacidade e custo

Cenário por usuário ativo diário com uma sessão de 30 minutos em período prioritário. Estimativa de 11 pedidos de placar, um de TV, um de lances e oito pedidos de escudos sem cache no navegador. São 21 invocações Worker por usuário e 2,2 requisições ao Durable Object em média, assumindo 90% de acertos na borda nos 12 pedidos de placar e TV e uma requisição de lances. O HTML estático é servido à parte. Picos, distribuição geográfica, favoritos e variações de cache mudam as estimativas.

| Usuários ativos/dia | Worker/dia | Durable Object/dia | Workers Free | Custo mensal ilustrativo de infraestrutura |
| ---: | ---: | ---: | --- | ---: |
| 100 | 2.100 | 220 | Dentro da cota | US$ 0 |
| 1.000 | 21.000 | 2.200 | Dentro da cota | US$ 0 |
| 10.000 | 210.000 | 22.000 | Acima da cota Worker | US$ 5,00 em cenário pago |
| 100.000 | 2.100.000 | 220.000 | Acima das cotas Worker e Durable Object | US$ 23,66 em cenário pago |

O teto teórico do cenário gratuito é de 4.761 usuários ativos por dia, ou aproximadamente 3.809 com margem de 20%. O cache compartilhado protege as APIs e o Durable Object, mas uma resposta de cache ainda invoca o Worker. Os dois cenários pagos são projeções, sem contratação. Usam 30 dias, 2 ms de CPU Worker por invocação, franquia Worker de 10 milhões de pedidos e 30 milhões de ms de CPU, franquia de 1 milhão de pedidos ao Durable Object, e duração e armazenamento do Durable Object dentro das franquias. A última linha soma US$ 5 de base, US$ 15,90 de pedidos Worker excedentes, US$ 1,92 de CPU e US$ 0,84 de pedidos Durable Object. Impostos, licenças, observabilidade e excedentes de duração ou armazenamento ficam fora da estimativa. As cotas de produção e a taxa de cache ainda precisam ser medidas.

[Limites Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Preços Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [Preços Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)

## Uso comercial

- **API-Football.** Os termos afirmam que o acesso à API não concede licença de publicação nem direitos comerciais das competições. Placar, dados e escudos precisam de avaliação de direitos, cobertura do plano e autorizações aplicáveis antes do lançamento. [Termos API-Football](https://www.api-football.com/terms)
- **YouTube.** Os termos admitem certos clientes comerciais sob condições. Não autorizam revender o acesso aos conteúdos, remover atribuição ou contornar restrições. É preciso revisar o modelo de anúncios e assinaturas, a política de privacidade obrigatória e a apresentação dos termos do YouTube antes de liberar o produto. O player público incorporável é um sinal de permissibilidade técnica. [Políticas para desenvolvedores](https://developers.google.com/youtube/terms/developer-policies) · [Termos da API](https://developers.google.com/youtube/terms/api-services-terms-of-service)
- **ScoreBat.** O material público consultado descreve o serviço de vídeo. A autorização contratual para o produto monetizado e a abrangência dos direitos territoriais do painel permanecem pendentes. Confirme por escrito ou retire o painel da versão a publicar. [ScoreBat Video API](https://www.scorebat.com/video-api/)

A confirmação comercial depende do responsável pelo produto e dos titulares. Também faltam testes reais de reprodução no Brasil, Safari/iOS e Chrome/Android em aparelhos, cobertura dos provedores para a temporada, medição de carga no Cloudflare e definição de uma promessa comercial de latência compatível com o plano.

## Decisões de estabilização

- A interface descarta respostas de placar anteriores ao último estado recebido e suspende alertas sobre dados marcados como desatualizados. As consultas de placar e TV têm prazo de 20 segundos.
- Os caches HTTP da TV respeitam o vencimento das permissões verificadas. O navegador impede a abertura de um vídeo vencido, encerra a reprodução ao vencer a validação e retira o catálogo se a consulta falhar. A TV anuncia a falha e tenta de novo ao fim de um minuto em aba ativa.
- Escudos válidos usam cache de borda de até um dia e prazo de cinco segundos no provedor. O cache reduz consultas ao provedor. Cada requisição de escudo que chega à aplicação ainda conta como invocação Worker.
- A decisão de lançamento depende da evidência de direitos, da validação dos provedores reais e da aprovação expressa de publicação.

## Homologação da rodada de 02/12/2026

A agenda pública da ESPN listou os dez jogos abaixo às 21h30 (horário de Brasília). A agenda foi usada para conferência e não alimenta os placares do produto. [Agenda pública consultada](https://site.api.espn.com/apis/site/v2/sports/soccer/bra.1/scoreboard?dates=20261202&limit=100)

| Mandante | Visitante |
| --- | --- |
| Athletico-PR | São Paulo |
| Bahia | Atlético-MG |
| Cruzeiro | Internacional |
| Flamengo | Chapecoense |
| Grêmio | Mirassol |
| Palmeiras | Coritiba |
| Red Bull Bragantino | Fluminense |
| Remo | Corinthians |
| Santos | Botafogo |
| Vasco | Vitória |

- **YouTube Data API.** A autenticação e os IDs dos 20 clubes foram validados no provedor. O Vasco e o Red Bull Bragantino receberam IDs corrigidos. O coletor do GOLSKY, executado pelo cliente HTTP autorizado do ambiente, concluiu os quatro grupos e retornou 78 vídeos elegíveis naquele recorte, incluindo *Mirassol 3 x 0 Athletico*, publicado pelo canal do Athletico-PR. O canal do próprio Mirassol respondeu, mas não tinha vídeo elegível no recorte consultado. A execução usou cache de chamadas idênticas para limitar o consumo. O teste do Worker local retornou 503 ao consultar o YouTube a partir do Durable Object. A reprodução e o fluxo no Worker em homologação continuam pendentes.
- **API-Football.** Tanto `/fixtures` quanto `/status` retornaram HTTP 403 com página HTML de bloqueio do Cloudflare, sem JSON nem saldo de cota. O Worker evita repetir consultas durante pelo menos uma hora após 401 ou 403, respeita `Retry-After` e aguarda o próximo dia UTC quando o provedor informa saldo zero. A interface respeita esse horário mesmo com HTTP 503. A cota interna normal permanece em 70 chamadas principais e 20 secundárias.
- **Antes da rodada.** O reconhecimento de gols e o mecanismo de proteção foram validados com simulação. Placares e GOL FLASH em jogo real dependem de acesso autorizado à API-Football a partir do ambiente de homologação. Nenhum ajuste foi publicado em produção.

### Verificação de ambientes e saída do Durable Object

- **GitHub Pages existente.** A página em `https://vozesdeproverbios-coder.github.io/golsky/` respondeu 200. O site estático faz chamadas de aplicativo à raiz do domínio, onde `/api/status`, `/api/jogos` e `/api/videos` retornaram 404. A rota sob o prefixo `/golsky/api/status` também retornou 404. A configuração do GitHub indica que esse Pages é publicado a partir da `main`. Nenhuma URL pública adicional de Worker ficou identificada no repositório ou nos deployments consultados. [Site público](https://vozesdeproverbios-coder.github.io/golsky/)
- **Homologação real.** O processo local executa o próprio Worker e seus Durable Objects, usando um binding interno para o cliente Node encaminhar as rotas de leitura aprovadas pela saída HTTPS gerenciada. Esse caminho resolveu o 503 do YouTube nesta homologação. O primeiro grupo retornou HTTP 200 com 18 vídeos e 30 chamadas estimadas. A auditoria anterior abrangeu os IDs dos 20 clubes. Nenhuma chamada de produção fez parte desse teste.
- **API-Football.** A saída gerenciada manteve HTTP 403 tanto na verificação de status quanto nos jogos. A rota de placares devolveu 503 controlado e o controlador registrou uma tentativa, com pausa de uma hora. O próximo passo é verificar com o fornecedor a saída autorizada do ambiente. [Mensagem para enviar ao suporte](SUPORTE-API-FOOTBALL.md)

### Worker público confirmado em 02/12/2026

O endereço de produção confirmado pelo responsável é [golsky.vozesdeproverbios.workers.dev](https://golsky.vozesdeproverbios.workers.dev/). O GitHub Pages documentado acima é um endereço estático separado. A verificação às 16h04 de Brasília usou uma requisição por rota de dados e uma leitura de controle antes e depois, sem mudanças na implantação.

| Rota | Worker de produção | Candidata em homologação |
| --- | --- | --- |
| `/` | HTTP 200, HTML | HTTP 200, HTML |
| `/api/status` | HTTP 200, Worker 7.0, controlador disponível e chave de futebol sinalizada | HTTP 200, modo real e controlador disponível |
| `/api/controle` | HTTP 200, contador de futebol passou de 2 para 3; pausa até 16h06min53s | HTTP 200, uma tentativa e pausa de uma hora; novo diagnóstico aponta recusa HTTP 403 |
| `/api/jogos` | HTTP 200 com cache desatualizado das 08h47min53s, 312 partidas e 10 da Série A programadas | HTTP 503 sem cache de futebol nessa instância; API-Football respondeu 403 |
| `/api/videos` | HTTP 200, 74 vídeos, nenhum título com Mirassol | HTTP 200, 18 vídeos no primeiro grupo, um com Mirassol; 30 unidades estimadas |
| `/api/videos/diagnostico` | HTTP 404 | HTTP 200 |

O código HTTP da API-Football em produção ficou indeterminado. O retorno público informa apenas indisponibilidade com cache. Na candidata, `/api/controle` expõe código HTTP, classificação e horário da última tentativa e do último sucesso, sem encaminhar o corpo do provedor. O painel apresenta o horário do cache e deixa de usar o rótulo de contagem ao vivo quando os dados estão desatualizados.

### Compatibilidade e recuperação do player

Em uma consulta à YouTube Data API, 12 vídeos do catálogo público foram amostrados. Todos retornaram com incorporação permitida; nenhum indicou restrição territorial ao Brasil. A permissão declarada é verificada pelo catálogo, e a decisão final de reprodução acontece no player. Sem os IDs dos vídeos do teste manual, a causa daqueles casos específicos não ficou confirmada.

O player começa a carregar no clique, com reprodução inline e identificação da página de origem. A IFrame API carrega em paralelo e recebe os eventos de reprodução, de bloqueio de autoplay e de erro. Após oito segundos sem início, a interface oferece orientação sem fechar o iframe. Quando o YouTube devolve uma falha de reprodução, o iframe é removido e o botão Assistir no YouTube continua visível. Erros de permissão (101 e 150), vídeo indisponível (100), referência ausente (153) e falhas de reprodução têm mensagens próprias. Nenhuma dessas mudanças exige consultas extras à Data API durante a reprodução.

Canais dos clubes com ID fixado e fontes com referência oficial são priorizados dentro das faixas do catálogo, inclusive na escolha entre duplicatas elegíveis. As verificações de privacidade, território e incorporação continuam em vigor.

Os eventos do player foram testados em Chromium a 1440 e 390 px, com a IFrame API simulada. O acesso HTTPS a `www.youtube.com/iframe_api` foi bloqueado neste ambiente, portanto a reprodução real na candidata continua pendente.

### Investigação de Santos × Botafogo · 02/12/2026

O relato de campo registrou 1 × 0 e minuto 11 parados, embora a lista de lances já exibisse os gols de Everton aos 4 e aos 17. A fonte independente consultada registrou Everton aos 4, 17 e 27 e Rollheiser aos 90+1, com resultado final de 4 × 0. Isso confirma a evolução do jogo, mas o teste direto do fixture 1492488 na API-Football pela homologação retornou 403. A origem exata do atraso do provedor em produção naquela janela permanece indeterminada. [Registro da ESPN](https://www.espn.com.br/futebol/partida/_/jogoId/401841346)

A implementação anterior obtinha a agenda e os lances em rotas diferentes, com validade própria para cada cache. O GOL FLASH observava só o vetor de placares renderizado e iniciava em favoritos quando não havia preferência salva. Um retorno 200 com dados reaproveitados não representa uma nova consulta bem-sucedida.

A candidata passou a usar uma chamada para até 20 partidas perto do início ou em andamento, priorizando a Série A. O endpoint por IDs retorna placar, minuto e lances juntos. A agenda completa continua sendo atualizada periodicamente para incluir partidas fora do lote. Quando há lances recentes no cache da mesma partida, o modal os reutiliza. Para detalhes avulsos, a API retorna placar e minuto junto com os lances. O Worker mantém o minuto mais recente ao receber uma regressão no mesmo tempo de jogo. A tela mostra a hora da consulta e sinaliza registros antigos ou minutos sem avanço, sem estimar o relógio. Se o provedor recusar o lote no plano, o controlador volta à agenda sem consumir retentativas imediatas. Resultados 403 e 429 continuam sob pausa. [Documentação de fixtures](https://www.api-football.com/documentation-v3)

O flash visual começa habilitado para todos os times e respeita a preferência de favoritos já salva. Em mobile e desktop, o visitante precisa acionar o botão de som para o navegador liberar o áudio. O detector compara placar e lances na mesma observação, deduplica os eventos, suprime gols antigos ou cancelados já conhecidos e fecha o alerta de um placar que foi corrigido. Se faltarem lances, exige duas consultas distintas com o mesmo aumento e avanço do relógio. Uma decisão de VAR posterior pode invalidar um aviso que já foi exibido. O sistema retira esse aviso assim que recebe o placar corrigido.

A cota interna continua em 70 consultas principais mais 20 secundárias por dia. Uma janela de duas horas a cada dois minutos usa cerca de 60 consultas compartilhadas, mais a inicial. Uma consulta por minuto em uma partida de 90 minutos consumiria cerca de 90 consultas só para aquele intervalo. Por isso, não oferecemos cadência de um minuto durante toda a rodada no gratuito. A reserva diária pode aumentar o intervalo. A homologação isolada mantém o teto de cinco consultas diárias de futebol e permite uma amostragem curta com dados reais. [Plano da API-Football](https://www.api-football.com/pricing)

O cenário de capacidade anterior usa três minutos por atualização de placar. Em um pico de dois minutos, uma sessão de 30 minutos pode somar 16 consultas de placar e 26 invocações totais por usuário com as demais premissas. O cache continua compartilhando a consulta externa. O limite de 100 mil invocações diárias de Workers Free permite cerca de 3.846 sessões diárias nesse cenário de pico, antes de aplicar margem. [Limites do Workers Free](https://developers.cloudflare.com/workers/platform/limits/)

A sequência 0 × 0 → 1 × 0 → 2 × 0 → 3 × 0, o minuto 11 sem avanço, a chegada do gol de 17 antes do placar, VAR, deduplicação, quota e atualização automática foram exercitados com dados simulados. Para publicação, ainda falta medir durante uma partida real o tempo entre lance, atualização do provedor, resposta do Worker e flash no navegador. A recusa 403 no ambiente de homologação impede essa medição.

### Continuidade de 03/12/2026

- Uma requisição real à rota `/status` da API-Football na saída autorizada da homologação retornou HTTP 403 com HTML do Cloudflare, sem JSON nem cabeçalho de saldo. A razão para a recusa requer confirmação do fornecedor. O aplicativo preserva a última resposta sob aviso de desatualização e mantém a espera após o bloqueio. [Mensagem para o suporte](SUPORTE-API-FOOTBALL.md)
- A agenda geral reaproveita por até dois minutos os lances verificados do lote quando o placar da partida permanece igual. A hora da checagem dos lances tem validade própria. Uma agenda sem lances vinculados a um novo placar evita confirmar aquele aumento com eventos antigos. O limite interno segue em 70 consultas para Hoje e 20 para datas ou lances avulsos. Agendas de outras datas têm até 60 segundos de cache na borda. A agenda futura é revalidada quando a data passa a ser Hoje em São Paulo.
- A seção Jogos tem Ontem, Hoje, Amanhã e um calendário independente da TV. Somente Hoje recebe atualização automática e participa do GOL FLASH. O calendário usa São Paulo como referência para o dia escolhido.
- A auditoria encontrou duas lacunas na Champions. Faltavam canais da UEFA e da TNT Sports Brasil, e o catálogo só considerava sete dias de publicação. A candidata inclui essas fontes, retém os clipes da Champions por até 14 dias e reserva espaço para a competição quando há vídeos elegíveis. O filtro ignora publicidade da Champions nas descrições de vídeos do Brasileirão e reduz entrevistas, enquetes e bastidores. O canal do Goiás foi confirmado pelo site do clube e pela YouTube Data API. [UEFA](https://www.youtube.com/@uefa) · [TNT Sports Brasil](https://www.youtube.com/@tntsportsbr) · [Goiás](https://www.goiasec.com.br/)
- Uma atualização do catálogo pela homologação local em modo real retornou 25 vídeos em 28 consultas estimadas, com seis clipes classificados no Brasileirão e um na Champions. A TNT entregou sete vídeos elegíveis. O canal do Mirassol respondeu sem clipe elegível naquele ciclo. Em uma amostra separada, a API confirmou dois clipes elegíveis da UEFA. O limite de pior caso da atualização é de 44 subrequisições de listagem. A elegibilidade da API ainda precisa ser confirmada com reprodução em dispositivos reais.
- A regressão completa passou com 30 testes automatizados. O calendário foi exercitado no Chromium em larguras de 390 e 1.440 pixels. A evolução do Santos até 3 × 0 e o cancelamento do alerta após VAR foram reproduzidos por simulação. A validação real dos placares, do calendário e do GOL FLASH depende de acesso da homologação à API-Football durante uma partida. [Procedimento de homologação](README.md#homologação-local-com-apis-reais)

### Diagnóstico da prévia na porta 8791 · 03/12/2026

- A origem da prévia serviu a página e `/api/status` com HTTP 200. A API indicou modo real, controlador presente e YouTube configurado. O processo estava restrito ao loopback e foi reiniciado em `0.0.0.0:8791` para o encaminhamento do portal autenticado. O Chromium confirmou a origem em larguras de celular e computador. O endereço público do portal respondeu 401 sem a sessão do titular.
- O pedido pelos jogos de 02/12 chegou ao controlador e gerou uma consulta ao provedor, que retornou 403. Ontem, Hoje e Amanhã retornaram 503 sem dados em cache e compartilharam a mesma pausa. A tela identifica a recusa e informa a próxima consulta. Quando o navegador recebe HTML em uma rota da API, a mensagem aponta para a sessão ou para o endereço da prévia.
- O catálogo retornou 63 vídeos reais no recorte, com seis do Brasileirão e dois da Champions, e exibiu os cartões no Chromium. O navegador carregou o link do player. A saída do ambiente bloqueou o host da IFrame API e a reprodução continua pendente em um dispositivo real. A atualização agora conserva os vídeos já verificados dentro da validade e sinaliza a verificação em curso durante o primeiro carregamento.
- A data selecionada é o único controle destacado no calendário. Os lances verificados que chegam na atualização do placar passam a atualizar o modal aberto sem consulta extra. O teste real dessas funções durante um jogo depende da liberação da API-Football. [Mensagem para o suporte](SUPORTE-API-FOOTBALL.md)

### Continuidade do acesso à homologação · 03/12/2026

- Em uma nova tarefa, a mesma instância do servidor da porta 8791 continuava em execução e respondia HTTP 200 na origem. O portal constava ativo para a porta configurada e respondeu 401 a pedidos anônimos. O 503 da sessão autenticada relatado pelo usuário ficou sem reprodução nesse teste.
- A consulta ao endereço previsto do `golsky-teste` respondeu 404 no Cloudflare. O Wrangler informou ausência de sessão e nenhum token de publicação foi encontrado no ambiente. A URL de homologação estável depende da implantação na conta Workers Free autorizada.
- O Worker isolado informa suas cotas em `/api/status`. O teto de futebol é de cinco chamadas por dia por padrão e pode ser ajustado para uma partida inteira dentro da cota confirmada, com limite máximo de 70. Os testes de regressão, o fluxo HTTPS local e o empacotamento usam a configuração isolada. [Implantação e verificação do golsky-teste](HOMOLOGACAO-CLOUDFLARE.md)
