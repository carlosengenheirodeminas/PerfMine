# PerfMine — Design (spec)

- **Data:** 2026-11-12
- **Autor do produto:** Prof. Carlos Eduardo D. da Mata (UFMT — Engenharia de Minas)
- **Status:** aprovada pelo autor em 2026-11-12
- **Base:** planilha `Croqui de Perfuração.xlsm` (abas Coordenadas, Planilha de Medição, Croqui, referencias + macros VBA)

## 1. Objetivo e contexto

**PerfMine** é um aplicativo executável para Windows que substitui a planilha de planejamento de perfuração de rochas em mineração a céu aberto. A partir das coordenadas dos furos vindas do **planejamento de lavra**, o app calcula a profundidade objetiva de cada furo, gera a **Planilha de Medição** e o **Croqui** para impressão e permite **sobrepor os furos a uma imagem de drone** da área do fogo. Depois do campo, recebe de volta as medições das equipes de perfuração e de desmonte e mostra a conferência entre planejado e executado.

**Uso:** didático, para alunos de Engenharia de Minas da UFMT. Um único computador por usuário, sem servidor, sem internet, sem login.

**Critérios de sucesso**

1. Para o mesmo fogo, profundidades e totais idênticos aos da planilha original (gabarito em `tests/fixtures/gabarito-fogo-1234.json`).
2. Um aluno monta um fogo de ~100 furos (colar coordenadas → imprimir PDFs) em menos de 5 minutos, sem manual.
3. Furos sobrepostos corretamente à imagem de drone (GeoTIFF: automático; foto comum: erro RMS do ajuste exibido em metros).
4. Instalador `.exe` publicado no GitHub Releases, baixável pelos alunos.

## 2. Decisões tomadas

| Tema | Decisão |
|---|---|
| Plataforma | Tauri 2 + React + TypeScript (Vite). Instalador NSIS para Windows. |
| Dados | Um arquivo de projeto por fogo: `*.perf` (JSON versionado). Sem Supabase, sem SQLite. Lista de "fogos recentes" no app. |
| Código | Repositório GitHub; GitHub Actions gera o instalador e publica em Releases. |
| Litologia | Texto livre (com sugestão das litologias já usadas). Não deriva mais do prefixo do polígono. |
| Sistema de coordenadas | SIRGAS 2000 / UTM. Padrão: fuso 21S (EPSG:31981). Selecionável por fogo: 20S (31980), 21S (31981), 22S (31982). |
| Imagem de drone | GeoTIFF georreferenciado (alinhamento automático) **ou** foto comum JPG/PNG (alinhamento por ≥ 2 pontos de controle). |
| Sem imagem | Polígono automático em torno dos furos representa a área do fogo. |
| Conferência | Tela de Medição de campo com colunas **Perf.** (equipe de perfuração) e **Desmonte** (equipe de desmonte; antes "Britanite"). Tolerância padrão **0,5 m**, editável por fogo, sempre **maior que zero** (a mesma regra e a mesma mensagem em Dados do fogo e na Medição). |
| Coordenadas no papel | O PDF do croqui inclui tabela de coordenadas dos furos. |
| Visual | Estética de plataforma 8-bit **original**, inspirada no clima dos jogos clássicos de plataforma (Super Mario) com tema de mineração. Sem personagens, logotipos, sprites ou sons da Nintendo. PDFs sóbrios em preto e branco. |

## 3. Fora do escopo (v1)

- Sincronização em nuvem, multiusuário, login.
- Geração automática da malha de furos (as coordenadas vêm do planejamento de lavra).
- Plano de fogo / carregamento de explosivos, razão de carga, sequenciamento de detonação.
- Reprojeção entre sistemas de coordenadas (o app só alerta quando a imagem está em outro EPSG).
- Versão para tablet/celular.

## 4. Arquitetura

```
src/
  core/          # TypeScript puro, sem React/Tauri — 100% testado (Vitest)
    furos.ts         classificação por prefixo, profundidade objetiva, totais
    arredondar.ts    arredondamento compatível com Excel
    validacao.ts     regras de validação da lista de furos
    conferencia.ts   desvios e status da medição de campo
    projeto.ts       schema do .perf, (de)serialização, migração de versões
  geo/           # geometria e georreferenciamento — testado
    poligono.ts      envoltória convexa + afastamento (buffer) + área
    transformacao.ts ajuste de semelhança (Helmert 2D) por mínimos quadrados, RMS
    geotiff.ts       leitura de GeoTIFF (geotiff.js): extensão, EPSG, overview
    escala.ts        escolha de escala/orientação da folha
  ui/            # React — telas, componentes, tema 8-bit
  saidas/        # PDF (jsPDF + svg2pdf.js), importação CSV/XLSX (SheetJS)
  plataforma/    # adaptador Tauri: diálogos, leitura/gravação de arquivos, recentes
src-tauri/       # casca Rust mínima (plugins dialog + fs); sem lógica de negócio
```

