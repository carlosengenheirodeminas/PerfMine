# PerfMine — Identidade visual

Referência para a Tarefa 11 do plano. O protótipo `prototipo-tela-furos.html` aplica tudo o que está aqui e é a fonte de verdade visual.

## Conceito: "a cava é a fase"

O clima é o dos jogos de plataforma 8-bit (céu limpo, blocos com contorno grosso, sombras duras, pequenas recompensas), mas **todo o vocabulário visual vem da mineração**:

- os níveis são **bancos da cava**;
- o herói é uma **perfuratriz**;
- as moedas são **pepitas**;
- o chão é **laterita**, o solo vermelho de Mato Grosso.

Nenhum personagem, bloco "?", cano, logotipo, som ou nome da Nintendo.

**Onde gastar a ousadia (um só lugar):** a barra lateral é um **corte transversal da cava**. Cada fase é um banco em degrau, descendo da esquerda para a direita, e a perfuratriz fica estacionada no banco da fase atual. Todo o resto (grades, formulários, painéis) é calmo, branco e legível, porque o trabalho do aluno é ler números.

## Paleta

| Token | Hex | Uso |
|---|---|---|
| `--ceu` | `#8FD3F4` | faixa superior (céu), fundo do mapa sem imagem |
| `--laterita` | `#B5462B` | crista dos bancos, botão primário, solo |
| `--rocha` | `#6B5A4E` | face dos bancos, rodapé estratificado |
| `--rocha-clara` | `#A08C7A` | estratos, divisores da cava |
| `--pepita` | `#F2C14E` | contadores, estrela de fase concluída, foco |
| `--contorno` | `#2B1D17` | contorno de 3 px, sombras duras, texto principal |
| `--placa` | `#FFFFFF` | superfície de dados (painéis e grades) |
| `--placa-alt` | `#EEF6FA` | linhas alternadas da grade |

Cores de status (conferência). Sempre acompanhadas de **letra**, nunca só cor:

| Status | Hex | Letra |
|---|---|---|
| OK | `#2E9E44` | O |
| Raso | `#E8B500` | R |
| Profundo | `#E8711A` | P |
| Não perfurado | `#C8322B` | X |
| Fechado/assoreado | `#7D4CB3` | F |
| Não medido | `#8A8A8A` | – |

Contraste: o texto `--contorno` sobre `--placa` passa AAA. Sobre `--laterita`, use texto branco (passa AA em 14 px bold ou maior).

## Faixas dos painéis

Todo painel de dados tem a faixa do título colorida; a cor identifica o **grupo**, igual nos dois temas (spec: `docs/superpowers/specs/2026-11-13-tema-escuro-design.md`). No código: `<Painel grupo="...">` aplica `pm-painel--<grupo>`, que lê `--faixa-<grupo>` e `--faixa-<grupo>-texto`.

| Grupo | Faixa | Texto |
|---|---|---|
| `identificacao` | laterita `#B5462B` | branco |
| `cotas` | rocha `#6B5A4E` | branco |
| `producao` | céu `#8FD3F4` (escuro: `#2F4A78`) | contorno (escuro: `#F4ECE4`) |
| `amortecimento` | pepita `#F2C14E` | contorno |
| `conferencia` | rocha-clara `#A08C7A` | contorno |
| `furos` | rocha `#6B5A4E` | branco |
| `totais` | pepita `#F2C14E` | contorno |
| `problemas` | laterita `#B5462B` | branco |

Telas novas: cada painel de dados recebe a prop `grupo` do seu grupo. Contraste do texto sobre a faixa ≥ 4,5:1 nos dois temas (conferido em `src/ui/tema/cores.test.ts`).

## Tema escuro "Noite na cava"

Opcional: o usuário escolhe no botão lua/sol do cabeçalho (ao lado do som). Padrão: claro. A escolha fica nas preferências (`tema`) e numa cópia síncrona em `localStorage` (`perfmine.tema`) que `src/main.tsx` aplica antes da primeira tela, para não piscar branco. O atributo `data-tema="escuro"` na raiz do documento redefine os tokens de **papel** de `tokens.css`; nenhuma folha de estilo usa cor fixa fora de `tokens.css` (os sprites têm a sua paleta).

| Papel (token) | Claro | Escuro |
|---|---|---|
| fundo da área de trabalho (`--cor-fundo`) | `#EEF6FA` | `#16120F` |
| superfície (`--cor-placa`) | `#FFFFFF` | `#241D18` |
| listra alternada (`--cor-placa-alt`) | `#EEF6FA` | `#2D2520` |
| campo de entrada (`--cor-campo`) | `#FFFFFF` | `#1A1512` |
| texto (`--cor-texto`) | `#2B1D17` | `#F4ECE4` |
| texto secundário (`--cor-texto-2`) | `#6B5A4E` | `#C9B8A8` |
| contorno (`--cor-borda`) | `#2B1D17` | `#8A7666` |
| sombra dura (`--cor-sombra`) | `#2B1D17` | `#000000` |
| céu (`--cor-ceu`) | `#8FD3F4` | `#1D2B4A` + estrelas de pepita |
| bancos / estratos (`--cor-banco` / `--cor-estrato`) | `#6B5A4E` / `#A08C7A` | `#4A3D35` / `#6B5A4E` |
| laterita como texto (`--cor-laterita-texto`) | `#B5462B` | `#E2775A` |
| contorno dos sprites (`--cor-sprite-contorno`) | `#2B1D17` | `#8A7666` |

