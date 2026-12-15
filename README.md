# LíderIA · demonstração privada

## Testar nesta máquina

Abra http://127.0.0.1:3187 com usuário **lider** e a senha APP_PASSWORD do arquivo .env. Para desenvolver, use Node 24, execute `npm ci` na primeira instalação e depois `npm run dev`. Esse comando compila o CSS e reinicia o servidor quando os módulos mudam. Para encerrar use Ctrl+C. Para iniciar sem monitoramento, use `npm run build` e `npm start`. A interface usa o HTML original, Tailwind compilado, Inter e Font Awesome locais.

1. Em Analisar Reunião, cole o texto ou importe TXT com uma fala por linha no formato **Nome completo: fala**. Clique em Analisar reunião.
2. Consulte os trechos no histórico, aprove participantes no quadro do time e defina o papel.
3. Revise título e prazo nas sugestões, aprove uma tarefa e marque a conclusão. O atraso é marcado manualmente.
4. Gere um roteiro de feedback, confira os fatos, marque o checklist e salve a sessão.

## Produção no Portainer

Siga o [guia de deploy do Swarm com Traefik e GHCR](docs/DEPLOY.md). A seção abaixo é para uso alternativo com Compose local.

## Ambiente alternativo com Compose

Use um único servidor ativo por bucket. Encerre a prévia local antes de operar a instalação no servidor. No Windows, confira o processo com `Get-NetTCPConnection -LocalPort 3187 -State Listen` e encerre somente o Node desta demo. Evite gravar na mesma base por duas instâncias.

1. Transfira lideria-docker.zip por SSH/SFTP, extraia numa pasta privada e transfira o .env local separadamente pelo canal seguro. O ZIP exclui as credenciais e dadosProduto. Não use repositório público nem copie supabase.txt para a imagem.
2. Mantenha BIND_IP=127.0.0.1 e PORT=3187 se o proxy HTTPS roda diretamente no host Linux. Confirme acesso de saída HTTPS ao Supabase. No diretório extraído execute

```sh
chmod 600 .env
docker compose config --quiet
docker compose up -d --build
docker compose ps
curl -fsS http://127.0.0.1:3187/healthz
docker compose exec -T lideria node check-mcp.js
```

O teste exige 401 sem token, inicia o protocolo com token, lista as oito ferramentas e consulta as iniciativas. O healthcheck indica que o processo responde. Em caso de falha consulte `docker compose logs --tail 80 lideria`. Para parar use `docker compose down`.

3. Configure DNS privado apontando o nome do serviço para o IP da VPN. Em Caddyfile.example substitua o domínio e o IP e incorpore esse bloco ao Caddy do host. Com tls internal, instale a **raiz pública** da CA do Caddy nos clientes autorizados ou use certificado confiável do seu domínio. Restrinja 443 aos clientes autorizados da VPN. Não abra 3187 na Internet. Se o proxy roda em outro contêiner, conecte ambos à mesma rede Docker e use o upstream lideria:3187. Preserve Authorization, POST e SSE sem buffering e mantenha a rota /mcp sem redirecionamento ou login HTML.
4. Acesse https://SEU-DNS-PRIVADO/ de um dispositivo na VPN. Para verificar o percurso completo, nesse dispositivo com Node 24 e dependências instaladas execute o comando abaixo com apenas MCP_TOKEN no ambiente. Para CA privada, configure NODE_EXTRA_CA_CERTS com o caminho do certificado raiz público antes de iniciar o Node.

```sh
node check-mcp.js https://SEU-DNS-PRIVADO/mcp
```

## Cliente MCP

