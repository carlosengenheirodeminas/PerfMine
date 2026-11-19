# CLAUDE.md — PerfMine

App desktop para Windows (Tauri 2 + React + TypeScript) de **planejamento de perfuração de rochas** em mineração a céu aberto. Uso didático no curso de Engenharia de Minas da UFMT. Substitui a planilha `Croqui de Perfuração.xlsm`. Responsável pelo produto: Prof. Carlos Eduardo (Cadu). Ele é engenheiro de minas, não desenvolvedor: explique decisões técnicas em português simples e pergunte quando houver dúvida de engenharia.

## Leia antes de qualquer tarefa

1. `docs/superpowers/specs/2026-11-12-perfmine-design.md`: **a spec aprovada**. É a fonte da verdade das regras.
2. `docs/superpowers/plans/2026-11-12-perfmine.md`: o plano, com as tarefas 0 a 21. Marque `- [x]` ao concluir cada passo.
3. `docs/design/identidade-visual.md` e `docs/design/prototipo-tela-furos.html`: o visual de referência.
4. `tests/fixtures/gabarito-fogo-1234.json`: o gabarito numérico, calculado pelas fórmulas originais do Excel. **Nunca altere este arquivo para fazer um teste passar.**

Se um pedido contradisser a spec, avise o Cadu e pergunte antes de mudar o comportamento. Depois de aprovado, atualize a spec no mesmo commit.

## Fluxo de trabalho (plugins superpowers)

- Implementar o plano: `superpowers:subagent-driven-development` (ou `superpowers:executing-plans`), uma tarefa por vez, na ordem.
- **TDD sempre** (`superpowers:test-driven-development`): o teste falha, depois o código mínimo, depois o teste passa, depois o commit.
- Bug: `superpowers:systematic-debugging` antes de propor correção.
- Funcionalidade nova fora do plano: `superpowers:brainstorming`, depois spec, depois plano.
- Antes de dizer "pronto": `superpowers:verification-before-completion`. Rode os testes e mostre a saída.
- Telas novas ou mudanças visuais: plugin `frontend-design`, respeitando `docs/design/identidade-visual.md`.

## Comandos

```powershell
npm install            # dependências
npm run tauri dev      # abre o app em modo desenvolvimento
npm test               # Vitest (unitários + componentes) — deve ficar sempre verde
npm run test:watch
npm run test:visual    # Playwright (croqui/PDF)
npm run tauri build    # gera o instalador local (src-tauri/target/release/bundle/nsis)
```

