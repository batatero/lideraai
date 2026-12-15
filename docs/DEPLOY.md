# LíderIA V1 no Swarm

Use a stack [deploy/portainer-stack.yml](../deploy/portainer-stack.yml) no Portainer. O compose.yaml e o exemplo Caddy são apenas alternativas locais. A stack de produção usa exclusivamente o Traefik existente. Não há portas publicadas, volumes locais, instalação de proxy nem acesso do GitHub à VPS.

## Imagem e configuração

O [workflow](../.github/workflows/docker-publish.yml) executa npm ci, build do CSS, teste de API, MCP e Chrome, build Linux amd64 e teste da imagem isolada. Push em main publica ghcr.io/batatero/lideraai:sha-<SHA completo> com o GITHUB_TOKEN do Actions. PR só valida. O disparo manual só publica em main. Confira a tag e o digest no resumo do job image e guarde os da última implantação funcional.

O build não recebe variáveis da aplicação. O runtime Node 24 atende interface, API e MCP na porta interna 3187. Preencha no Portainer as variáveis abaixo, uma por campo, sem aspas. Use os valores do ambiente correto, nunca cole o .env em tickets, no editor YAML, no Git ou nos logs.

| Campo | Valor |
| --- | --- |
| IMAGE_TAG | sha- seguido dos 40 caracteres do commit publicado, sem o endereço da imagem |
| LIDERIA_DOMAIN | lideria.clickclose.com.br, sem esquema nem caminho |
| TRAEFIK_EXTERNAL_NETWORK | Nome da rede overlay externa do Traefik na stack do Acervo |
| TRAEFIK_ENTRYPOINT | Mesmo entrypoint HTTPS do Acervo |
| TRAEFIK_CERTRESOLVER | Mesmo resolver TLS do Acervo |
| MCP_ALLOWED_CIDRS | IP autorizado com /32 ou faixas da VPN separadas por vírgulas, como vistas pelo Traefik. Padrão restrito a 127.0.0.1/32 |
| SUPABASE_URL | URL do projeto externo, sem barra final |
| SUPABASE_SECRET_KEY | Chave secreta de servidor do projeto com acesso às funções da Data API |
| APP_PASSWORD | Senha exclusiva de lider com 16 ou mais caracteres |
| MCP_TOKEN | Token Bearer exclusivo de no mínimo 32 caracteres |
| MCP_ORIGIN | Opcional. Se o cliente enviar Origin, informe a origem exata autorizada, com esquema e sem caminho. Deixe vazio para clientes sem Origin |

Gere senha e token distintos em um gerenciador de senhas. Prefira 32 bytes aleatórios em hexadecimal para cada um. As variáveis de serviço podem ser lidas por administradores do Swarm e Portainer. Restrinja os acessos administrativos. A V1 usa um login compartilhado, sem segregação de líderes, um token MCP global e dados de demonstração. Use dados fictícios até revisar controle de acesso, retenção e auditoria.

## Primeiro deploy