Laterita como fundo (botão Salvar, crista dos bancos, faixa Identificação) e pepita (fase ativa, foco, estrelas) não mudam. Cores de status são iguais nos dois temas. Nuvens ficam a 20% de opacidade no escuro. Sem animação na troca. PDFs continuam em preto e branco.

## Tipografia

- **Display: Press Start 2P** (OFL). Só em: nome do app, títulos de tela, número da fase (1-2) e rótulos de botão. Tamanhos de 10, 12 e 16 px, sempre em múltiplos de 2 px e nunca abaixo de 10 px. Sem caixa-alta forçada (a fonte já é chamativa).
- **Texto e dados: Atkinson Hyperlegible Next** (OFL), desenhada para máxima legibilidade e ideal para alunos lendo coordenadas. Usar `font-variant-numeric: tabular-nums` em grades e totais.
- Escala: 13 / 15 / 18 / 24 px no texto, com altura de linha 1,45 e linha ≤ 80 caracteres em textos corridos.
- No app, as duas fontes vêm dos pacotes npm `@fontsource/press-start-2p` e `@fontsource/atkinson-hyperlegible-next` (pesos 400, 600 e 700), empacotadas localmente pelo Vite. O app é offline, então nada de Google Fonts. O protótipo traz as mesmas fontes embutidas em base64.

## Forma e profundidade

- Contorno de **3 px** `--contorno` em painéis, botões e campos. Cantos retos (o pixel não arredonda).
- Sombra **dura**: `4px 4px 0 var(--contorno)`, sem desfoque. Botão pressionado: desloca 2 px e a sombra cai para 2 px.
- Pixel art em SVG com `shape-rendering: crispEdges`, desenhada em grade de 16 × 16 (sprites) e escalada em múltiplos inteiros.
- Grades de dados **sem** contorno grosso interno: linhas finas `--rocha-clara` a 40% e listras `--placa-alt`. A brincadeira fica na moldura, não nos números.

## Layout (janela mínima 1024 × 640)

```
┌──────────────────────────────────────────────────────────────┐
│ céu + nuvens   PerfMine   [Fogo 1234] [RF - 07]  Salvar  🔊  │
├────────────┬─────────────────────────────────────────────────┤
│ 1-1 Dados  │ 1-2 Furos           Importar CSV/Excel  Limpar  │
│ ▀▀▀▀▀▀▀▀▀▀ │ ┌──────────────────────────────┐ ┌────────────┐ │
│   1-2 ⛏🚜 │ │ grade de furos (colar aqui)  │ │ Totais     │ │
│   ▀▀▀▀▀▀▀▀ │ │                              │ │ pepitas    │ │
│     1-3    │ │                              │ ├────────────┤ │
│     ▀▀▀▀▀▀ │ │                              │ │ Problemas  │ │
│  (cava)    │ └──────────────────────────────┘ └────────────┘ │
├────────────┴─────────────────────────────────────────────────┤
│ estratos de laterita e rocha (rodapé, 24 px)                 │
└──────────────────────────────────────────────────────────────┘
```

- Alinhamento à esquerda em tudo; números alinhados à direita nas colunas.
- A janela mínima é 1024 × 640 porque notebooks de 1366 × 768 com ampliação de 125% têm só ~1093 × 614 px úteis.
- Barra lateral de 280 px (200 px abaixo de 1280 px de largura); coluna de totais de 300 px; a grade ocupa o resto.
- O cabeçalho mostra o fogo como **chips** separados, sem textos unidos por "·".

## Movimento e som

- Um único momento orquestrado: o **"BOOM!"** em pixel (partículas quadradas de laterita e pepita, ~900 ms) quando os dois PDFs de um fogo sem erros são gerados.
- A perfuratriz "anda" de um banco ao outro ao trocar de fase (300 ms, passos discretos de 2 px, `steps()`).
- Importação bem-sucedida: as pepitas do painel de totais piscam uma vez.
- Tudo desligado com `prefers-reduced-motion`. Os sons seguem a Tarefa 20 (sintetizados, originais, volume baixo, mudo visível).

## Voz e textos

- Português claro e direto. Os botões dizem o que acontece: "Importar CSV/Excel", "Salvar PDF do Croqui", "Recalcular polígono".
- Erros explicam o que houve e como corrigir, sem pedir desculpa: "Furo 17 repetido nas linhas 17 e 35. Renomeie ou apague uma das linhas."
- Estado vazio é convite: "Cole aqui as colunas Furo, Norte, Leste e Cota copiadas do Excel (Ctrl+V)".
- Linguagem de jogo só em pequenas doses e só na moldura (nomes de fase "1-2", estrela ao concluir). Nunca em mensagens de erro nem nos PDFs.

## Ícone do app

Perfuratriz em pixel art sobre um bloco de laterita, numa grade 32 × 32, com a paleta acima e contorno `--contorno`. Arquivo `docs/design/icone-perfmine.svg`, criado na Tarefa 21.
