# Inclinação dos furos — Plano de Implementação (adendo)

> **Para agentes:** SUB-SKILL OBRIGATÓRIA: use superpowers:subagent-driven-development para implementar este plano tarefa por tarefa. Os passos usam checkbox (`- [ ]`) para acompanhamento.

**Objetivo:** Incluir a inclinação dos furos, por bloco, no cálculo do comprimento perfurado, que passa a ser a "objetiva" de todo o app.

**Arquitetura:** Estende o cálculo existente em `src/core/furos.ts`: a altura vertical continua como está, e o comprimento = altura ÷ cos α. Nada de cálculo paralelo. O `.perf` passa para a versão 2, com migração automática da 1. As telas e os PDFs já consomem `useCalculos()`; o trabalho neles é exibir as colunas e os campos novos.

**Stack:** a do projeto (TypeScript, React, Zustand, Zod, Vitest, jsPDF).

**Spec:** `docs/superpowers/specs/2026-11-17-inclinacao-furos-design.md`, que complementa `docs/superpowers/specs/2026-11-12-perfmine-design.md`.

**Quando executar:** depois que a Tarefa 18 do plano principal estiver concluída e aprovada, e antes da Tarefa 19.

**Nomes reais do código:** os nomes abaixo seguem o plano principal. Se a implementação usou nomes diferentes (por exemplo, para o hook de cálculos ou para os geradores de PDF), use os nomes reais e anote a diferença na mensagem de commit. Não renomeie código existente só para casar com este plano.

## Restrições globais

- Com 0° nos três blocos, **nenhum** valor muda: os 34 furos do gabarito batem com o Excel e o total é 335,6 m. Os testes atuais do gabarito não podem ser alterados.
- O comprimento é arredondado **uma vez**, com `arredondarExcel(…, 1)`, sobre `alturaVerticalBruta / cos(α)`. É proibido calcular a partir da altura já arredondada.
- A inclinação é em graus, medida a partir da vertical.
- Os blocos são três:
  - Produção: produção e extra;
  - Regularização: RC e RB;
  - Amortecimento: A.
- Padrão em fogo novo: 0° nos três blocos.
- Faixas de validação: de 0° a 30°, normal; acima de 30° e abaixo de 45°, **aviso**; negativa ou de 45° em diante, **erro** (bloqueia PDFs).
- Textos em pt-BR. Números digitados com vírgula passam por `lerNumeroBR`.
- `.perf`: escreve sempre `versao: 2`; lê as versões 1 e 2; versão maior que 2 dá o erro `versao_futura`.

## Foco de revisão

1. **`.perf` versão 1 com medições já digitadas:** abre com 0° nos três blocos, os status da conferência continuam os mesmos e, ao salvar, grava `versao: 2`. → Tarefa A1.
2. **Inclinação digitada com vírgula (`12,5`):** vira 12.5; campo vazio ou `abc` mostra erro no campo e **não** propaga `NaN` para o cálculo (o valor anterior é mantido). → Tarefa A3.
3. **Mudar a inclinação depois de digitar a medição:** o status do furo é recalculado contra o novo comprimento (ex.: Perf. 11,2 é "OK" a 15° e vira "Profundo" a 0°, com a objetiva em 10,85 → 10,9 e tolerância de 0,2). → Tarefa A2.
4. **Limites exatos da validação:** 30° não gera aviso, 30,1° gera aviso, 44,9° gera aviso e 45° gera erro. → Tarefa A2.
5. **Regularização a 0° com produção a 15°:** RC e RB não mudam (RC1 = 1,6 m). → Tarefa A2.

---

### Tarefa A1: Tipos, arquivo `.perf` versão 2 e migração

**Arquivos:**
- Modificar: `src/core/tipos.ts`, `src/core/projeto.ts`
- Teste: `src/core/projeto.test.ts`
- Criar: `tests/fixtures/projeto-v1-com-medicao.perf` (um `.perf` versão 1 com 3 furos do gabarito e Perf./Desmonte preenchidos)

**Interfaces:**
- Produz:
  ```ts
  // ParametrosFogo passa a ter:
  producao: { diametroPol: number; subfuracao: number; inclinacao: number };
  amortecimento: { diametroPol: number; subfuracao: number; espacamento: number; inclinacao: number };
  regularizacao: { inclinacao: number };
  // Projeto.versao: 2
  export const VERSAO_PROJETO = 2;
  ```
  `novoProjeto()` passa a ter `inclinacao: 0` nos três blocos. `lerProjeto()` aceita a versão 1, preenche os três `inclinacao` com 0 e devolve `versao: 2`.

