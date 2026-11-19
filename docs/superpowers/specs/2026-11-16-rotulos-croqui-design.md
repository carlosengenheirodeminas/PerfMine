# PerfMine — Posicionamento inteligente dos rótulos do croqui (design curto)

- **Data:** 2026-11-16
- **Pedido de:** Prof. Carlos Eduardo (Cadu), após a verificação da Tarefa 14
- **Status:** aprovado pelo autor (Cadu) em 2026-11-16
- **Complementa:** `2026-11-12-perfmine-design.md` seção 10.2 (sem mudar a regra: nome **e** profundidade objetiva junto de cada furo, nenhum rótulo sobreposto)

## Intenção

No fogo real do Cadu, 21 furos em fila quase norte-sul, a cerca de 3 m entre si, o croqui a 1:500 encavala os rótulos. A regra atual põe o nome acima e a profundidade abaixo de cada símbolo, e o par ocupa ~7 mm de altura num espaço de 6 mm entre furos. A equipe de perfuração **lê a profundidade direto no croqui**, por isso ela continua junto do furo (decisão do Cadu). O que muda é **onde** cada par de rótulos é colocado.

**Não é objetivo:** tirar a profundidade do desenho, criar tabela lateral na página 1, linhas de chamada (leader lines) ou mudar os tamanhos de fonte e símbolo (a calibração continua na Tarefa 18).
**Seria um fracasso se:** um rótulo ficasse longe do seu furo a ponto de ser lido como de outro furo; o resultado mudasse entre aberturas do mesmo fogo; ou o cálculo travasse um fogo de 1.500 furos.

## Abordagens

| | Abordagem | Troca | Decisão |
|---|---|---|---|
| A | Posições candidatas por furo e escolha gulosa, começando pelos furos mais apertados | Simples, determinística, rápida; em casos impossíveis escolhe a "menos ruim" | **Escolhida** (o Cadu deixou o "como" ao Claude) |
| B | Simulação de forças (rótulos que se repelem) | Mais lenta, não determinística, difícil de testar | Descartada |
| C | Só "nome profundidade" numa linha ao lado | Rótulos largos encavalam na horizontal em malhas cerradas | Vira mais uma candidata dentro de A |

## Comportamento (caminho A)

- **O par.** Cada furo tem um par: nome (fonte `fonteNomePt`) e profundidade (fonte `fonteProfPt`). As caixas são medidas como hoje: altura = pt × 0,3528 mm; largura ≈ caracteres × 0,6 × altura.
- **Posições candidatas, em ordem de preferência**, sempre a `afastamentoRotuloMm` da borda do símbolo:
  1. **Padrão:** nome acima, profundidade abaixo (como hoje);
  2. **Direita:** nome sobre profundidade, empilhados, à direita do símbolo, centrados na vertical;
  3. **Esquerda:** idem, à esquerda;
  4. **Acima:** nome e profundidade empilhados, acima;
  5. **Abaixo:** idem, abaixo;
  6. **Diagonais:** nordeste, noroeste, sudeste e sudoeste (par empilhado);
  7. **Linha única à direita:** "F-01 12,1";
  8. **Linha única à esquerda:** idem.
- **Ordem de processamento.** Os furos mais apertados primeiro: mais vizinhos dentro de um raio de alguns rótulos. O desempate é o índice na lista, o que torna o resultado determinístico.
- **Custo de cada candidata.**
  - Soma: (nº de caixas já colocadas que ela cruza) + (nº de símbolos de **outros** furos que ela cruza) + (penalidade grande se sair de `areaMm`, quando a área é informada).
  - Escolhe-se a candidata de menor custo; no empate, a de maior preferência.
  - Se todas tiverem custo > 0, fica a de menor custo. `contarSobreposicoes` continua contando, e a tela Imprimir (Tarefa 19) avisa.
- **Desempenho.** Grade espacial (hash por células) para buscar vizinhos e caixas próximas: fogo de 1.500 furos em menos de ~200 ms.
- **Contrato do `Rotulo`.** Os campos atuais (`furo`, `indice`, `tipo`, `texto`, `caixaMm`) continuam. Na linha única, `tipo` vale `'nome'` e `texto` traz "nome profundidade"; há uma única caixa para o par. O `CroquiSvg` já desenha o texto centrado na caixa, então serve a qualquer posição.
- **Uma só lógica.** É a mesma função `posicionarRotulos` para a tela e para o PDF (Tarefa 18).

## Testes (mínimo)

- **Fila do Cadu:** 21 furos a 3 m numa linha quase norte-sul, a 1:500 com o estilo padrão → 0 sobreposições, e cada rótulo a ≤ 2 × afastamento + tamanho da caixa do seu furo.
- **Gabarito:** 0 sobreposições na escala que `layoutDoCroqui` escolhe em A4 (1:200), com `areaMm`. A 1:500 o valor atual (3) fica registrado como entrada da calibração da Tarefa 18.
- **Malha 4 × 4,5 m de 100 furos (`gerarFogo` ou equivalente local) e malha 4 × 6 m de 60 furos:** 0 sobreposições, rótulos junto dos furos.
- **Caso impossível:** nuvem 3 × 3 a 0,5 m a 1:1000 → ainda > 0 (dois furos a 0,5 m têm solução: um rótulo para cada lado de fora), e o resultado é a candidata menos ruim.
- **Determinismo:** duas chamadas dão resultados iguais.
- **Desempenho:** 1.500 furos em menos de 1 s no teste (folga para máquinas lentas).
- **Teste visual (Playwright):** o Mapa com a fila do Cadu não tem rótulos cruzados (contagem pela mesma função, lida no DOM).

## Onde entra no plano

Nova **Tarefa 14b**, depois da 14. A Tarefa 18 (calibração de fontes) passa a partir deste posicionamento.
