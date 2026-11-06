# Publicação na Oracle Cloud

Este serviço é independente da API FastAPI e do site Expo existentes. Usa um subdomínio próprio e uma única instância do temporizador. Os exemplos são modelos: o domínio é `apresentacoes.academiaxipfundo.org`; falta verificar onde o Caddy está a correr antes de os aplicar.

## Caddy instalado diretamente no servidor

1. Aponte o registo DNS A do subdomínio para o IP público da instância. Se publicar um registo AAAA, esse IPv6 também deve chegar à instância.
2. Copie o projeto para uma pasta própria no servidor.
3. Nessa pasta, execute `docker compose up -d --build`.
4. Verifique `curl http://127.0.0.1:3100/health`.
5. Acrescente o bloco de `deploy/Caddyfile.example` ao Caddyfile existente, substituindo o domínio. Preserve os blocos da API e do site.
6. Valide com `sudo caddy validate --config /etc/caddy/Caddyfile` e recarregue com `sudo systemctl reload caddy`, caso essa seja a instalação em uso.
7. Abra o endereço HTTPS público, crie uma sessão e teste o controlo em dois dispositivos.

O Caddy recebe os pedidos públicos nas portas HTTP/HTTPS já utilizadas. O temporizador fica ligado apenas ao endereço local do servidor na porta 3100; não é necessário publicar essa porta na Oracle Cloud.

## Caddy executado em Docker

Use a rede Docker já ligada ao Caddy. Consulte `deploy/compose.caddy-docker.yaml` e `deploy/Caddyfile.docker.example`. Nesta opção o endereço de destino é `presentation-timer:3000`, e não o localhost do contentor Caddy. Não execute as duas variantes Compose ao mesmo tempo.

## Operação

- Atualizar: copie a nova versão e execute novamente o comando Compose da variante escolhida.
- Ver registos: `docker compose logs --tail=100 timer` (ou a mesma opção `-f` usada para iniciar).
- As sessões estão na memória e são apagadas ao reiniciar ou atualizar o serviço. Uma instância única atende todos os dispositivos.
- Quem tiver a ligação de sessão pode controlar o temporizador. O modo apresentação é uma preferência visual e não uma permissão de acesso separada.
- O ecrã inteiro é ativado por um clique no navegador. Escape devolve acesso à interface.

Referências: https://caddyserver.com/docs/caddyfile/directives/reverse_proxy e https://docs.docker.com/reference/compose-file/services/.

## Deploy automático pelo GitHub

O workflow `.github/workflows/deploy.yml` executa os testes em pull requests e faz deploy após cada push para `main`. Também pode ser iniciado em Actions → Test and deploy → Run workflow. A publicação antiga no GitHub Pages fica apenas manual.

### Secrets do GitHub

Em **Settings → Secrets and variables → Actions**, crie estas repository secrets (ou environment secrets no ambiente `production`):

| Secret | Conteúdo |
| --- | --- |
| `SSH_HOST` | IP público ou nome DNS da instância, sem `https://`. |
| `SSH_USER` | Utilizador SSH, por exemplo `ubuntu` ou `opc`. |
| `SSH_PRIVATE_KEY` | Chave privada completa de uma chave de deploy, sem palavra-passe; autorize a chave pública correspondente no `~/.ssh/authorized_keys` desse utilizador no servidor. |
| `SSH_KNOWN_HOSTS` | Linha da chave pública SSH do servidor no formato known_hosts, obtida por um canal de confiança. Para porta diferente de 22, o nome deve ser `[host]:porta`. |
| `SSH_PORT` | Opcional: porta SSH, por omissão `22`. |

A chave do servidor é verificada em todas as ligações. Para obter a linha known_hosts num computador que já conhece e confia no servidor, use `ssh-keygen -F IP_OU_HOST` (ou `ssh-keygen -F '[IP_OU_HOST]:PORTA'`). Copie a linha da chave, sem o comentário inicial. Se ainda não conhece a chave, confirme primeiro a impressão digital por uma ligação de confiança à instância; não aceite cegamente uma chave obtida pela rede.

### Variables do GitHub

Crie em **Settings → Secrets and variables → Actions → Variables**:

| Variable | Valor |
| --- | --- |
| `DEPLOY_PATH` | Opcional: pasta exclusiva do temporizador; por omissão `/opt/presentation-timer`. Use caminho absoluto sem espaços. |
| `CADDY_MODE` | `host` (por omissão) se o Caddy está instalado diretamente; `docker` se está num contentor. |
| `TIMER_PROXY_NETWORK` | Apenas em modo `docker`: nome da rede Docker externa já ligada ao Caddy. |

### Preparar o servidor uma vez

O utilizador SSH precisa de executar Docker sem uma pergunta de palavra-passe, Docker Compose v2 com suporte para `up --wait`, Bash, tar e flock. Prepare a pasta exclusiva do projeto, substituindo `UTILIZADOR_SSH` pelo nome real:

```sh
sudo mkdir -p /opt/presentation-timer
sudo chown UTILIZADOR_SSH:UTILIZADOR_SSH /opt/presentation-timer
```

Configure o DNS e acrescente o bloco Caddy apropriado descrito acima. Em modo host, o destino é `127.0.0.1:3100`; em modo Docker, `presentation-timer:3000`. O workflow não altera nem recarrega o Caddy e não precisa de acesso GitHub no servidor: envia apenas os ficheiros necessários por SSH.

Depois, faça push para `main`. A primeira execução cria o contentor. As seguintes guardam as versões em `releases/<commit>` e atualizam `current` após a verificação de saúde. Em caso de falha, o workflow tenta repor a versão anterior; consulte os registos do Actions se a reposição também falhar. As versões antigas ficam guardadas para recuperação e não são eliminadas automaticamente.

A verificação automática confirma o serviço dentro do contentor. O DNS, o certificado HTTPS e o encaminhamento pelo Caddy devem ser confirmados na primeira publicação abrindo `https://apresentacoes.academiaxipfundo.org`.

Cada atualização reinicia o serviço e apaga as sessões que estavam na memória. Faça deploy fora de apresentações em curso.
