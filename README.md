# PerfMine

Programa para **planejar a perfuração de rochas** em mineração a céu aberto. Foi feito para as aulas do curso de Engenharia de Minas da UFMT e substitui a planilha "Croqui de Perfuração".

- Funciona **sem internet**, em um único computador Windows.
- Cada fogo fica em um arquivo `.perf`. Dê dois cliques nele para abrir o fogo no PerfMine.
- Calcula tipo e profundidade de cada furo, confere a medição de campo e gera dois PDFs: a **Planilha de Medição** e o **Croqui**.

## Baixar e instalar

1. Abra a página **Releases** deste repositório no GitHub e baixe o instalador mais recente (arquivo terminado em `-setup.exe`, por exemplo `PerfMine_0.1.0_x64-setup.exe`).
2. Dê dois cliques no arquivo. A instalação é só para o seu usuário e **não pede senha de administrador**.
3. Na primeira vez, o Windows pode mostrar a tela azul **"O Windows protegeu o computador"**. Isso acontece porque o instalador não tem assinatura digital paga, e não porque tenha algum problema. Para continuar, clique em **Mais informações** e depois em **Executar assim mesmo**.

## O fluxo em 5 fases

A barra lateral mostra as fases, e uma estrela marca cada fase concluída.

| Fase | O que fazer |
|---|---|
| **1-1 Dados** | Preencha número do fogo, polígono, data da marcação, litologia (texto livre), operador e turno. Informe cota objetiva, altura do banco, afastamento, espaçamento, diâmetros, subfurações, inclinação de cada bloco, tolerância e o fuso UTM. |
| **1-2 Furos** | Cole as colunas Furo, Norte, Leste e Cota copiadas do Excel (Ctrl+V) ou use **Importar CSV/Excel**. O tipo e a profundidade aparecem na hora, e os problemas ficam listados ao lado. |
| **1-3 Mapa** | Veja os furos e o polígono do fogo. Arraste o mapa, use a roda para aproximar e puxe os vértices do polígono para ajustá-lo. **Carregar imagem…** coloca uma foto de drone por baixo. |
| **1-4 Medição** | Digite o que a equipe de perfuração (**Perf.**) e a de desmonte (**Desmonte**) mediram em cada furo. Enter passa para o campo seguinte. |
| **1-5 Imprimir** | Confira a pré-visualização e use **Salvar PDF da Medição** e **Salvar PDF do Croqui**. Os PDFs são em preto e branco, tamanho A4 (o croqui também pode sair em A3), com o norte para cima. |

Se houver erro nos dados, o PerfMine não gera os PDFs e diz o que corrigir.

## Nomes dos furos

O nome define o tipo do furo. O programa verifica nesta ordem:

| Nome | Tipo |
|---|---|
| `RC1`, `RC2`... | Regularização na cota da praça |
| `RB1`, `RB2`... | Regularização no pé do banco |
| `A1`, `A2`... | Amortecimento |
| `E1`, `E2`... | Extra |
| `1`, `2`, `3`... | Produção |

Maiúsculas e espaços não importam (`rc 1` vale como `RC1`). O tipo é decidido pelo início do nome (RC..., RB..., A..., E...); o que não começa assim é produção. Nomes que não seguem exatamente esses padrões (letras seguidas de número) geram um aviso para você conferir.

## Como o programa calcula a profundidade

Primeiro vem a **altura vertical** que o furo precisa vencer, a partir da cota da boca do furo:

- **RC:** cota menos (cota objetiva + altura do banco).
- **RB:** cota menos cota objetiva.
- **A (amortecimento):** cota menos cota objetiva, mais a subfuração do amortecimento.
- **Produção e extra:** cota menos cota objetiva, mais a subfuração da produção.

Se o furo é inclinado, ele precisa ser mais comprido que essa altura. A **objetiva** do PerfMine é o **comprimento perfurado**, o que a equipe mede com a trena:

> comprimento = altura vertical ÷ cos(inclinação)

A inclinação (em graus, a partir da vertical) é informada por bloco na fase 1-1: um valor para produção e extra, outro para regularização (RC e RB) e outro para amortecimento. Com 0° em todos, o comprimento é igual à altura vertical. Acima de 30° e abaixo de 45° o programa avisa; negativa ou de 45° em diante é erro.

O arredondamento, para 1 casa decimal, é feito **uma só vez, no fim**, do mesmo jeito que o Excel (0,5 sempre sobe). Por exemplo, cota 311,45, objetiva 302 e subfuração 1,0 dão 10,5 m, igual à planilha.

## Conferência da medição de campo

Na fase 1-4, cada furo mostra a objetiva e os desvios entre ela, o **Perf.** e o **Desmonte**.

- **Campo vazio** significa "não medido". **0** significa "não perfurado".
- A **tolerância** padrão é 0,5 m e pode ser alterada na fase 1-1.
- O desmonte é a medição mais recente; se estiver vazio, vale o Perf.
- Medida negativa é recusada.