- [x] **Passo 1: Testes que falham**
  - `novoProjeto().fogo.producao.inclinacao === 0`, idem `amortecimento.inclinacao` e `regularizacao.inclinacao`.
  - `lerProjeto(<conteúdo do fixture v1>)` → `versao === 2`, os três blocos com `inclinacao === 0`, e os furos e medições iguais aos do arquivo.
  - `serializarProjeto(lerProjeto(v1))` contém `"versao": 2`.
  - `{"versao": 3, …}` → `ErroProjeto` com o código `versao_futura`.
  - Ida e volta de um projeto v2 com inclinações 15 / 0 / 10 sem perda de dados.
- [ ] **Passo 2:** Rodar `npm test -- src/core/projeto.test.ts` → FALHA.
- [x] **Passo 3:** Implementar: o schema Zod da versão 2 e uma função `migrarV1ParaV2(bruto: unknown): unknown` aplicada antes da validação quando `versao === 1`. Atualizar os tipos e corrigir os erros de compilação nos outros arquivos só com o valor padrão 0, sem mudar comportamento.
- [x] **Passo 4:** Rodar `npm test` → **suíte inteira** passando, gabarito incluído.
- [x] **Passo 5:** Commit: `feat(core): .perf versão 2 com inclinação por bloco e migração da versão 1`.

---

### Tarefa A2: Comprimento perfurado e validação da inclinação

**Arquivos:**
- Modificar: `src/core/furos.ts`, `src/core/validacao.ts`, `src/ui/estado.ts` (só se `useCalculos` precisar expor campos novos)
- Teste: `src/core/furos.test.ts`, `src/core/validacao.test.ts`, `src/core/conferencia.test.ts`
- Modificar (docs): `docs/superpowers/specs/2026-11-12-perfmine-design.md` (nota na seção 6.2 apontando para a spec de inclinação), `CLAUDE.md` (regra de domínio de uma linha)

**Interfaces:**
- Consome: `ParametrosFogo` da Tarefa A1, `arredondarExcel`, `classificarFuro`.
- Produz:
  ```ts
  export function alturaVerticalBruta(furo: Furo, fogo: ParametrosFogo): number; // regra atual da spec 6.2, sem arredondar
  export function alturaVertical(furo: Furo, fogo: ParametrosFogo): number;      // arredondarExcel(bruta, 1)
  export function inclinacaoDoFuro(furo: Furo, fogo: ParametrosFogo): number;    // produção/extra → producao; RC/RB → regularizacao; A → amortecimento
  export function comprimentoPerfurado(furo: Furo, fogo: ParametrosFogo): number; // arredondarExcel(bruta / cos(rad(α)), 1)
  // profundidadeObjetiva(furo, fogo) passa a retornar comprimentoPerfurado (mesmo nome, para não quebrar quem consome)
  // calcularTotais: perfuracaoTotalM = soma dos comprimentos
  // validacao: novos códigos 'inclinacao_alta' (aviso) e 'inclinacao_invalida' (erro)
  export function validarParametros(fogo: ParametrosFogo): Problema[]; // linha 0 = parâmetro do fogo
  ```
  `useCalculos()` passa a incluir `alturas: number[]` (altura vertical arredondada de cada furo) e soma `validarParametros` aos `problemas`.

- [x] **Passo 1: Testes que falham** (gabarito; cota objetiva 302; subfuração de produção 1,0; de amortecimento 0,5)
  - Com os três blocos a 0°, o teste atual do gabarito continua **sem alteração** e passa: `profundidadeObjetiva` = Excel e total 335,6.
  - `comprimentoPerfurado` de um furo com altura bruta exata de 10,9 e produção a 15° → `11.3`.
  - Furo 1 do gabarito com produção a 15° → `11.2`, e `alturaVertical` → `10.9`.
  - A1 com amortecimento a 10° → `11.0`.
  - RC1 com produção a 15° e regularização a 0° → `1.6`; RB1 → `1.4`.
  - Produção 15°, amortecimento 10°, regularização 0° → `calcularTotais(...).perfuracaoTotalM` `toBeCloseTo(346.1, 6)`.
  - `validarParametros`:
    - 30° → `[]`;
    - 30.1° → aviso `inclinacao_alta`;
    - 44.9° → aviso;
    - 45° → erro `inclinacao_invalida`;
    - −1° → erro;
    - a mensagem cita o bloco, ex.: `"Inclinação do bloco Amortecimento (45°) deve ser menor que 45°."`.
  - Conferência (foco de revisão 3): furo com altura bruta de 10,85 e Perf. 11,2, tolerância 0,2 → `ok` com produção a 15° (objetiva 11,2) e `profundo` a 0° (objetiva 10,9).
- [x] **Passo 2:** Rodar → FALHA.
- [x] **Passo 3:** Implementar. `cos` em radianos: `Math.cos(α * Math.PI / 180)`. Atualizar a spec principal (seção 6.2, nota: "comprimento perfurado — ver spec de inclinação") e o `CLAUDE.md` (em "Regras de domínio": "Objetiva = comprimento perfurado = altura vertical bruta ÷ cos(inclinação do bloco), arredondado uma vez; RC/RB usam o bloco Regularização").
- [x] **Passo 4:** Rodar `npm test` → suíte inteira passando.
- [x] **Passo 5:** Commit: `feat(core): comprimento perfurado considera a inclinação por bloco`.