O ambiente é Windows/PowerShell. Use caminhos com `path`/APIs do Tauri, nunca com `/` ou `\` fixos no código.

## Arquitetura e fronteiras

```
src/core/        regras de engenharia (TS puro)      ← sem React, sem Tauri
src/geo/         polígono, Helmert 2D, GeoTIFF, escala ← sem React, sem Tauri
src/saidas/      importação CSV/XLSX/colar, PDFs
src/plataforma/  adaptador Tauri (diálogos, arquivos, recentes)
src/ui/          React: estado (Zustand), telas, tema 8-bit, croqui SVG
src-tauri/       casca Rust mínima — sem lógica de negócio
```

- `core/` e `geo/` **não importam** de `ui/`, `saidas/`, `plataforma/`, React ou Tauri.
- O componente `src/ui/croqui/CroquiSvg.tsx` é **puro** e serve à tela e ao PDF. Não duplique o desenho do croqui.
- Valores derivados (tipo, profundidade, totais, desvios, status) são **sempre recalculados**, nunca gravados no `.perf`.

## Regras de domínio que não podem quebrar

- **Tipo do furo pelo nome** (maiúsculas, sem espaços), nesta ordem: `RC…` regularização na praça → `RB…` regularização no pé do banco → `A…` amortecimento → `E…` extra → demais = produção.
- **Profundidade objetiva:**
  - RC = `cota − (cotaObjetiva + alturaBanco)`;
  - RB = `cota − cotaObjetiva`;
  - A = `cota − cotaObjetiva + subfuração do amortecimento`;
  - produção/extra = `cota − cotaObjetiva + subfuração da produção`.
- **Objetiva = comprimento perfurado** = altura vertical bruta ÷ cos(inclinação do bloco), arredondado uma vez; RC/RB usam o bloco Regularização.
- **Arredondamento:** só com `arredondarExcel()` (`src/core/arredondar.ts`). `Math.round(x*10)/10` e `toFixed` são proibidos em cálculo. Com cota 311,45, objetiva 302 e subfuração 1,0, o Excel dá 10,5 e o JS ingênuo dá 10,4.
- **Conferência:**
  - colunas **Perf.** (equipe de perfuração) e **Desmonte** (equipe de desmonte). Nunca use "Britanite";
  - tolerância padrão de 0,5 m, editável;
  - campo vazio = não medido; `0` = não perfurado;
  - prioridade do status: não medido → não perfurado → fechado/assoreado → raso → profundo → OK.
- **Coordenadas:** SIRGAS 2000 / UTM, com EPSG 31980, 31981 (padrão) ou 31982. Sem reprojeção: se o GeoTIFF estiver em outro EPSG, alertar. WGS 84 / UTM 32720–32722 do mesmo fuso é aceito com aviso.
- **Alinhamento de foto (Helmert 2D):** use `v = −py`, porque o eixo y da imagem cresce para baixo.
- **Números no formato brasileiro** (`8.273.100,50`) sempre passam por `lerNumeroBR()`. Texto com um só ponto e três dígitos depois (`1.250`) é ambíguo e recusado com `mensagemNumeroAmbiguo()`.
- **Litologia:** texto livre.
- **PDFs:** preto e branco, norte para cima, A4 (A3 opcional no croqui).

## Convenções

- Interface, mensagens, PDFs, nomes de domínio no código (`profundidadeObjetiva`, `furos`, `fogo`) e commits em **português do Brasil**.
- Commits no padrão convencional: `feat(core): …`, `fix(ui): …`, `docs: …`, `test: …`, `chore: …`.
- TypeScript `strict`. Testes ficam ao lado do código (`*.test.ts`); fixtures em `tests/fixtures/`.
- Mensagens de erro dizem o que houve e como corrigir, sem pedir desculpa: "Furo 17 repetido nas linhas 17 e 35. Renomeie ou apague uma das linhas."
- Números exibidos com vírgula decimal (`toLocaleString('pt-BR')`), só na apresentação.

## Visual

- Estética de plataforma 8-bit **original**, com tema de mineração:
  - fases = bancos da cava;
  - herói = perfuratriz;
  - moedas = pepitas;
  - solo = laterita.
- **Proibido** usar qualquer personagem, sprite, bloco "?", cano, logotipo, nome, música ou efeito sonoro da Nintendo/Super Mario, mesmo "parecido". Pixel art e sons são criados no próprio projeto (SVG com `crispEdges`; sons sintetizados com Web Audio).
- Fontes: Press Start 2P (só títulos e botões) e Atkinson Hyperlegible Next (dados), via `@fontsource`, empacotadas localmente.
- O app é **100% offline**: sem CDN, sem Google Fonts, sem chamadas de rede em tempo de execução.
- Grades de dados são calmas e legíveis; a "brincadeira" fica na moldura. Respeite `prefers-reduced-motion` e o botão de mudo.

## O que NÃO fazer

- Não adicionar backend, Supabase, login ou nuvem. O projeto é de um único computador, com arquivos `.perf` (decisão da spec).
- Não colocar lógica de negócio em Rust nem em componentes React.
- Não editar o gabarito nem relaxar asserções numéricas para "passar".
- Não adicionar dependência nova sem dizer ao Cadu o motivo.
- Não fazer push, tag ou release sem pedido explícito.

## Release

1. Atualizar a versão em `package.json` e `src-tauri/tauri.conf.json`.
2. Rodar `npm test` (tudo verde).
3. Criar a tag `vX.Y.Z` e fazer push da tag. O GitHub Actions (`release.yml`) gera o instalador NSIS como **rascunho** de release.
4. Testar o instalador com o checklist manual da spec, seção 13, e então publicar.

O instalador não é assinado: o README explica aos alunos o aviso do SmartScreen.
