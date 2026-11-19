# Checklist de release (teste manual do instalador)

Faça numa máquina Windows limpa (ou máquina virtual), com o instalador baixado do **rascunho** da release. Marque cada item. Se algum falhar, não publique a release.

## Instalação

- [ ] O instalador abre. Se aparecer "O Windows protegeu o computador", **Mais informações** e **Executar assim mesmo** funcionam.
- [ ] A instalação termina sem pedir senha de administrador.
- [ ] O PerfMine aparece no menu Iniciar e abre com o ícone novo (perfuratriz sobre bloco de laterita) na janela e na barra de tarefas.
- [ ] A janela abre em 1280 x 800 e as fontes carregam (títulos em pixel, dados legíveis).

## Arquivos .perf

- [ ] Dois cliques num arquivo `.perf` (por exemplo o gabarito do fogo 1234) abrem o PerfMine já com o fogo carregado.
- [ ] **Ctrl+S** salva e o asterisco do botão Salvar some. Fechar com alterações pede confirmação.
- [ ] **Abrir fogo…** e a lista de fogos recentes funcionam.

## Dados e furos

- [ ] No fogo novo, preencher a fase 1-1 e ir para 1-2.
- [ ] Copiar colunas Furo, Norte, Leste e Cota do Excel e colar com Ctrl+V. Os furos aparecem com tipo e profundidade.
- [ ] No gabarito, o total é 335,6 m para 34 furos com 0° nos três blocos.
- [ ] **Importar CSV/Excel** lê um CSV e um XLSX.
- [ ] Digitar `1.250` numa célula (ou num campo da fase 1-1) é **recusado** com a mensagem `"1.250" é ambíguo: escreva 1250 ou 1,25.`, e `1.250,00` e `311,45` continuam aceitos.

## Mapa

- [ ] O mapa mostra furos e polígono. Zoom, arraste e vértices do polígono funcionam.
- [ ] **Carregar imagem…** com um **GeoTIFF real** em SIRGAS 2000 / UTM do mesmo fuso alinha sozinho.
- [ ] Um GeoTIFF em outro EPSG mostra o alerta e não sobrepõe a imagem.
- [ ] Um GeoTIFF em **WGS 84 / UTM** do mesmo fuso do fogo (EPSG 32720, 32721 ou 32722) é aceito, com o aviso "A imagem está em WGS 84 / UTM ...", e a imagem é sobreposta.
- [ ] Um **ortomosaico real grande (mais de 200 MB)** abre sem travar a janela, aparece alinhado e o croqui sai com ele de fundo.
- [ ] Uma foto JPG ou PNG com 3 pontos de controle mostra o RMS.

## Medição e PDFs

- [ ] Digitar Perf. e Desmonte na fase 1-4. Os status e as cores com letra aparecem.
- [ ] Na fase 1-5, **Salvar PDF da Medição** e **Salvar PDF do Croqui** geram os arquivos.
- [ ] **Imprimir uma página de cada PDF** numa impressora real: preto e branco, A4, norte para cima, rótulos legíveis a 40 cm.

## Preferências

- [ ] O botão de som (mudo) e o tema escuro mantêm a escolha depois de fechar e abrir o programa.

## Desinstalar

- [ ] Desinstalar pelo Windows (Configurações, Aplicativos) remove o programa e não apaga os arquivos `.perf`.

Depois de tudo marcado, publique o rascunho da release no GitHub.
