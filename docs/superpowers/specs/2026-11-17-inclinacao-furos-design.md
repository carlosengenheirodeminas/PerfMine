# PerfMine — Inclinação dos furos (design curto)

- **Data:** 2026-11-17
- **Status:** aprovado pelo autor (Cadu) em 2026-11-17
- **Complementa:** `2026-11-12-perfmine-design.md` (seções 5, 6, 7, 9 e 10)

## Por quê

Na mina, os furos geralmente são inclinados. O comprimento total do furo, **incluindo a subfuração**, precisa considerar a inclinação para o fundo chegar à cota objetiva. A equipe mede o furo ao longo dele, com trena, então a "objetiva" que o app calcula, imprime e confere deve ser esse **comprimento**, não a altura vertical.

## Objetivos

- Informar a inclinação (em graus, a partir da vertical) **por bloco**:
  - **Produção:** vale para produção (1, 2…) e extra (E…).
  - **Regularização:** bloco novo, vale para RC e RB. Esses furos costumam ser verticais, mas podem ter inclinação diferente da produção.
  - **Amortecimento:** vale para A.
- Calcular o comprimento perfurado de cada furo:
  - **altura vertical** = a regra atual da spec 6.2, sem arredondar;
  - **comprimento** = altura vertical ÷ cos(inclinação do bloco), arredondado **uma única vez**, a 1 casa, com `arredondarExcel`. O comprimento sai da altura sem arredondar (ex.: 10,85 m a 15° → 11,2 m, e não 10,9 ÷ cos 15° = 11,3 m).
- O comprimento passa a ser a **objetiva** em todo o app:
  - na grade de furos;
  - na conferência (Perf. e Desmonte);
  - na Planilha de Medição;
  - no rótulo do croqui;
  - na perfuração total, que passa a somar os comprimentos.
- A grade de furos mostra **Altura vertical | Incl. | Comprimento**, para o aluno ver o acréscimo causado pela inclinação.
- O cabeçalho da Planilha de Medição e o carimbo do croqui mostram a inclinação de cada bloco. A tabela de coordenadas ganha as colunas Incl. e Comprimento.

## Não objetivos

- Direção (azimute) da inclinação.
- Desenhar no croqui o fundo do furo deslocado. O croqui continua mostrando a boca do furo.
- Inclinação por furo individual.
- Afastamento real no pé do banco.

## Anti-objetivo

Com inclinação 0° em todos os blocos, **nada pode mudar**: os 34 furos do gabarito e o total de 335,6 m continuam idênticos ao Excel.

## Regras

- O padrão em fogo novo é **0°** nos três blocos.
- Validação dos parâmetros do fogo:

  | Inclinação | Nível |
  |---|---|
  | de 0° a 30° | normal |
  | acima de 30° e abaixo de 45° | aviso |
  | negativa, ou de 45° em diante | erro (bloqueia PDFs) |

- O arquivo `.perf` passa para `versao: 2`, com os campos `fogo.producao.inclinacao`, `fogo.amortecimento.inclinacao` e `fogo.regularizacao.inclinacao`.
- Arquivos `versao: 1` abrem normalmente, migrados com 0° nos três blocos. Versão maior que 2 dá o erro `versao_futura`.

## Abordagens consideradas

| Opção | Escolha |
|---|---|
| (a) Um valor por fogo | descartada: força o amortecimento e a regularização a ter a inclinação da produção |
| **(b) Um valor por bloco, como diâmetro e subfuração** | **escolhida**, com o bloco Regularização separado (ver Objetivos) |
| (c) Um valor por furo | descartada: dá mais trabalho ao aluno sem ganho didático nesta etapa |

Na implementação, a decisão foi estender o cálculo existente, em vez de criar um cálculo paralelo, para que os testes do gabarito continuem valendo.

## Valores de referência para testes

Com o gabarito (cota objetiva 302, subfuração de produção 1,0, subfuração de amortecimento 0,5):

| Caso | Esperado |
|---|---|
| Todos os blocos a 0° | idêntico ao Excel (furo 1 = 10,9; total 335,6 m) |
| Altura vertical exata de 10,9 m a 15° | 11,3 m |
| Furo 1 com produção a 15° (altura sem arredondar 10,85) | 11,2 m |
| Furo A1 com amortecimento a 10° (altura 10,8) | 11,0 m |
| RC1 com produção a 15° e regularização a 0° | 1,6 m (não muda) |
| Produção 15°, amortecimento 10°, regularização 0° | perfuração total 346,1 m |

## Deixado para quem implementa

- Nomes exatos de campos de tela e posição dos campos no layout, seguindo a identidade visual.
- Texto de ajuda da inclinação, usando o glossário dos tipos de furo.
