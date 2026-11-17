# Imagens de drone sintéticas — fogo de 60 furos

Imagens **sintéticas** (geradas por computador, não são de uma mina real), criadas para testar a Tarefa 15 do PerfMine.

Os 60 furos aparecem desenhados exatamente nas coordenadas de `malha_4x6_60furos.xlsx`: malha alternada de 4 m × 6 m, com o furo 1 em N 8.002.171,018 / E 195.848,130.

Em cada furo há um cone de pó claro (raio de ~0,5 m) com a boca escura no centro, de 9 cm, ou seja, 3,5". A cena tem ainda:

- a praça superior com manchas de laterita;
- as trilhas da perfuratriz entre as linhas;
- a crista do banco a ~4 m à frente da 1ª linha (furos 1 a 10), com face de 10 m a 75°;
- a praça inferior com blocos de rocha.

## Arquivos

| Arquivo | Para quê |
|---|---|
| `ortomosaico_fogo60_EPSG31981.tif` | GeoTIFF RGB georreferenciado em **SIRGAS 2000 / UTM 21S (EPSG:31981)**, com GSD de 5 cm/pixel e 2100 × 2580 px. Cobre E 195.795–195.900 e N 8.002.137–8.002.266. Tem blocos de 256 px, compressão deflate e overviews internas 2×, 4× e 8×. **Teste:** no app, os 60 pontos devem cair no centro dos 60 cones de pó, sem pontos de controle. |
| `ortomosaico_fogo60_EPSG31982_alerta.tif` | Mesma imagem, reduzida para 20 cm/px, declarada como **EPSG:31982 (22S)**. **Teste:** com o fogo em 21S, o app deve mostrar o alerta de fuso diferente e não sobrepor a imagem. |
| `foto_drone_fogo60.jpg` | Foto comum **sem georreferência**, com 2000 × 1500 px, girada 27° e com ~4 cm/pixel. **Teste:** o modo de alinhamento por pontos de controle. |
| `foto_drone_fogo60_pixels_dos_furos.csv` | Gabarito da foto: pixel (px, py) do centro de cada um dos 60 furos, com Norte e Leste. O separador é `;` e o decimal é vírgula. |

## Pontos de controle sugeridos para a foto

São os furos dos 4 cantos da malha:

| Furo | px | py |
|---|---|---|
| 1 | 1356,8 | 1415,5 |
| 10 | 361,0 | 504,0 |
| 51 | 1639,1 | 996,0 |
| 60 | 643,2 | 84,5 |

Com esses 4 pontos, o ajuste Helmert deve dar **escala ≈ 0,04 m/pixel**, **rotação ≈ 27°** e **erro RMS próximo de 0 m** (a foto não tem distorção). Os outros 56 furos do CSV servem para conferir que todos os pontos caem sobre os cones de pó.

## Observações

- O fuso 21S foi escolhido por ser o padrão do app. É uma convenção de teste: as coordenadas da malha não foram verificadas contra um fuso real.
- Sugestão de local no projeto: `tests/fixtures/drone/`. O GeoTIFF tem ~10 MB; se o Claude Code achar grande demais para o git, ele pode gerar uma versão menor para os testes automáticos e manter esta só para a conferência manual.

## Neste repositório (git)

Aqui ficam só os arquivos que os testes automáticos usam: a foto, o CSV de pixels, o GeoTIFF em 22S (alerta de fuso) e `ortomosaico_fogo60_EPSG31981_reduzido.tif`, uma versão de 20 cm/pixel (525 × 645 px, ~1 MB) do ortomosaico em 21S, com a mesma extensão e o mesmo georreferenciamento. O ortomosaico original de 5 cm/pixel (~10 MB) fica fora do git, na pasta `imagens_drone_fogo60/`, para a conferência manual.