1. Em DNS, na zona clickclose.com.br crie o registro A lideria apontando para o mesmo IPv4 público da VPS. Comece em modo somente DNS. Só publique AAAA com IPv6 funcional no mesmo Traefik. Confirme a resolução com nslookup lideria.clickclose.com.br. Para mudar o domínio depois, ajuste DNS e LIDERIA_DOMAIN, revise MCP_ORIGIN e endereços dos clientes e atualize a stack.
2. Consulte o [Actions](https://github.com/batatero/lideraai/actions) e aguarde a publicação. Se o pacote GHCR for privado, selecione o registro ghcr.io já cadastrado no Portainer com acesso de leitura a batatero/lideraai. Se precisar de credencial, use conta autorizada com token de leitura de pacotes (read:packages). A credencial do registro fica fora do YAML e do contêiner.
3. Confira no Acervo os três valores do Traefik sem editar a stack existente. Confira se o proxy suporta o middleware IPAllowList. O roteador web libera os caminhos da V1. O /mcp passa pelo roteador dedicado lideria-mcp com lista de IPs e autenticação Bearer. O DNS público não estabelece rota pela VPN. Garanta que o cliente use a rota correta e que o proxy veja o endereço autorizado. Se o proxy só vir um gateway compartilhado por clientes públicos e privados, mantenha o bloqueio e corrija a rota antes de liberar. Não autorize a faixa inteira da Internet.
4. O projeto original já foi migrado para Postgres. Confirme que não há alterações posteriores na versão legada do Storage antes de trocar a imagem. Se houver, concilie os dados primeiro. Não use versões antigas que gravam em workspace.json em paralelo. Em outro projeto, siga a inicialização descrita no README. A V1 mantém o limite de 4 MB por estado. Faça backup do banco antes da atualização.
5. No ambiente Swarm do Portainer, abra Stacks → Add stack → Web editor. Nomeie **lideria**. Cole o conteúdo completo do YAML vinculado acima, cadastre as variáveis e clique em Deploy the stack. Mantenha uma réplica. A política stop-first evita dois escritores e causa uma breve interrupção.
6. Verifique 1/1 em lideria_app e os logs. Confira o certificado e rode os comandos abaixo de uma máquina autorizada.

```sh
curl -fsS https://lideria.clickclose.com.br/healthz
curl -i https://lideria.clickclose.com.br/api/state
curl -i -X POST https://lideria.clickclose.com.br/mcp
```

Espere 200 com {"ok":true}, 401 sem login e 401 sem Bearer dentro da lista permitida. Fora da VPN espere 403 em /mcp. Entre no site com usuário lider e a senha configurada, confira o painel e salve uma alteração de teste. O healthcheck verifica o processo após a leitura inicial do Postgres, não a disponibilidade contínua do Supabase.

Para validar MCP com Node 24 e npm ci em uma máquina autorizada, disponibilize apenas MCP_TOKEN no ambiente local e execute `node check-mcp.js https://lideria.clickclose.com.br/mcp`. O teste lista oito ferramentas e consulta iniciativas sem escrever. O cliente deve suportar Streamable HTTP e Bearer. GET autenticado isolado responde 405. Um cliente na nuvem precisa de conectividade compatível com a lista permitida.

## Atualizar e reverter

1. Após cada push em main, espere os dois jobs verdes e guarde a nova tag. O Actions não altera a VPS.
2. Salve a tag, YAML e configuração anteriores em local seguro. Faça backup do Postgres. No editor da stack altere IMAGE_TAG e aplique eventuais mudanças do YAML da mesma versão. Escolha Update the stack, acompanhe a troca e repita as verificações.
3. Falhas de tarefa durante o monitoramento de dois minutos acionam rollback automático quando já existe uma versão anterior. Se o rollback falhar ele pausa. Na primeira instalação, corrija a causa e reaplique.
4. Para rollback manual, recoloque no Portainer a tag anterior e restaure o YAML e as variáveis compatíveis. Atualize a stack e confira 1/1, HTTPS, login e MCP. Mesmo após rollback automático alinhe o editor do Portainer à tag efetivamente ativa. Use apenas versões compatíveis com o banco atual. Uma imagem anterior à migração verá o arquivo antigo e não refletirá gravações no Postgres. Se precisar recuperar dados, pare os escritores e avalie a perda de alterações antes de restaurar uma cópia.

## Exceção para demonstração descartável

MCP_PUBLIC_DEMO=true dispensa o Bearer somente na rota /mcp. O padrão é false. Mantenha MCP_TOKEN configurado para poder voltar ao modo protegido. Com MCP_ALLOWED_CIDRS=0.0.0.0/0,::/0 qualquer pessoa na internet poderá consultar iniciativas, equipe, tarefas, transcrições e feedbacks, criar sugestões e enviar propostas. Use exclusivamente dados fictícios. A aprovação e o painel continuam exigindo o login do líder. Para encerrar a demonstração, restaure MCP_PUBLIC_DEMO=false e MCP_ALLOWED_CIDRS=127.0.0.1/32 e atualize a stack.
