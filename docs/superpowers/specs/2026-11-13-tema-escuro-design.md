# PerfMine — Tema escuro "Noite na cava" e cores dos painéis (design curto)

- **Data:** 2026-11-13
- **Pedido de:** Prof. Carlos Eduardo (Cadu)
- **Status:** aprovado pelo autor (Cadu) em 2026-11-13
- **Complementa:** `2026-11-12-perfmine-design.md` (seção 11) e `docs/design/identidade-visual.md`

## Intenção

1. **Tema escuro opcional.** Alguns usuários acham o fundo escuro mais bonito e mais confortável, principalmente à noite e em ambiente escuro. O usuário escolhe; o tema claro continua sendo o padrão.
2. **Faixas de título coloridas nos painéis.** As faixas brancas (Identificação, Cotas e malha, Produção…) ficaram minimalistas demais; cada grupo ganha uma cor.

**Não é objetivo:** mudar os PDFs (continuam preto e branco, spec 10), seguir automaticamente o modo escuro do Windows, ou criar outros temas.
**Seria um fracasso se:** os números ficassem menos legíveis no escuro, se o app "piscasse" branco ao abrir no tema escuro, ou se o PDF saísse escuro.

## Decisões (escolhidas pelo Cadu no navegador, 2026-11-13)

- **Faixas dos painéis — opção D, uma cor por grupo:**

  | Painel | Faixa | Texto |
  |---|---|---|
  | Identificação | laterita `#B5462B` | branco |
  | Cotas e malha | rocha `#6B5A4E` | branco |
  | Produção | céu `#8FD3F4` (no escuro: `#2F4A78`) | contorno (no escuro: claro) |
  | Amortecimento | pepita `#F2C14E` | contorno |
  | Conferência | rocha-clara `#A08C7A` | contorno — *proposta do Claude, sem objeção do Cadu* |

  Vale nos dois temas. Telas futuras usam a mesma regra: cada painel de dados recebe a cor do seu grupo.
- **Tema escuro — "Noite na cava":** preto quente puxado para o marrom, céu azul-noite com estrelas de pepita no cabeçalho e na barra lateral, bancos da cava escurecidos, laterita mantida.
- **Construção — caminho A:** duas paletas nas variáveis de cor (`tokens.css`), trocadas por um atributo na raiz do documento; botão ☾/☀ em pixel art no cabeçalho, ao lado do botão de som; escolha guardada nas preferências do app.

## Abordagens consideradas

| | Abordagem | Troca | Decisão |
|---|---|---|---|
| A | Duas paletas em variáveis CSS + botão claro/escuro | Uma revisão única das folhas de estilo existentes | **Escolhida** |
| B | A + modo "seguir o Windows" (três estados) | Botão menos óbvio; o pedido é de escolha do usuário | Descartada |
| C | Duas folhas de estilo completas | Toda tela estilizada duas vezes; divergem com o tempo | Descartada |

## Paleta "Noite na cava" (valores da maquete aprovada)

| Papel | Claro (hoje) | Escuro |
|---|---|---|
| fundo da área de trabalho | `#EEF6FA` | `#16120F` |
| superfície (placa) | `#FFFFFF` | `#241D18` |
| listra alternada das grades (placa-alt) | `#EEF6FA` | `#2D2520` |
| campo de entrada | `#FFFFFF` | `#1A1512` |
| texto principal | `#2B1D17` | `#F4ECE4` |
| texto secundário | `#6B5A4E` | `#C9B8A8` |
| contorno de painéis, campos e botões | `#2B1D17` | `#8A7666` |
| sombra dura | `#2B1D17` | `#000000` |
| céu (cabeçalho e fundo da cava) | `#8FD3F4` | `#1D2B4A` + estrelas `#F2C14E` |
| face dos bancos / estratos | `#6B5A4E` / `#A08C7A` | `#4A3D35` / `#6B5A4E` |
| laterita como cor de **texto** (número da fase, "1-1" do título) | `#B5462B` | `#E2775A` |
| laterita como **fundo** (botão Salvar, crista dos bancos, faixa Identificação) | `#B5462B` | `#B5462B` |
| pepita (fase ativa, foco, estrelas) | `#F2C14E` | `#F2C14E` |

Regras:
- O token que hoje faz dois papéis (`--contorno` = texto **e** contorno/sombra) é separado em papéis distintos (texto, contorno, sombra). Nenhuma folha de estilo usa cor fixa (hex) fora de `tokens.css`, exceto dentro dos sprites.
- Cores de status mantêm os mesmos tons nos dois temas (sempre com letra). Contraste mínimo: texto AA (4,5:1) e elementos não textuais 3:1 nos dois temas; o anel de foco (pepita + anel escuro) continua visível no escuro.
- O croqui na tela (Tarefa 14) acompanha o tema; o mesmo componente em modo `impressao` (PDF) é sempre preto e branco.
- Sprites em pixel art mantêm o desenho; o contorno dos sprites pode clarear no tema escuro se ficar invisível (decisão do construtor, conferida no visual).

## Comportamento

- Primeira abertura: tema **claro**.
- Botão no cabeçalho (ícone de lua no tema claro, de sol no escuro), com `aria-pressed` e rótulo fixo "Tema escuro"; troca imediata.
- A escolha é gravada nas preferências do app (`recentes.json` ganha o campo `tema: 'claro' | 'escuro'`, padrão `claro`, normalizado como os demais campos).
- O app já abre no tema salvo **sem piscar branco** (o construtor escolhe como: por exemplo, cópia síncrona da escolha que o app lê antes de desenhar a primeira tela).
- `prefers-reduced-motion` continua valendo; a troca de tema não tem animação.

## Onde entra no plano

Nova tarefa **12b**, entre a 12 e a 13, para que Furos, Mapa e Medição já nasçam nos dois temas. Atualizar no mesmo trabalho:
- `docs/design/identidade-visual.md`, com as seções "Faixas dos painéis" e "Tema escuro";
- a spec principal, seção 11, com uma linha remetendo a este documento.

## Deixado ao construtor

Nomes exatos dos novos tokens; o desenho do ícone sol/lua (original, 16 × 16, crispEdges); o ajuste fino de contorno dos sprites no escuro; como evitar o piscar na abertura; os testes (no mínimo: alternar o tema muda o atributo da raiz e grava a preferência; `normalizarPreferencias` aceita/recusa `tema`; cada painel de Dados do fogo recebe a classe/cor do seu grupo).
