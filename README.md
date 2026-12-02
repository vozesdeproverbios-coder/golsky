# golsky
GOLSKY - Plataforma mundial de futebol com placares ao vivo, resultados, estatisticas e acompanhamento de partidas em tempo real.

## Desenvolvimento com dados simulados

O ambiente Cloud inicia em modo simulado por padrão pelo script salvo na configuração. Com Wrangler 4.170.0 e Node.js 24, também é possível iniciar diretamente a partir da raiz do repositório:

```sh
wrangler dev --local --ip 127.0.0.1 --port 8787 --var GOLSKY_SIMULADO:1
```

O modo simulado fornece partidas ao vivo, programadas e encerradas, lances, escudos genéricos e cartões da TV. O controle **Testar GOL FLASH** está disponível na página. Os cartões simulados exibem uma mensagem ao serem abertos. A página usa dados locais e o painel ScoreBat fica desativado nesse modo. A opção de simulação é um binding local. A configuração versionada do Worker mantém o fluxo de dados reais como padrão.

## GOLSKY TV 14.0

O catálogo consulta os uploads dos canais selecionados e valida a origem e as permissões de reprodução de cada vídeo. Mirassol e as fontes de cobertura nacional fazem parte de toda atualização. Os demais canais são consultados em rodízio. O catálogo compartilhado é atualizado sob demanda, com intervalo normal de uma hora, resolução de identificadores em cache por 14 dias e verificação em lotes de até 50 vídeos. O volume máximo estimado por atualização é de 38 unidades pelas rotas atuais da API do YouTube. O limite interno da TV é de 8.000 unidades por dia no horário do Pacífico.

`GET /api/videos/diagnostico` mostra a referência oficial quando disponível, o estado de cada canal, o ID resolvido pelo YouTube, candidatos, vídeos elegíveis e a estimativa de cota. A rota consulta o estado já registrado. A primeira visita ao catálogo inicia o rodízio. O site oficial do Mirassol aponta para `@CanalMirassolFC`. Identificadores sem referência oficial registrada no catálogo aparecem como candidatos e podem ser revisados após resolução pela API.

### Testes

Com o Worker local em execução, na raiz do repositório:

```sh
GOLSKY_TEST_URL=http://127.0.0.1:8787 node --test tests/*.test.mjs
node --check worker.js
node --check tv.js
node --check mock-data.js
wrangler deploy --dry-run --outdir /tmp/golsky-build
```