O status de cada furo usa a primeira regra que se aplicar, com cor e letra:

| Prioridade | Status | Letra |
|---|---|---|
| 1 | Não medido | - |
| 2 | Não perfurado | X |
| 3 | Fechado/assoreado (desmonte menor que o Perf. por mais que a tolerância) | F |
| 4 | Raso (abaixo da objetiva por mais que a tolerância) | R |
| 5 | Profundo (acima da objetiva por mais que a tolerância) | P |
| 6 | OK | O |

## Formatos de entrada

- **Furos:** colar do Excel (Ctrl+V), ou importar arquivos CSV, TXT, XLSX, XLSM e XLS. As colunas são reconhecidas pelo título (Furo ou Nome, Norte, Leste, Cota), em qualquer ordem. Sem título, vale a ordem Furo, Norte, Leste, Cota.
- **Coordenadas:** SIRGAS 2000 / UTM, fusos 20S (EPSG 31980), 21S (EPSG 31981, o padrão) ou 22S (EPSG 31982).
- **Imagem de drone, opção 1, GeoTIFF:** o programa alinha sozinho. Ele **não converte** de um sistema de coordenadas para outro: se o EPSG do arquivo for diferente do fuso do fogo, avisa e não mostra a imagem. Nesse caso, use o arquivo como foto comum. Imagem em WGS 84 / UTM (EPSG 32720, 32721 ou 32722) do mesmo fuso é aceita com um aviso, porque a diferença para o SIRGAS 2000 é de poucos centímetros.
- **Imagem de drone, opção 2, JPG ou PNG:** marque pelo menos 2 pontos na foto e diga a que furo (ou a que Norte/Leste) cada um corresponde. Com 3 pontos ou mais, o programa mostra o erro **RMS** em metros. Quanto menor, melhor o alinhamento. Use 3 ou mais pontos bem espalhados.
- **Números** podem ser digitados no formato brasileiro, como `8.273.100,50`.
  Um número com um só ponto e exatamente três dígitos depois dele, como `1.250`, é **ambíguo** (pode ser 1250 ou 1,25) e o programa o recusa e pede que você escreva `1250` ou `1,25`. Valores como `311.45`, `1.250,00` e `8.273.100,50` continuam aceitos.

## Atalhos

| Atalho | Ação |
|---|---|
| Ctrl+N | Novo fogo |
| Ctrl+O | Abrir fogo |
| Ctrl+S | Salvar |
| Ctrl+P | Ir para a fase Imprimir |

No cabeçalho há dois botões: um liga ou desliga o **som** (mudo) e outro troca para o **tema escuro** "Noite na cava". As duas escolhas ficam lembradas.

## Dúvidas frequentes

**O Windows bloqueou o instalador.** Veja "Baixar e instalar": Mais informações, depois Executar assim mesmo.

**Os PDFs não são gerados.** Há erro nos dados. Veja a lista de problemas na fase 1-2 e os campos da fase 1-1.

**A imagem do GeoTIFF não aparece.** O EPSG do arquivo é diferente do fuso do fogo. Troque o fuso na fase 1-1 se ele estiver errado, ou use a imagem como foto comum.

**Minha profundidade deu 0,1 m diferente do esperado.** Confira o arredondamento: o PerfMine arredonda como o Excel, uma vez só, no fim do cálculo.

**Preciso de internet?** Não. O programa nunca usa a rede.

## Para desenvolvedores

Tecnologias: Tauri 2, React e TypeScript. O ambiente de desenvolvimento é o Windows com PowerShell, com Node 22 ou mais novo e Rust.

```powershell
npm install            # dependências
npm run tauri dev      # abre o app em modo desenvolvimento
npm test               # Vitest (unitários e de componentes)
npm run test:visual    # Playwright (croqui e PDF)
npm run tauri build    # instalador local em src-tauri/target/release/bundle/nsis
node scripts/gerar-icone.mjs   # regenera o PNG 1024 do ícone (depois: npx tauri icon docs/design/icone-perfmine-1024.png)
```

As regras de engenharia estão na spec `docs/superpowers/specs/2026-11-12-perfmine-design.md`, e o guia do projeto está no `CLAUDE.md`.

**Como gerar uma release:**

1. Atualize a versão em `package.json` e em `src-tauri/tauri.conf.json`.
2. Rode `npm test` (tudo verde).
3. Crie a tag `vX.Y.Z` e envie a tag ao GitHub. O GitHub Actions (`.github/workflows/release.yml`) gera o instalador e cria um **rascunho** de release.
4. Baixe o instalador do rascunho, teste numa máquina Windows com o [checklist de release](docs/checklist-release.md) e só então publique.

## Créditos

Desenvolvido sob a responsabilidade do Prof. Carlos Eduardo ("Cadu"), do curso de Engenharia de Minas da UFMT.

Fontes (licença SIL Open Font License 1.1, empacotadas no programa): **Press Start 2P** e **Atkinson Hyperlegible Next**.

A arte em pixel e os sons são originais, criados para o projeto.