---

### Tarefa A3: Telas — Dados do fogo, Furos e Medição

**Arquivos:**
- Modificar: `src/ui/telas/DadosFogo.tsx`, `src/ui/componentes/GradeFuros.tsx` (ou o equivalente real), `src/ui/telas/Medicao.tsx`
- Teste: `src/ui/telas/DadosFogo.test.tsx`, `src/ui/telas/Furos.test.tsx`, `src/ui/telas/Medicao.test.tsx`

**Interfaces:**
- Consome: `atualizarFogo`, `useCalculos()` com `alturas`, `profundidades` (= comprimento) e `problemas`; `lerNumeroBR`.

- [x] **Passo 1: Testes que falham**
  - DadosFogo:
    - os blocos Produção e Amortecimento ganham o campo "Inclinação (°)", e existe um bloco novo, "Regularização (RC e RB)", com o mesmo campo, todos com 0 por padrão;
    - digitar `12,5` em Produção → `fogo.producao.inclinacao === 12.5`;
    - digitar `abc` → mensagem de erro no campo e o valor no estado continua o anterior;
    - digitar `35` → aviso visível perto do campo.
  - Furos: com o gabarito e produção a 15°, as colunas "Altura vertical", "Incl." e "Comprimento" mostram `10,9`, `15°` e `11,2` na linha do furo 1, e o painel de totais mostra "346,1 m" (com amortecimento a 10° e regularização a 0°).
  - Medição: a coluna "Objetiva" mostra o comprimento (`11,2` no furo 1 com produção a 15°).
- [x] **Passo 2:** Rodar → FALHA.
- [x] **Passo 3:** Implementar. O texto de ajuda dos campos (tooltip) diz: "Ângulo do furo em relação à vertical. 0° = furo vertical." O bloco Regularização fica junto ao bloco Produção, seguindo o layout atual da tela.
- [ ] **Passo 4:** Rodar `npm test` → suíte inteira passando. Verificação manual com `npm run tauri dev`: abrir um `.perf` antigo, conferir 0° nos três blocos e salvar.
- [x] **Passo 5:** Commit: `feat(ui): inclinação por bloco nas telas Dados do fogo, Furos e Medição`.

---

### Tarefa A4: PDFs — Planilha de Medição e Croqui

**Arquivos:**
- Modificar: `src/saidas/pdfMedicao.ts`, `src/saidas/pdfCroqui.ts`
- Teste: `src/saidas/pdfMedicao.test.ts`, `src/saidas/pdfCroqui.test.ts`

**Interfaces:**
- Consome: `alturas` e `profundidades` (comprimento) de `useCalculos()`, que entram nos geradores pelo parâmetro `calc` atual; `fogo.*.inclinacao`.

- [ ] **Passo 1: Testes que falham** (gabarito; produção 15°, amortecimento 10°, regularização 0°)
  - Planilha de Medição:
    - `output()` contém `"Inclinação"`, `"15°"` (bloco Produção), `"10°"` (bloco Amortecimento) e `"0°"` (Regularização);
    - a "Perfuração objetiva (m)" do cabeçalho é `346,1`;
    - a coluna Objetiva do furo 1 é `11,2`.
  - Croqui:
    - o carimbo contém `"Incl. produção 15°"`, `"Incl. regularização 0°"` e `"Incl. amortecimento 10°"`;
    - a tabela de coordenadas tem as colunas `Incl.` e `Comprimento`, e o furo 1 aparece com `15°` e `11,2`;
    - o rótulo de profundidade do furo 1 no desenho é `11,2`.
  - Com os três blocos a 0°, os testes de PDF já existentes continuam passando sem alteração.
- [ ] **Passo 2:** Rodar → FALHA.
- [ ] **Passo 3:** Implementar:
  - Na Planilha de Medição, a linha "Inclinação" entra nos blocos Produção e Amortecimento, e uma linha "Regularização (RC/RB): incl. X°" entra no bloco Produção.
  - No croqui, se a tabela de coordenadas não couber mais em 2 blocos por página, reduzir a fonte da tabela em até 1 pt antes de criar uma página extra.
  - A calibração de rótulos da Tarefa 18 não muda: os rótulos continuam com 1 casa decimal.
- [ ] **Passo 4:** Rodar `npm test` e `npm run test:visual` → passando. Gerar os dois PDFs do gabarito com produção a 15° e conferir visualmente.
- [ ] **Passo 5:** Commit: `feat(saidas): inclinação nos PDFs da Planilha de Medição e do Croqui`.
