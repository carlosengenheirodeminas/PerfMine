# PerfMine — Calibração dos tamanhos do croqui (Tarefa 18)

- **Data:** 2026-11-17
- **Spec:** `docs/superpowers/specs/2026-11-12-perfmine-design.md` seção 10.2 e `2026-11-16-rotulos-croqui-design.md`
- **Status:** valores aplicados em `ESTILO_PADRAO` (`src/ui/croqui/estiloCroqui.ts`); a leitura impressa a ~40 cm ainda depende da conferência do Cadu (Passo 4 da tarefa)

## Resultado

| Parâmetro | Valor |
|---|---|
| Fonte do nome do furo (negrito) | **8,5 pt** |
| Fonte da profundidade objetiva | **8,5 pt** |
| Raio do símbolo | **0,9 mm** (diâmetro de 1,8 mm) |
| Afastamento do rótulo | 0,8 mm (não variou) |

Nos seis fogos de teste, na escala que `layoutDoCroqui` escolhe para A4, o resultado é de **0 sobreposições** (`contarSobreposicoes`). Os rótulos ficam ≥ 7 pt (exigência da spec). `croqui.escalaFonte` continua permitindo ajuste fino por fogo.

## Os seis fogos

| Fogo | Furos | Escala em A4 | Orientação | Malha |
|---|---|---|---|---|
| gerarFogo(20, 3, 3,5) | 20 | 1:100 | paisagem | 3 × 3,5 m |
| gerarFogo(100, 4, 4,5) | 100 | 1:250 | paisagem | 4 × 4,5 m |
| gerarFogo(300, 5, 6) | 300 | 1:750 | paisagem | 5 × 6 m |
| gabarito (34 furos) | 34 | 1:200 | retrato | 4 × 4,5 m |
| fila-21-furos | 21 | 1:500 | retrato | fila de ~3 m (fogo real do Cadu) |
| malha-4x6-60furos | 60 | 1:500 | retrato | 4 × 6 m (pé de galinha, fogo real) |

O fogo de 300 furos (5 × 6 m, 1:750) é o que decide: os outros cinco passam com folga em quase toda a grade.

## Como a escolha foi feita

1. **Grade testada:** fonte do nome 7 a 10 pt (passo 0,5), fonte da profundidade 7 pt até a do nome (passo 0,5; a profundidade nunca é maior que o nome), raio do símbolo 0,8 a 1,5 mm (passo 0,1). São 224 combinações × 6 fogos.
2. **Critério de aprovação:** `contarSobreposicoes === 0` nos seis fogos, com a largura dos textos medida pelas métricas reais da Helvetica / Helvetica-Bold (as fontes do PDF; ver "Largura do texto" abaixo).
3. **Patamar, não ponto isolado:** só vale um conjunto que também fecha em 0 com o raio 0,1 mm menor e 0,1 mm maior. Um conjunto que passa num ponto isolado (como 9 / 9 pt com raio 0,8 mm) quebra com qualquer ajuste pequeno de `escalaFonte` ou de fogo.
4. **Desempate:** maior fonte do nome, depois maior fonte da profundidade, depois maior raio.
5. **Resultado:** **8,5 / 8,5 pt, raio 0,9 mm.** Entre os aprovados em patamar, é o de maior fonte. O teste `tests/visual/croqui.spec.ts` refaz a varredura e confere que `ESTILO_PADRAO` é exatamente o que o critério escolhe.

Casos limite: 9 / 9 pt só fecha com raio 0,8 mm (símbolo de 1,6 mm de diâmetro, pequeno para distinguir os cinco tipos) e falha com 0,9 mm (7 sobreposições no fogo de 300 furos); 10 pt de nome não fecha com nenhuma combinação. 8,5 / 8,5 fecha com 0,8, 0,9 e 1,0 mm.

## Largura do texto (correção feita nesta tarefa)

A estimativa original (0,6 × o corpo por letra) estava **11% abaixo** da largura real de nomes com letras maiúsculas largas (RC1, RB12, A3 em negrito) e **8% acima** da dos algarismos. Com ela, o conjunto 9 / 7 pt, raio 1,0 mm parecia aprovado, mas, medindo as caixas com as larguras reais, aparecia 8 sobreposições no fogo de 300 furos. `larguraTextoMm` passou a usar as larguras da Helvetica e da Helvetica-Bold (tabela de 95 caracteres ASCII; caracteres fora dela usam 0,6 do corpo, conservador). Teste: cada caractere confere com `jsPDF.getTextWidth` e nomes/profundidades típicos ficam a menos de 2% da medida do PDF. No navegador (Chromium), `getComputedTextLength` de todos os rótulos dos seis fogos fica dentro da caixa reservada (tolerância de 0,5%).

## Tabela completa da varredura

Cada célula é o **total de sobreposições nos seis fogos** com aquela combinação (0 = aprovado nos seis; **negrito** = aprovado). O detalhe por fogo está em `calibracao.json`, que o teste gera com `AMOSTRAS_CROQUI`.

