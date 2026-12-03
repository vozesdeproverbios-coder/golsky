# Mensagem para o suporte da API-Football

**Assunto** — HTTP 403 do Cloudflare nas rotas `/status` e `/fixtures` em homologação

Olá, equipe API-Football.

Estou homologando o GOLSKY, um aplicativo de placares de futebol. Em 2 de dezembro de 2026, incluindo tentativas por volta de 18h32 e 19h05 UTC, recebi HTTP 403 na origem de homologação hospedada em Codex Cloud, que usa a saída HTTPS gerenciada da plataforma.

A falha ocorreu nas seguintes requisições:

- `GET https://v3.football.api-sports.io/status`
- `GET https://v3.football.api-sports.io/fixtures?date=2026-12-02&timezone=America%2FSao_Paulo`

As chamadas usaram o cabeçalho `x-apisports-key` com a credencial cadastrada no ambiente e TLS com verificação habilitada. O retorno foi HTML com título “Attention Required! | Cloudflare”, em vez do JSON da API. Não recebi o cabeçalho `x-ratelimit-requests-remaining`. A falha também ocorreu no Worker local de homologação após encaminhar a requisição pela mesma saída HTTPS gerenciada. As retentativas ficaram suspensas após o bloqueio.

Em 3 de dezembro de 2026, a rota `/status` pela saída autorizada do mesmo ambiente retornou HTTP 403 com a mesma página HTML e sem o cabeçalho de cota. Às 12h36 UTC, `GET /fixtures?date=2026-12-02&timezone=America%2FSao_Paulo` também retornou 403. O controlador registrou uma tentativa e aplicou uma pausa de uma hora às outras consultas.

Vocês conseguem verificar se esse tráfego corresponde a uma regra de proteção de borda, a uma restrição da conta ou a uma outra exigência do plano? Qual é a forma autorizada de usar a API a partir desse ambiente? Se precisarem de horário adicional, identificador da conta, IP de saída ou Ray ID, indiquem o canal seguro e quais dados permitem localizar a tentativa. A chave não será enviada por e-mail nem incluída nesta mensagem.

Obrigado.