Regra de fronteira: `core/` e `geo/` não importam nada de `ui/`, `saidas/` ou `plataforma/`. Toda regra de engenharia mora em `core/`.

Estado da interface: um único store (Zustand) com o `Projeto` aberto + flag "alterado sem salvar".

## 5. Modelo de dados — arquivo `.perf`

JSON UTF-8, extensão `.perf`, com `versao` para migração. A versão atual é **2** (inclinação por bloco, ver `2026-11-17-inclinacao-furos-design.md`); arquivos `versao: 1` abrem migrados com 0° nos três blocos, e versão maior que 2 dá o erro `versao_futura`.

```ts
interface Projeto {
  versao: 2;
  fogo: {
    numero: string;            // "N° do Fogo"
    poligono: string;          // ex.: "RF - 07"
    dataMarcacao: string;      // ISO yyyy-mm-dd
    litologia: string;         // texto livre
    operador: string;
    turno: string;             // texto livre (ex.: "A", "Noturno")
    fusoEpsg: 31980 | 31981 | 31982;
    cotaObjetiva: number;      // m
    alturaBanco: number;       // m
    malha: { afastamento: number; espacamento: number };  // m
    producao: { diametroPol: number; subfuracao: number; inclinacao: number };      // inclinacao: graus a partir da vertical, 0 ≤ i < 45
    amortecimento: { diametroPol: number; subfuracao: number; espacamento: number; inclinacao: number };
    regularizacao: { inclinacao: number };  // vale para RC e RB
    tolerancia: number;        // m, padrão 0.5
  };
  furos: Array<{
    nome: string;              // normalizado em maiúsculas
    norte: number; leste: number; cota: number;
    perf?: number | null;      // medição da equipe de perfuração (m)
    desmonte?: number | null;  // medição da equipe de desmonte (m)
  }>;
  poligonoFogo: { automatico: boolean; vertices: Array<{ norte: number; leste: number }> };
  imagem?: {
    caminho: string;           // caminho absoluto no disco (não embutida)
    tipo: "geotiff" | "foto";
    pontosControle?: Array<{ px: number; py: number; norte: number; leste: number; furo?: string }>;
    opacidade: number;         // 0–1
  };
  croqui: { escalaFonte: number };  // multiplicador sobre o padrão (1 = padrão)
}
```

Valores derivados (tipo, profundidade objetiva, totais, desvios, status) **nunca** são gravados — são sempre recalculados a partir do `core/`.

## 6. Regras de cálculo (fiéis à planilha)

### 6.1 Classificação do furo pelo nome (maiúsculas, sem espaços)

Ordem de teste igual à fórmula original:

| Ordem | Condição | Tipo |
|---|---|---|
| 1 | começa com `RC` | Regularização na cota da praça |
| 2 | começa com `RB` | Regularização no pé do banco |
| 3 | começa com `A` | Amortecimento |
| 4 | começa com `E` | Extra |
| 5 | qualquer outro (normalmente número) | Produção |

### 6.2 Profundidade objetiva (m)

| Tipo | Fórmula |
|---|---|
| RC | `cota − (cotaObjetiva + alturaBanco)` |
| RB | `cota − cotaObjetiva` |
| A | `cota − cotaObjetiva + amortecimento.subfuracao` |
| Produção e Extra | `cota − cotaObjetiva + producao.subfuracao` |

Arredondada a 1 casa decimal com **arredondamento compatível com Excel** (meio para longe do zero, sobre o valor decimal corrigido). `Math.round(x*10)/10` está **proibido**: com cota 311,45, objetiva 302 e subfuração 1,0 ele dá 10,4, enquanto o Excel dá 10,5. Implementação: corrigir o ruído binário com `Number(x.toPrecision(15))` antes de arredondar e tratar o sinal.

> **Nota (2026-11-17):** com furos inclinados, a objetiva passa a ser o **comprimento perfurado** (altura vertical sem arredondar ÷ cos da inclinação do bloco, arredondado uma vez). Com 0° nos três blocos, nada muda. Ver `2026-11-17-inclinacao-furos-design.md`.

### 6.3 Totais

