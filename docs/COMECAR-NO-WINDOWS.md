# Como começar o PerfMine no seu PC (Windows)

Passo a passo para o Cadu: preparar o computador uma única vez e depois pedir ao Claude Code que implemente o plano.

## 1. Instalar as ferramentas (uma vez só)

Abra o **PowerShell** (menu Iniciar → "PowerShell") e rode, um por vez:

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install Rustlang.Rustup
winget install Microsoft.VisualStudio.2022.BuildTools --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
winget install GitHub.cli
```

- O **Build Tools** é o "Desktop development with C++" que o Tauri exige. É o download mais demorado.
- O **WebView2** já vem no Windows 10 e 11.

Feche e reabra o PowerShell, depois confira:

```powershell
git --version; node -v; npm -v; rustc --version; gh --version
rustup default stable-msvc
```

## 2. Instalar o Claude Code

```powershell
irm https://claude.ai/install.ps1 | iex
```

Feche e reabra o PowerShell e rode `claude --version`. No primeiro uso, o `claude` pede login pelo navegador. É preciso um plano Pro, Max, Team ou Enterprise.

## 3. A pasta do projeto

O projeto já está em `Área de Trabalho\PerfMine_projeto`, com spec, plano, design, gabarito e este guia, ao lado da sua planilha original. O repositório git ainda não existe: o Claude Code cria na Tarefa 0 (`git init` e primeiro commit com estes documentos).

**Atenção ao OneDrive:** essa pasta é sincronizada pelo OneDrive. Durante o desenvolvimento surgem as pastas `node_modules` (centenas de MB) e `src-tauri\target` (alguns GB), e o OneDrive tenta enviar tudo para a nuvem, deixando o PC lento e às vezes travando arquivos do git. Melhor mover a pasta para fora do OneDrive antes de começar, por exemplo para `C:\Projetos\PerfMine_projeto`. Basta recortar e colar no Explorador de Arquivos.

(Opcional, recomendado) Publique no GitHub:

```powershell
cd C:\Projetos\PerfMine_projeto
gh auth login
gh repo create perfmine --private --source . --push
```

## 4. Instalar os plugins no Claude Code

Dentro da pasta do projeto, rode `claude` e digite `/plugin`. Procure e instale **superpowers** e **frontend-design**, depois reinicie o Claude Code.

## 5. Pedir a implementação

Com o Claude Code aberto na pasta do projeto, escreva:

> Leia o CLAUDE.md e implemente o plano `docs/superpowers/plans/2026-11-12-perfmine.md` usando subagent-driven-development, começando pela Tarefa 0. Pare ao final de cada tarefa e me mostre o resultado dos testes.

O Claude Code vai trabalhar tarefa por tarefa e pedir sua aprovação nos comandos. Para ver o app rodando a qualquer momento:

```powershell
npm run tauri dev
```

## 6. Gerar o instalador para os alunos

Com o repositório no GitHub, peça ao Claude Code: *"prepare a release v0.1.0"*. O GitHub Actions gera o `.exe`, que aparece em **Releases** como rascunho. Teste o instalador e publique, e os alunos baixam de lá.