| Nome (pt) | Prof. (pt) | r = 0,8 mm | r = 0,9 mm | r = 1,0 mm | r = 1,1 mm | r = 1,2 mm | r = 1,3 mm | r = 1,4 mm | r = 1,5 mm |
|---|---|---|---|---|---|---|---|---|---|
| 7 | 7 | **0** | **0** | 3 | 3 | **0** | **0** | **0** | **0** |
| 7,5 | 7 | **0** | 2 | 2 | 2 | **0** | **0** | 7 | 7 |
| 7,5 | 7,5 | 3 | 4 | 4 | **0** | **0** | **0** | 7 | 48 |
| 8 | 7 | 2 | 2 | 2 | 2 | 9 | 7 | 7 | 7 |
| 8 | 7,5 | 4 | 4 | 4 | **0** | 7 | 7 | 7 | 47 |
| 8 | 8 | 4 | **0** | **0** | **0** | 7 | 61 | 47 | 46 |
| 8,5 | 7 | 4 | 3 | 3 | 7 | 7 | 7 | 7 | 100 |
| 8,5 | 7,5 | 4 | 3 | 3 | 7 | 7 | 7 | 7 | 203 |
| 8,5 | 8 | 4 | **0** | **0** | 7 | 7 | 49 | 38 | 202 |
| 8,5 | 8,5 | **0** | **0** | **0** | 63 | 63 | 49 | 38 | 210 |
| 9 | 7 | 3 | 11 | 8 | 8 | 8 | 7 | 100 | 111 |
| 9 | 7,5 | 3 | 11 | 8 | 7 | 7 | 7 | 101 | 204 |
| 9 | 8 | 3 | 7 | 7 | 7 | 7 | 35 | 210 | 213 |
| 9 | 8,5 | **0** | 7 | 7 | 73 | 35 | 35 | 208 | 213 |
| 9 | 9 | **0** | 7 | 73 | 74 | 36 | 36 | 213 | 237 |
| 9,5 | 7 | 11 | 8 | 8 | 7 | 7 | 100 | 100 | 104 |
| 9,5 | 7,5 | 11 | 8 | 8 | 7 | 7 | 100 | 104 | 215 |
| 9,5 | 8 | 11 | 7 | 7 | 7 | 7 | 210 | 207 | 168 |
| 9,5 | 8,5 | 7 | 7 | 7 | 24 | 41 | 212 | 213 | 205 |
| 9,5 | 9 | 8 | 8 | 72 | 41 | 39 | 213 | 213 | 237 |
| 9,5 | 9,5 | 228 | 289 | 298 | 229 | 252 | 215 | 366 | 542 |
| 10 | 7 | 7 | 7 | 7 | 109 | 111 | 104 | 104 | 166 |
| 10 | 7,5 | 7 | 7 | 7 | 100 | 104 | 104 | 104 | 166 |
| 10 | 8 | 7 | 7 | 7 | 104 | 104 | 216 | 192 | 185 |
| 10 | 8,5 | 8 | 8 | 8 | 215 | 216 | 213 | 205 | 185 |
| 10 | 9 | 225 | 234 | 233 | 224 | 215 | 215 | 215 | 505 |
| 10 | 9,5 | 273 | 270 | 232 | 215 | 215 | 215 | 454 | 547 |
| 10 | 10 | 356 | 371 | 350 | 330 | 329 | 457 | 551 | 547 |

## Detalhe do conjunto escolhido (8,5 / 8,5 pt, r = 0,9 mm)

| Fogo | Sobreposições |
|---|---|
| gerarFogo(20, 3, 3,5) | 0 |
| gerarFogo(100, 4, 4,5) | 0 |
| gerarFogo(300, 5, 6) | 0 |
| gabarito (34 furos) | 0 |
| fila-21-furos | 0 |
| malha-4x6-60furos | 0 |

Vizinhos do patamar no fogo de 300 furos: r = 0,8 mm e r = 1,0 mm também dão 0; r = 1,1 mm dá 63.

## Imagens e reprodução

- **PNGs** de cada fogo com o estilo escolhido (escala de impressão: 1 mm = 1 mm de CSS, 96 dpi): `tests/visual/croqui.spec.ts` os grava na pasta indicada por `AMOSTRAS_CROQUI`. Não ficam no repositório.
- **Reproduzir:** `$env:AMOSTRAS_CROQUI = "C:\temp\croqui"; npm run test:visual -- croqui` (PowerShell). Sai `calibracao.json`, `png/` e `pdf/`.
- **Página usada:** `tests/visual/pagina-teste.html` (renderiza o `CroquiSvg` em modo impressão, sem escala de tela) e `tests/fixtures/fogosCalibracao.ts` (os seis fogos).
- **Fogos geradores:** `gerarFogo` ganhou cotas coerentes (RC no banco de cima: cota + altura do banco), para todas as profundidades objetivas serem > 0 com cota objetiva 302 e banco de 10 m.

## Conferência impressa (pendente com o Cadu)

A spec pede leitura confortável a ~40 cm. Imprimir o PDF do fogo de 100 e o de 300 furos em A4 e em A3, com impressora em 100% (sem "ajustar à página"), e anotar aqui se algum tamanho precisa subir ou descer (`escalaFonte` ajusta por fogo; mudar o padrão exige refazer esta varredura).