- Furos por tipo (produção, extras, regularização = RC + RB, amortecimento) e total de furos.
- Perfuração objetiva total (m) = soma das profundidades objetivas.
- Área do fogo (m²) = área do polígono do fogo (novo; não existe na planilha).

### 6.4 Validação da lista de furos

| Regra | Nível |
|---|---|
| Nome vazio ou repetido | erro |
| Norte/Leste/Cota não numéricos | erro |
| Leste fora de 166 000–834 000 ou Norte fora de 0–10 000 000 (UTM Sul) | erro |
| Profundidade objetiva ≤ 0 | erro |
| Nome fora do padrão (`^\d+$`, `^E\d+$`, `^RC\d+$`, `^RB\d+$`, `^A\d+$`) | aviso |
| Furo a mais de 5 × max(afastamento, espaçamento) do furo mais próximo | aviso |

Com erro, o app não gera PDFs e mostra a lista de erros clicável.

### 6.5 Leitura de números digitados, colados ou importados (`lerNumeroBR`)

Aceitos: `8.273.100,50`, `8273100,50`, `8273100.50`, `8,273,100.50`, `311,45`, `311.45`, `1.250,00`, `1250` e `8273100.500` (mais de 3 dígitos antes do ponto: não pode ser milhar, então o ponto é decimal).

**Número ambíguo (decisão do Cadu, 2026-11-18):** texto com **um só ponto, sem vírgula**, e exatamente o padrão `^[+-−]?\d{1,3}\.\d{3}$` (ex.: `1.250`, `1.025`, `-2.500`) pode ser milhar ou decimal. É **recusado** com a mensagem `"1.250" é ambíguo: escreva 1250 ou 1,25.` (o texto digitado vai entre aspas; as duas leituras vêm do próprio texto). Vale em todos os pontos de entrada: campos de Dados do fogo, células da grade de Furos (o valor anterior fica), colagem e CSV/XLSX como texto (a linha entra com erro e a mensagem cita a linha), medição de campo e coordenadas dos pontos de controle. Números que o XLSX traz como número (não como texto) não mudam. Quando o próprio programa escreve uma coordenada para o usuário editar (ex.: Leste 195825), ele acrescenta a vírgula decimal (`195.825,0`) para não cair neste caso.

## 7. Conferência (medição de campo)

Para cada furo com objetiva `o`, perfuração `p` e desmonte `d`, e tolerância `t`:

- Desvios exibidos: `p − o`, `d − o`, `d − p`.
- Status (primeira regra que se aplica):

| Prioridade | Condição | Status | Cor |
|---|---|---|---|
| 1 | `p` e `d` vazios | Não medido | cinza |
| 2 | `p = 0`, ou `p` vazio e `d = 0` | Não perfurado | vermelho |
| 3 | `p` e `d` presentes e `d < p − t` | Fechado/assoreado | roxo |
| 4 | valor de referência < `o − t` | Raso | amarelo |
| 5 | valor de referência > `o + t` | Profundo | laranja |
| 6 | demais | OK | verde |

"Valor de referência" = `d` se preenchido, senão `p` (a medição do desmonte é a mais recente antes do carregamento). Status com cor **e** ícone/letra, para não depender só de cor (daltonismo e impressão P&B).

Resumo no topo: contagem por status e % de furos OK.

Medição negativa é rejeitada na digitação ("A profundidade não pode ser negativa."); o valor salvo anterior é mantido.

## 8. Geometria e georreferenciamento

### 8.1 Polígono automático do fogo
Envoltória convexa dos furos, expandida para fora em `0,5 × max(afastamento, espaçamento)` com cantos chanfrados. Vértices editáveis por arraste (passa `automatico = false`); botão "Recalcular polígono" volta ao automático. Área pela fórmula de Gauss (shoelace).

### 8.2 GeoTIFF
Lido com `geotiff.js`: transformação a partir de ModelTiepoint + ModelPixelScale (ou ModelTransformation) e EPSG pelas GeoKeys. Se o EPSG for diferente do fuso do fogo → alerta e a imagem não é sobreposta. **Exceção (decisão do Cadu, 2026-11-18):** GeoTIFF em WGS 84 / UTM sul (EPSG 32720, 32721 e 32722) é aceito como equivalente a 31980, 31981 e 31982 **do mesmo fuso**, com o aviso `A imagem está em WGS 84 / UTM ${fuso}. O PerfMine a usa como SIRGAS 2000 / UTM ${fuso}: a diferença entre os dois é de poucos centímetros.` Fuso diferente continua recusado com a mensagem de sempre. Não há reprojeção. Ortomosaicos grandes: usar overview interno ou reamostrar para no máximo ~4096 px no maior lado, apenas para exibição.