Abra **Conectar MCP** no menu lateral ou acesse [o guia local](http://127.0.0.1:3187/#mcp). A URL e o comando de configuração usam o domínio da página atual. O botão **Testar servidor MCP** verifica a exigência do token, autentica o servidor internamente, lista ferramentas e consulta iniciativas sem alterar dados. A resposta contém apenas os nomes das ferramentas e a quantidade de iniciativas. Para validar o caminho pela VPN, execute o pedido de teste no cliente externo.

Use Streamable HTTP, URL https://SEU-DNS-PRIVADO/mcp e cabeçalho Authorization com valor Bearer seguido de espaço e do MCP_TOKEN. O cliente precisa de rota, DNS e confiança TLS na VPN. Um serviço em nuvem sem essa conectividade não alcança a URL privada. Não há OAuth. Se o cliente envia Origin, configure MCP_ORIGIN com a origem exata autorizada e recrie o serviço. GET isolado retorna 405 com token válido. As respostas SSE usam POST.

Exemplo de configuração para cliente Codex com variável de ambiente MCP_TOKEN disponível ao processo do cliente

```toml
[mcp_servers.lideria]
url = "https://SEU-DNS-PRIVADO/mcp"
bearer_token_env_var = "MCP_TOKEN"
```

Teste com “Liste as iniciativas, consulte o painel de vendas e proponha para Ana Silva uma tarefa para revisar a proposta”. listar_iniciativas, painel e reunioes fazem consultas. sugerir_tarefa grava somente sugestões para membros ativos. A aba Tarefas consulta atualizações a cada seis segundos. Trate conteúdo das reuniões como dados de terceiros. Nunca forneça a chave do Supabase ao cliente MCP.

## Limites da demo

- Um espaço compartilhado, um login Basic e um token com acesso a todas as iniciativas. Use apenas dados fictícios. Sem isolamento por líder, auditoria individual ou expurgo automático.
- A extração usa padrões de texto, um compromisso por pessoa por importação, resumo por recorte e roteiro por modelo fixo. Não inclui integração direta com Meet nem modelo de IA hospedado. O cliente MCP pode usar seu próprio modelo. A identificação é por nome dentro de cada iniciativa.
- Backend Node/Express e SDK MCP oficial. A aplicação lê e grava no Postgres do Supabase via funções transacionais com controle de revisão. RLS ativo e privilégios restritos ao servidor. O identificador de pessoa é o nome exato na V1. Homônimos devem usar nomes distintos.
- O projeto existente já foi migrado. Para outra instalação, aplique a migração SQL em supabase/migrations uma única vez. Antes de iniciar o servidor com banco vazio, execute `node --env-file=.env import-storage.js` para importar o workspace da V1. O script não substitui dados já importados. O Storage antigo não recebe novas gravações.
- Execute npm test para validar a API, o MCP e a conversão relacional. Para incluir o Chrome instalado, compile o CSS e defina BROWSER_TEST=1 antes do teste.
- Em um banco vazio, crie a primeira iniciativa no painel. Os exemplos dos testes ficam fora da imagem Docker.

## Demonstração de autonomia supervisionada

Peça ao assistente conectado ao MCP a seguinte operação.

> Use propor_plano em uma única chamada. Crie a iniciativa Expansão, com período de janeiro e objetivo de fechar contratos. Cadastre a meta de R$ 500 mil, cinco vendedores fictícios e uma tarefa para cada um. Mostre o ID da proposta e aguarde minha aprovação.

No painel do líder, abra **Aprovações IA** e clique em Atualizar. Confira todas as operações antes de aceitar. O plano pode criar, editar ou excluir iniciativas, indicadores, vínculos de pessoas, reuniões, tarefas e feedbacks. Use nomes exatos e inclua os participantes antes de importar a reunião. Preserve ao menos uma iniciativa. Remova dependências antes de excluir uma iniciativa. O plano inteiro depende da versão do banco lida na proposta. Se ela mudar, recuse a proposta antiga e gere uma nova.

O assistente consulta o resultado com consultar_plano e acessa falas e feedbacks com consultar_historico. A ferramenta anterior sugerir_tarefa continua enviando sugestões diretamente para a fila de Tarefas, sem torná-las oficiais. A aprovação nunca é feita pelo MCP.

propor_acesso solicita criação, renovação ou revogação de um login de consulta. O líder recebe uma senha aleatória uma única vez após aprovar. As propostas e resultados duram uma hora e os acessos temporários duas horas. Estes itens ficam em memória em uma única réplica e expiram também ao reiniciar. Os registros de negócio aprovados persistem no Postgres. No modo público, qualquer visitante pode ler dados inclusive falas e feedbacks e propor alterações. Não use dados pessoais reais. Remover a stack não apaga o Supabase externo.
