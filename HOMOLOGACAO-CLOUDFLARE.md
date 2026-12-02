# Homologação privada no Cloudflare

## Plano e isolamento

O Workers Free inclui 100 mil requisições por dia por conta e 10 ms de CPU por chamada. O plano também aceita Durable Objects com SQLite. Esses limites são compartilhados pelos Workers da conta. Antes da implantação, confirme que a conta de destino usa Workers Free e tem margem de uso. [Preços e cotas de Workers](https://developers.cloudflare.com/workers/platform/pricing/) · [Preços e cotas de Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/)

O arquivo `wrangler.teste.jsonc` cria o Worker `golsky-teste`, com um Durable Object SQLite próprio e sem rotas do GOLSKY oficial. Desativei URLs alternativas de versão e configurei o Worker para autenticar também os pedidos de arquivos estáticos. A proteção requer HTTPS e rejeita todas as requisições enquanto a senha de homologação estiver ausente ou fora do formato. A senha só serve para este ambiente. As respostas autenticadas saem com `Cache-Control: private, no-store`.

A homologação inicia com dados simulados. Se os segredos das APIs forem cadastrados no Worker de teste e a variável `GOLSKY_TEST_REAL_DATA` tiver o valor `1`, as chamadas reais passam por um limite persistente de cinco pedidos por dia de futebol (UTC) e 80 chamadas por dia à YouTube Data API (horário do Pacífico). As rotas do YouTube usadas pelo aplicativo custam uma unidade por chamada. Evite partilhar as mesmas credenciais com outros consumidores de volume desconhecido e confira a cota efetiva no painel do provedor. [Cota do YouTube](https://developers.google.com/youtube/v3/determine_quota_cost)

## Publicação inicial e segredos

Use um acesso autorizado à conta Cloudflare de destino. Em uma automação, vincule `CLOUDFLARE_API_TOKEN` pelo gerenciador de segredos, com permissão de edição de Workers Scripts restrita à conta escolhida. Remova ou revogue o token temporário ao concluir. Para executar pelo próprio computador, o responsável também pode usar `wrangler login` na conta correta. Confira a autenticação com `wrangler whoami` e o plano no painel antes de executar a primeira publicação.

Na raiz da branch de desenvolvimento, com Wrangler 4.170.0, faça o empacotamento e publique especificamente a configuração de homologação:

```sh
wrangler deploy --dry-run --config wrangler.teste.jsonc --outdir /tmp/golsky-teste-build
wrangler deploy --config wrangler.teste.jsonc
```

Gere a senha em um gerenciador de senhas ou terminal privado com `openssl rand -hex 32`. Cadastre o resultado como segredo `GOLSKY_TEST_PASSWORD` em **Workers & Pages → golsky-teste → Settings → Variables and Secrets**. O usuário do login é `golsky-teste`. Envie o endereço aos testadores e compartilhe a senha em um canal seguro separado. Rotacione o segredo quando encerrar a rodada. [Segredos de Workers](https://developers.cloudflare.com/workers/configuration/secrets/)

Para ativar dados reais, cadastre somente no Worker `golsky-teste` os segredos `API_FOOTBALL_KEY` e `YOUTUBE_API_KEY`. Depois configure `GOLSKY_TEST_REAL_DATA=1` como variável do Worker de teste. Confirme a variável após cada nova implantação. Use as cotas e origens autorizadas pelos provedores. O último teste da API-Football na Cloud de desenvolvimento devolveu 403. A origem do novo Worker deve ser verificada separadamente.

## Verificação antes de compartilhar

1. Use o endereço exato informado pela implantação do `golsky-teste`.
2. Em uma janela privada, confirme que a raiz, `/index.html`, `/api/status` e `/api/videos` exigem autenticação.
3. Entre em um navegador no computador e no celular. Confira se o painel carrega e se `/api/status` informa o modo esperado.
4. No modo real, faça uma consulta a `/api/jogos` e uma a `/api/videos`. Confira `/api/controle` e `/api/videos/diagnostico` antes de repetir.