### 8.3 Foto comum (pontos de controle)
Modo alinhamento: o usuário clica num ponto da foto e associa a um furo da lista ou digita Norte/Leste. Com ≥ 2 pontos, ajuste de semelhança (escala, rotação, translação) por mínimos quadrados; com ≥ 3 pontos, mostra o erro RMS em metros e o resíduo de cada ponto. Recomenda-se ≥ 3 pontos bem distribuídos.

## 9. Telas (fluxo em "fases")

1. **Início:** novo fogo, abrir `.perf`, fogos recentes.
2. **Dados do fogo:** cabeçalho e parâmetros (seção 5). Valores padrão sensatos; campos numéricos validados.
3. **Furos:** grade editável; colar do Excel (Ctrl+V de colunas Furo/Norte/Leste/Cota) ou importar CSV/XLSX/XLSM. As colunas são lidas pelo título do cabeçalho (Furo/Nome, Norte, Leste, Cota, em qualquer ordem; sem cabeçalho vale a posição); linhas numeradas sem dados são puladas. Tipo e profundidade calculados em tempo real; erros na linha; painel de totais; legenda "Nomes dos furos" (recolhível) explicando cada padrão de nome (1, E, RC, RB, A) e sua profundidade objetiva.
4. **Mapa:** SVG com zoom/arraste e camadas: imagem (opacidade ajustável), polígono, furos (símbolo por tipo), rótulos nome + profundidade, grade UTM, norte, escala gráfica, legenda. Modo alinhamento da foto. Cores de status quando houver medição.
5. **Medição de campo:** grade Furo | Objetiva | Perf. | Desmonte | desvios | status; navegação por Enter para digitação rápida.
6. **Imprimir:** pré-visualização e geração dos PDFs.

Barra lateral mostra as fases com indicador de concluída. Atalhos: Ctrl+S, Ctrl+O, Ctrl+N, Ctrl+P. Aviso ao fechar com alterações não salvas.

## 10. Saídas em PDF (A4, preto e branco)

### 10.1 Planilha de Medição
- Cabeçalho: Data da marcação, Data da medição (em branco), Cota objetiva, Fogo, Polígono, Litologia, Malha, Operador, Turno, Total de furos, Perfuração objetiva (m); bloco Produção (nº de furos, diâmetro, subfuração, extras, regularização); bloco Amortecimento (nº de furos, diâmetro, subfuração, espaçamento); campo "Total de furos perfurados" em branco.
- Tabela em 4 blocos de colunas `Furo | Objetiva | Perf. | Desmonte`, ~41 linhas por bloco (~164 furos por página), com quantas páginas forem necessárias (sem limite de 7).
- Rodapé: linhas de assinatura "Equipe de perfuração" e "Equipe de desmonte"; nº da página.

### 10.2 Croqui
- **Página 1 — desenho:** furos com nome e profundidade objetiva, polígono do fogo, grade UTM nas bordas, norte, escala gráfica e numérica, legenda de tipos, carimbo (fogo, polígono, data, cota objetiva, malha, operador, turno). Fundo branco **ou** imagem de drone (escolha na tela Imprimir). Orientação retrato/paisagem escolhida automaticamente para melhor aproveitamento, com o norte sempre para cima (sem girar o desenho); opção A3.
- **Páginas seguintes — tabela de coordenadas:** Furo | Tipo | Norte | Leste | Cota | Prof. objetiva, em colunas múltiplas.
- **Tamanhos de fonte/símbolo/espaçamento dos rótulos:** definidos por testes visuais durante a implementação (fogos de 20, 100 e 300 furos, malhas 3×3,5 m e 5×6 m), com estes critérios de aceite: rótulo impresso ≥ 7 pt; nenhum rótulo sobreposto a outro furo na escala escolhida; leitura confortável a ~40 cm. Os valores aprovados viram o padrão; `croqui.escalaFonte` permite ajuste fino.
- **Posição dos rótulos:** nome e profundidade ficam junto de cada furo, na melhor de várias posições candidatas, sem sobreposição; regras em `docs/superpowers/specs/2026-11-16-rotulos-croqui-design.md`.
- **Tela Imprimir — bloqueios e alertas:** sem nenhum furo com Norte e Leste finitos, não se gera PDF (nem som de conclusão nem estrela 1-5): a tela diz `Cole ou importe os furos na fase 1-2 Furos.` e oferece o botão que leva à fase 1-2. Se o fogo não cabe na folha nem em 1:5000 (`escolherLayout` devolve `cabe: false`), a tela mostra o alerta **não bloqueante** `O fogo não cabe na folha nem em 1:5000. Confira as coordenadas (algum furo muito longe dos outros?) ou use a folha A3.` Imagem de fundo que não abre (outro fuso, arquivo ausente) mostra o motivo real, o mesmo da fase 1-3.
- **Profundidade sem valor** (inclinação inválida): o rótulo do croqui mostra `—`, nunca `NaN`.

