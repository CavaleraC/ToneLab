# Fontes técnicas

Consulta em 16/12/2026. Arquivos marcados com (local) estão em `referencias/manuais/`, fora do git: são de terceiros e não devem ser redistribuídos.

## Potenciômetros: CTS 450G

[Datasheet](https://www.planetz.com/guitar/450G_1-6-10.pdf) de 05/01/2010 (local: `cts-450g.pdf`), lido por completo.

- Valores: 25k, 50k, 100k, 250k, 500k e 1M. Tolerância: ±10% ou ±20%. Potência: 0,25 W a 55 °C.
- Giro mecânico: cerca de 300°. A curva elétrica começa e termina antes dos batentes; ler os pontos no gráfico do datasheet.
- Terminais: 1 = anti-horário, 2 = cursor, 3 = horário.

| Curva CTS | Resistência em 50% do giro |
|---|---|
| Std. D e Spl. D (lineares) | 50% |
| C | 5% |
| A | 10% |
| B | 15% |
| BD | 20% |
| H | 25% |
| J | 30% |

## Ligação HSH: DiMarzio

[Diagrama oficial](https://www.dimarzio.com/media/1608) (local: `dimarzio-hsh-5way.pdf`), 10/2023. Uso restrito pela DiMarzio: só consulta.

- Chave comum de 5 posições, volume e tone de 500k, capacitor de 0,022 µF.
- Posições no diagrama: 1 braço; 2 meio + braço split; 3 meio; 4 ponte split + meio; 5 ponte.
- Humbucker: vermelho vai à chave; verde e malha ao terra; preto + branco juntos no segundo polo, que os aterra nas posições intermediárias.
- Meio com polaridade reversa: branco no terra, preto na chave.
- Outras ligações da marca: [lista RG](https://dimarzio.com/wiring-diagrams/rg-style).

## Cores dos fios de humbucker

[Tabela de cores da Bare Knuckle](https://www.bareknucklepickups.co.uk/upload/support/Humbucker_Colour_Code_Conversion_Chart_1940bd0.pdf), 2008, lida no PDF. N+ é o início da bobina norte, N− o fim dela, S+ o fim da sul e S− o início da sul.

| Marca | N+ | N− | S+ | S− |
|---|---|---|---|---|
| DiMarzio | vermelho | preto | branco | verde |
| Seymour Duncan | preto | branco | vermelho | verde |
| Gibson | vermelho | branco | verde | preto |
| Fender | verde | branco | preto | vermelho |
| Fralin | branco | vermelho | verde | preto |
| Bare Knuckle | vermelho | verde | branco | preto |

A tabela é de terceiros para todas as marcas, menos a Bare Knuckle: selo Aproximado. O vermelho e o verde da DiMarzio também estão no diagrama oficial acima.

**Shield:** é a malha do cabo. No programa, é um pino à parte do humbucker, vai ao terra e não toca nas bobinas. Por isso não muda a leitura nem o som.

## Captadores medidos: Universidade de Illinois

[Planilha UIUC Physics 406](https://courses.physics.illinois.edu/phys406/sp2017/Experimental_Results/Pickup_Data/Guitar_Bass_Pickup_Data.xls) (local: `uiuc-medicoes-captadores.xls`). 338 linhas com dados na aba de guitarra, principalmente Fender e Gibson.

| Captador | Rdc (kΩ) | L a 120 Hz (H) | L a 1 kHz (H) |
|---|---|---|---|
| Seymour Duncan JB, ponte | 16,43 | 8,33 | 9,83 |
| Seymour Duncan '59, braço | 7,27 | 3,91 | 4,44 |
| Seymour Duncan Alnico Pro II Strat | 6,45 | 2,74 | 3,17 |
| DiMarzio Tone Zone, ponte | 16,99 | 8,88 | 10,56 |
| DiMarzio Air Norton, braço | 12,49 | 6,28 | 7,43 |

Não usar a coluna de 10 kHz como valor do modelo: está perto da ressonância e distorce L. Os valores são de uma unidade por modelo.

A Seymour Duncan publica 16,4 kΩ para o JB na [lista de resistências](https://www.seymourduncan.com/?p=5293).

P90: a página do [Vintage P90](https://www.seymourduncan.com/single-product/vintage-p90) informa 9,7 kΩ na ponte e 8 kΩ no braço. Não informa a indutância, que fica em branco no catálogo.

## Modelo elétrico: Manfred Zollner

*Physics of the Electric Guitar*, [capítulos em inglês na GITEC](https://gitec-forum-eng.de/the-book/). Todos os direitos reservados: só consulta.

- 5.9, circuitos equivalentes (local): correntes parasitas modeladas com resistor; 72 kΩ para os ímãs do Jazzmaster.
- 5.15, coleção de dados (local): captadores medidos, com carga de potenciômetros e cabo. Usar na fase 6.

Lidos só em trechos. Ler antes da fase 6.

## Potenciômetro push-pull

[Datasheet Bourns PDB183-GTR](https://www.bourns.com/pdfs/PDB183-GTR.pdf), lido no PDF (revisão 07/25).

| Item | Dado |
|---|---|
| O que é | Uma peça só: potenciômetro de 17 mm com uma chave DPDT no mesmo eixo |
| Pinos | 3 do potenciômetro e 6 da chave, em duas filas de 3 |
| Contatos | Cada polo tem o comum no meio. Abaixado, liga a um vizinho; puxado, ao outro. Abre um antes de fechar o outro |
| Resistências padrão | 10, 25, 50, 100, 250, 300 e 500 kΩ e 1 MΩ, com ±20% (±30% em 1 MΩ) |
| Curso ao puxar | 4,3 mm |

O potenciômetro e a chave não têm ligação elétrica por dentro ([StewMac](https://www.stewmac.com/video-and-ideas/online-resources/learn-about-guitar-pickups-and-electronics-and-wiring/wiring-the-cts-dpdt-push-pull-pot), por resumo). Os nomes A0, A1, A2, B0, B1 e B2 são do Tone Lab: o datasheet não numera os pinos da chave.

## Chave de 24 terminais (Super Switch) e mini toggle

| Peça | Dado | Fonte |
|---|---|---|
| Super Switch | 4 polos com 6 terminais cada: 1 comum e 5 posições | [Premier Guitar](https://www.premierguitar.com/gear/introducing-fenders-5-way-super-switch) |
| Super Switch | Duas filas de 12 pinos, na ordem `C 5 4 3 2 1 \| 5 4 3 2 1 C`. Cada posição fecha um só terminal | [Guitar Wiring Blog](https://guitarwiring.blogspot.com/2011/01/super-switch-connections-5-way-4-pole.html), pelo diagrama. Selo Aproximado |
| Mini toggle on-on | 2 posições, 6 terminais, comum no meio de cada polo. Fecha 2-1 e 5-4 de um lado, 2-3 e 5-6 do outro | C&K 7201, por resumo de busca. Selo Aproximado |

Nomes dos pinos (A0, A1...) são do Tone Lab. O lado que fecha em cada posição da alavanca precisa ser conferido na peça, com o multímetro.

## Capacitores de tone

| Peça | Tipo | Tensão | Tolerância | Fonte |
|---|---|---|---|---|
| Disco de 22 nF | Cerâmico | 100 V | ±20% | Aproximado, como o disco da Fender |
| Disco de 47 nF, Warmoth | Cerâmico | 50 V | não informada | Por resumo de busca |
| Disco de 50 nF, Fender | Cerâmico | 100 V | ±20% | Por resumo de busca |
| Emerson 15, 22 e 47 nF | Papel em óleo | 300 V | ±10% só no de 22 nF | [StewMac](https://www.stewmac.com/electronics/components-and-parts/capacitors-and-resistors/emerson-paper-in-oil-tone-capacitors/); tolerância pela Guitar Center, por resumo de busca |
| DiMarzio EP1022OF, 22 nF | Óleo mineral, sem citar papel | 50 V | ±10% | [DiMarzio](https://dimarzio.com/hardware/capacitors-resistors/oil-filled-capacitor). Selo Fabricante |
| Jupiter Bumblebee, 22 nF | Papel em óleo | 400 V | ±10% | Por resumo de busca |
| Hosco, 22 nF | Papel em óleo | 630 V | ±10% | [Northwest Guitars](https://northwestguitars.co.uk/products/hosco-paper-in-oil-capacitor-cylinder-022uf) |

As cores padrão (cerâmico laranja, papel em óleo azul) são escolha do projeto. Na vida real, variam por marca: na StewMac, o Emerson é verde, amarelo ou vermelho, conforme o valor.

### O material muda o som? (para a fase do som)

Conta nossa, com um humbucker de 16,43 kΩ e 8,33 H, potenciômetros de 500 kΩ, 22 nF e tone no 0. A coluna da direita é quanto muda o ponto onde a diferença é maior.

| O que muda | Diferença |
|---|---|
| Perda do cerâmico, 2,5% (máximo da Vishay para o disco, por resumo de busca) | 0,24 dB |
| Perda do papel em óleo, 1% (suposição) | 0,10 dB |
| Capacitância +10% | 1,08 dB |
| Capacitância −20% | 2,57 dB |
| Capacitância +80%, o pior disco comum | 6,45 dB |

Com o tone no 10, tudo fica abaixo de 0,1 dB. Ou seja: o que se ouve é o valor real do capacitor, não o material. Na fase do som, usar a tolerância; a perda entra como detalhe, com selo Aproximado. A tensão de trabalho não muda o som: o sinal da guitarra fica muito abaixo dela.

## Valores dos modelos (fase 4)

| Item | Valor | Fonte |
|---|---|---|
| Treble bleed | 2 nF em paralelo com 100 kΩ | [Blog da Seymour Duncan](https://www.seymourduncan.com/blog/latest-updates/worth-the-treble-a-simple-mod-to-give-you-some-zing), por resumo de busca |
| Potenciômetros com singles | 250 kΩ | [Kit de Strat da StewMac](https://www.stewmac.com/kits-and-projects/standard-wiring-kit-for-stratocaster), por resumo de busca. Selo Aproximado |
| Potenciômetros com humbuckers | 500 kΩ | Uso comum. Selo Aproximado |
| Capacitor de tone | 22 nF | Uso comum. Há kits com 47 nF. Selo Aproximado |

Os modelos Strat, Tele e HSS usam o Alnico Pro II Strat em todas as posições de single, porque é o único single com fonte no catálogo.

Para a fase 6: [Mogami 2524](https://mogamicable.com/category/products/W2524.php), 130 pF/m, e [Canare GS-6](https://canare.co.jp/en/products/cables/index.php?tid=4_016), 160 pF/m. Por resumo de busca; conferir nas páginas.

## Baixo (fase 4.5a)

| Captador | Valor | Fonte e selo |
|---|---|---|
| Fender Pure Vintage '63 P | 12,0 kΩ; 7,0 H | Fender, por resumo de busca. Aproximado |
| Fender Pure Vintage '74 J, ponte e braço | 8,3 e 7,8 kΩ; 3,7 e 3,2 H | Fender, por resumo de busca. Aproximado |
| Seymour Duncan SPB-1, 2, 3 e 4 | 11,0; 22,9; 11,5 e 13,0 kΩ | [Seymour Duncan](https://www.seymourduncan.com/?p=68667). Fabricante |
| Seymour Duncan SJB-1, ponte e braço | 9,5 e 9,2 kΩ | Lojas, por resumo de busca. Aproximado |
| Seymour Duncan SMB-4A e SMB-4D | 4,18 e 2,6 kΩ por bobina | Lojas, por resumo de busca. Aproximado. Outras lojas dão 1,9 e 1,3 kΩ, compatível com as bobinas em paralelo |
| EMG 35HZ | 8,0 kΩ; 2,65 H; passivo, 4 fios: branco e verde, preto e vermelho | Ficha EMG 0230-0223. Fabricante. O fio vermelho dele não é de bateria |
| Sadowsky soapbar, ponte e braço | 6,9 e 6,1 kΩ | Sadowsky, por resumo de busca. Aproximado |
| Potenciômetros e capacitor | 250 kΩ e 47 nF | Kits de Jazz Bass da StewMac e da Thomann, por resumo de busca. Aproximado |

Suposições: soapbars Sadowsky com dois fios e bobinas em série por dentro; metades do Precision iguais. Aguilar não publica resistência nas páginas lidas. As páginas do SJB-1 e do SMB-4 vieram sem especificações na leitura automática (17/12/2026).

Os desenhos são próprios, sem medida de fabricante. A divisão das cordas no Precision de 5 (3 graves e 2 agudas) é escolha do desenho.

## Violão (fase 4.5b)

| Captador | Valor | Fonte e selo |
|---|---|---|
| Piezo de rastilho genérico | 10 nF | Nenhum fabricante achado publica. Em fóruns: 8 a 25 nF. Aproximado |
| Disco piezo de 27 mm, Murata 7BB-27-4 | 20 nF, ±30%, a 1 kHz | [Ficha técnica da Murata, em cópia na ChipDip](https://static.chipdip.ru/lib/305/DOC004305636.pdf), lida. Fabricante |
| 3 discos iguais, em paralelo | 60 nF | Conta nossa: 3 × 20 nF. Aproximado |
| Fender Cypress, boca simples | 2,3 kΩ | [Fender](https://www.fender.com/en-US/parts/pickups-preamps/cypress-single-coil-acoustic-soundhole-pickup/0992275000.html), por resumo de busca. Aproximado |
| Fender Mesquite, boca humbucker | 1,8 kΩ | [Fender](https://www.fender.com/en-US/parts/pickups-preamps/mesquite-humbucking-acoustic-soundhole-pickup/0992276000.html), por resumo de busca. Aproximado |

As páginas da Fender recusaram a leitura automática (erro 403, 17/12/2026). Suposição: Mesquite com dois fios e bobinas em série por dentro.

No teste, o piezo é uma fonte em série com um capacitor: gera sinal, mas não conduz corrente contínua. Por isso o multímetro não lê nada. A perda de graves em entrada comum de 1 MΩ fica para a fase da curva.

O volume de 250 kΩ do modelo com captador de boca segue o uso comum com singles.

## Preamps (fase 4.6)

Manuais fornecidos pelo usuário, em `referencias/Preamp` (fora do git). Todos os dados são do fabricante.

| Preamp | Alimentação | Fios e controles | Fonte |
|---|---|---|---|
| Aguilar OBP-1 | 18 V | Azul entrada, verde saída, preto terra, vermelho +. Graves 25 kΩ áudio: violeta no 1, laranja no 2, 3 vazio. Agudos 25 kΩ áudio: laranja, branco, cinza | Diagrama OBP-1, página 1 |
| Aguilar OBP-3 | 18 V | Mesmas quatro cores. Três pots de 50 kΩ linear. Chave dos médios: fechada 400 Hz, aberta 800 Hz | Diagrama OBP-3, página 1 |
| EMG BQC | 18 V recomendado, 9 V funciona, máximo 27 V | Branco sinal, vermelho +, preto terra. Entrada 1 MΩ, saída 2 kΩ. Controles montados | Manual 0230-0203K |
| EMG B118 | 9 ou 18 V | Duas entradas, só captador ativo. Balanço montado. Para passivo, o manual indica o B125 | Manual BQC System 0230-0217 |
| EMG B125 | 9 ou 18 V | Duas entradas, captador passivo ou ativo. Balanço montado | Manual BQC-HZ 0230-0215 |

- O negativo da bateria vai ao anel do jack estéreo. O plugue une o anel à manga e liga o preamp.
- Os dois fios laranja do OBP-1 são o mesmo ponto. O valor do volume depende do captador; os modelos usam 250 kΩ, aproximado.
- Os diagramas mostram os potenciômetros por trás. Os números dos terminais não mudam.
- No modo passivo do OBP-1, o preamp continua gastando a bateria com o cabo ligado.
- A Aguilar não diz se a entrada aceita captador ativo: fica "não informado".
- No motor, o preamp usa 1 MΩ na entrada e 2 kΩ na saída, do BQC, só para saber se o sinal passa. Ganho e frequência ficam para a fase do som.

## Captadores ativos (fase 4.7)

Ficha EMG 0230-0127, fornecida pelo usuário, em `referencias/Captadores EMG` (fora do git). Dados do fabricante.

| Captador | Consumo a 9 V | Barras desenhadas na ficha |
|---|---|---|
| EMG 35DC e 35CS | 235 µA | Duas inteiras |
| EMG 35P4, 35P4A e 35P5 | 80 µA | Duas metades deslocadas |
| EMG 35J e 35JA | 80 µA | Uma |

- Em todos: saída de 10 kΩ, máximo de 27 V, volume e tone de 25 kΩ. Branco sinal, preto terra, vermelho +.
- A ficha manda não ligar o fio da ponte das cordas ao terra, pelo risco de choque.
- Ordem no baixo, pelo manual BQC System: captadores, B118, BQC, volume, jack. 18 V é o recomendado com equalizador.
- A ficha não diz quantas bobinas há dentro. O desenho mostra as barras.
- Ativo sem impedância informada usa 10 kΩ no motor, só para saber se o sinal passa.
- Ressonância, saída em volts e ruído estão na ficha e ficam para a fase do som.

## Lacunas

| Item | Situação |
|---|---|
| Ibanez VLX91 | Sem esquema oficial. Em fórum: 4 polos, 5 posições |
| Malagoli Custom 54 e 84 | Nada encontrado no [site da marca](https://www.malagoli.com.br/esquemas), que usa imagens |
| Chave comum de 5 posições | Contatos deduzidos do diagrama da DiMarzio; falta datasheet |
| Chave de 3 posições e toggle | Contatos pelo uso comum (1, 2, 3 e 1, 1+2, 2); falta datasheet |
| Push-pull de outras marcas | A StewMac avisa que os pinos da CTS ficam em outro lugar no corpo. Falta o datasheet da CTS e da Alpha |
| Ordem dos pinos das chaves | Provisória no desenho. Falta datasheet ou foto da chave do usuário |
| Cores por marca | Só a tabela da Bare Knuckle, de 2008. Conferir no site de cada marca |
| Tele | Nenhum captador de Tele com fonte no catálogo |
| Resistência de cada bobina | Humbuckers têm bobinas um pouco diferentes; hoje supomos metade para cada |
