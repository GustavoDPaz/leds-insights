# LEDS Insights

Dashboard estático em Bento Grid para visualizar estatísticas de commits, Pull Requests, code reviews e saúde dos repositórios configurados no GitHub.

Os dados são coletados localmente ou em um worker via GitHub CLI (`gh`) pelo script `collect.py` e gravados em um snapshot estático (`data/stats.json`), sem expor tokens no navegador nem exigir servidor backend em execução contínua.

---

## Pré-requisitos

- **Python 3.10+**
- **GitHub CLI (`gh`)** instalado e autenticado com uma conta que tenha acesso aos repositórios configurados:

```bash
gh auth login
gh auth status
```

> Certifique-se de que o login do `gh` possui permissão de leitura nos repositórios das organizações acompanhadas (`repo` e `read:org`).

---

## Configuração inicial (pela interface ou arquivo)

### Pela interface web (recomendado)

1. Suba o site estático (ex.: `python -m http.server 4173` ou `.\serve.ps1`) ou publique no **SOL (SFS)** com `wrangler.jsonc` + `src/index.js`.
2. Clique em **Conectar GitHub** (no SFS usa GitHub App Device Flow sem `client_secret` via `GITHUB_CLIENT_ID`, listando automaticamente suas orgs em `GET /user/orgs`; localmente também aceita Token PAT opcional na aba) — ou clique em **Projetos & Devs**.
3. Opcionalmente clique em **Vincular `repos.config.json`** (Chrome/Edge em `localhost`) para que as alterações feitas na UI sejam gravadas diretamente no arquivo do disco; em outros navegadores, use **Baixar JSON** / **Importar JSON**.
4. Configure:
   - **Conta GitHub & Organizações**: clique em qualquer organização da sua conta conectada ou cole o link/nome da org.
   - **Domínios**: nome e cor dos grupos de repositórios (ex.: Backend, Frontend, Infra).
   - **Projetos da organização**: selecione os repositórios reais da org, ligue/desligue (**Conectado** / **Reconectar**) ou remova.
   - **Devs da organização**: selecione os membros da org para compor `devs` (e adicione aliases opcionais de e-mail/nome de commit). Quando houver devs cadastrados, o painel permite alternar entre **Só time** e **Todos os devs**.
5. Salve e execute `python collect.py`.

#### Configurando o botão "Conectar GitHub" no SOL (SFS)

1. No GitHub (`https://github.com/settings/apps/new`), crie um **GitHub App** com:
   - **Enable Device Flow** marcado;
   - Permissões de leitura (*Repository*: `Metadata`, `Contents`, `Pull requests`; *Organization*: `Members`).
2. Copie o **Client ID** público (não precisa de `client_secret`) e adicione a variável `GITHUB_CLIENT_ID` nas configurações do Worker no SOL (ou informe diretamente na UI).

### Manualmente via terminal

```bash
cp repos.config.example.json repos.config.json
```

Edite `repos.config.json` (ignorado pelo `.gitignore`). Também há compatibilidade retroativa caso exista um arquivo antigo com o campo `me`.

---

## Como rodar localmente

### Windows PowerShell

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1 -Refresh
```

- `-Refresh` executa `python .\collect.py` antes de subir o servidor estático.
- Sem `-Refresh`, o script só coleta se `data\stats.json` ainda não existir.
- Disponível em `http://localhost:4173` (ou passe `-Port 8080`).

### Linux / macOS / servidor estático

1. Colete os dados usando o `gh` autenticado:

   ```bash
   python3 collect.py
   ```

2. Sirva os arquivos estáticos com qualquer servidor HTTP (ou hospedagem estática/serverless):

   ```bash
   python3 -m http.server 4173
   ```

---

## Agendamento automático (dias úteis, horário comercial, a cada 1h)

Para atualizar `data/stats.json` automaticamente em segundo plano durante o horário de trabalho (Seg–Sex, 08h às 19h, de 1 em 1 hora):

### Windows (Task Scheduler)

```powershell
powershell -ExecutionPolicy Bypass -File .\schedule.ps1
```

Para remover a tarefa agendada:

```powershell
powershell -ExecutionPolicy Bypass -File .\schedule.ps1 -Uninstall
```

### Linux / macOS (cron)

```bash
chmod +x ./schedule.sh
./schedule.sh
```

Opções disponíveis: `./schedule.sh --start 8 --end 19` para personalizar o intervalo de horas ou `./schedule.sh --uninstall` para remover do `crontab`. Os logs ficam em `data/collect.log`.

A interface aberta verifica `data/stats.json` a cada 60 segundos (e também possui botão manual de recarregar), atualizando automaticamente assim que uma nova coleta termina.

---

## Recursos da interface

- **Seletor de dev em foco + `Apenas <dev>`**: escolha qualquer dev no botão da barra superior para exibir a foto, ranking, radar por domínio e comparativos dele no card principal, podendo alternar entre ver só o dev em foco ou toda a equipe/organização.
- **Filtro `Só time` / `Todos os devs`**: quando há devs cadastrados em `devs`, alterna entre restringir o painel ao time selecionado ou incluir todos os contribuidores dos repositórios.
- **Atalho `⌘K` / `Ctrl+K`**: busca rápida por repositório ou contribuidor.
- **Filtros**: janela temporal (`30d`, `90d`, `6m`, `1a`, `Tudo`), domínio e repositório.
- **Bots on/off**: inclui ou oculta commits, PRs e reviews feitos por bots.
- **Modo privacidade (ícone de olho)**: mantém visível apenas o dev atualmente em foco e mascara colegas e nomes de repositórios.
- **Seletor de cor**: escolha uma cor de destaque pelos presets ou seletor livre na barra superior (salva no `localStorage`).