## 11. Identidade visual (resumo — detalhar com o plugin frontend-design)

- Céu azul com nuvens em pixel art, solo de terra/rocha em blocos; bancos da cava desenhados como plataformas em degraus.
- Fases nomeadas como em jogo (1-1 Dados, 1-2 Furos, 1-3 Mapa, 1-4 Medição, 1-5 Imprimir) com estrela ao concluir.
- Ícones originais de mineração em pixel art: perfuratriz (barra de progresso), pepitas de minério (contadores), "BOOM!" ao concluir um fogo.
- Fonte pixelada (Press Start 2P, licença OFL) só em títulos e botões; fonte sem serifa legível e números tabulares em grades e formulários.
- Sons 8-bit originais e curtos; padrão **ligados com volume baixo**, botão de mudo sempre visível; preferência lembrada pelo app.
- Contraste AA nas áreas de dados; nada da estética nos PDFs.
- Tema escuro opcional "Noite na cava" e faixas coloridas nos painéis de dados: ver `docs/superpowers/specs/2026-11-13-tema-escuro-design.md`.

## 12. Tratamento de erros

- Validação inline com mensagem objetiva ("Furo E12 repetido nas linhas 25 e 31").
- `.perf` com versão desconhecida/maior → mensagem "arquivo criado por versão mais nova do app".
- `.perf` corrompido → mensagem e nada é sobrescrito.
- Fogo recente apagado ou movido → `O arquivo <caminho> não foi encontrado. Ele foi apagado ou movido; abra-o pelo botão Abrir.` e o item sai da lista de recentes.
- Imagem não encontrada no caminho salvo → diálogo para localizar; o fogo abre mesmo sem ela.
- GeoTIFF sem georreferência ou em outro EPSG → alerta explicativo; sugere usar como foto comum com pontos de controle.
- Gravação atômica (grava em temporário e renomeia) para não corromper o `.perf`.

## 13. Testes

- **Unitários (Vitest), obrigatórios em `core/` e `geo/`:**
  - gabarito `tests/fixtures/gabarito-fogo-1234.json` (34 furos, todos os tipos, 335,6 m totais) recalculado pelas fórmulas originais da planilha — profundidade de cada furo e totais devem bater exatamente;
  - arredondamento Excel (casos 10,45 → 10,5; 10,85 → 10,9; 11,15 → 11,2; negativos);
  - cada regra de validação e cada status da conferência (incluindo prioridades);
  - envoltória/buffer/área com casos conhecidos (quadrado, linha reta de furos, furo único);
  - Helmert 2D: transformação conhecida recuperada com ≥ 2 pontos; RMS ≈ 0 sem ruído;
  - leitura/gravação/migração do `.perf` (ida e volta sem perda).
- **Componentes (Testing Library):** colar do Excel na grade; edição da medição.
- **Visual (Playwright, screenshots):** croqui e PDFs para os fogos de teste; usado também para definir os tamanhos do croqui.
- **Manual antes de cada release:** checklist de instalação no Windows, abrir/salvar, GeoTIFF real, impressão física de uma página de cada PDF.

## 14. Distribuição

- Repositório GitHub (público ou privado, a critério do autor).
- GitHub Actions em `windows-latest` com `tauri-action`: ao criar uma tag `vX.Y.Z`, gera o instalador NSIS e publica em Releases.
- Instalador não assinado digitalmente → o Windows SmartScreen exibirá aviso "Editor desconhecido" na primeira execução; documentar no README como prosseguir.
- Associação da extensão `.perf` ao app (duplo clique abre o fogo).

## 15. Riscos e pontos de atenção

- **Arredondamento** (seção 6.2) — principal risco de divergência com a planilha; coberto pelo gabarito.
- **GeoTIFFs muito grandes** (centenas de MB) podem deixar o app lento; mitigado por overviews/reamostragem.
- **Ambiente de build no Windows** (Rust + Visual Studio Build Tools + WebView2) — passo único guiado pelo CLAUDE.md; o CI gera o instalador mesmo sem ambiente local completo.
- **Planilha original:** os máximos/mínimos de coordenadas (Q12:R13) começam na linha 4 e ignoram o primeiro furo — comportamento **não** replicado (o app usa todos os furos).
