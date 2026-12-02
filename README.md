# LEDS Insights (`leds-conectafapes`)

Dashboard local em Bento Grid para visualizar estatísticas de commits, Pull Requests, code reviews e saúde dos repositórios da organização `leds-conectafapes`, destacando a participação do usuário configurado em `repos.config.json`.

Os dados são coletados localmente via GitHub CLI (`gh`) e salvos em um snapshot estático (`data/stats.json`), sem expor tokens no navegador nem depender de backend em execução contínua.

---

## Pré-requisitos

- **Python 3.10+**
- **GitHub CLI (`gh`)** instalado e autenticado com uma conta que tenha acesso aos repositórios da organização `leds-conectafapes`:

```bash
gh auth login
gh auth status
```

> Certifique-se de que o login do `gh` possui permissão de leitura nos repositórios da organização (`repo` e `read:org`).

---

## Configuração inicial

Copie o arquivo de exemplo `repos.config.example.json` para `repos.config.json`:

```bash
cp repos.config.example.json repos.config.json
```

No `repos.config.json` (que é ignorado pelo `.gitignore`), configure:

- **`me`**: seu `login` do GitHub, `displayName`, `emails` e `names` usados nos commits locais.
- **`domains`**: os domínios e os nomes dos repositórios que você deseja acompanhar.
- **`botPatterns`**: padrões para identificar e filtrar bots (`dependabot`, `github-actions`, `renovate`, etc.).

---

## Como rodar localmente

### Opção 1 — Windows PowerShell (atalho automático)

Na pasta do projeto:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1 -Refresh
```

- `-Refresh` executa `python .\collect.py` para coletar os dados atualizados do GitHub.
- Sem `-Refresh`, o script só coleta se `data\stats.json` ainda não existir.
- O dashboard ficará disponível em `http://localhost:4173` (ou passe `-Port 8080` para outra porta).

### Opção 2 — Manual (Windows, Linux ou macOS)

1. Colete os dados usando o seu `gh` autenticado:

   ```bash
   python collect.py
   ```

   Isso gera o arquivo `data/stats.json` a partir dos repositórios listados em `repos.config.json`.

2. Suba um servidor HTTP local (o navegador bloqueia `fetch` de JSON via `file://`):

   ```bash
   python -m http.server 4173
   ```

3. Abra `http://localhost:4173` no navegador.

---

## Recursos da interface

- **Atalho `⌘K` / `Ctrl+K`**: busca rápida por repositório ou contribuidor.
- **Filtros**: janela temporal (`30d`, `90d`, `6m`, `1a`, `Tudo`), domínio, repositório e contribuidor.
- **Apenas \<seu usuário\>**: foca todos os gráficos e tabelas apenas nas suas entregas.
- **Bots on/off**: inclui ou oculta commits, PRs e reviews feitos por bots.
- **Modo privacidade (ícone de olho)**: mascara visualmente nomes de colegas, títulos de PRs abertas e nomes de repositórios privados para tirar prints com segurança.
- **Seletor de cor**: escolha uma cor de destaque pelos presets ou seletor livre na barra superior (salva no `localStorage`).

---

## Privacidade e compartilhamento

- Nenhum token ou credencial é salvo nos arquivos do projeto; toda autenticação é delegada ao seu `gh` CLI local.
- Os arquivos `data/stats.json` e `repos.config.json` estão listados no `.gitignore` para evitar que nomes de repositórios privados, títulos de PRs, mensagens de commit ou e-mails sejam versionados.
