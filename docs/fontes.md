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

| Marca | Quente | Série (juntar) | Terra | Fonte |
|---|---|---|---|---|
| DiMarzio | Vermelho | Preto + branco | Verde + malha | Diagrama oficial acima |
| Seymour Duncan | Preto | Branco + vermelho | Verde + malha | [Sweetwater](https://www.sweetwater.com/insync/humbucker-wiring/) e [Premier Guitar](https://www.premierguitar.com/diy/mod-garage/humbucker-wiring-options), por resumo de busca. **Conferir no site da marca** |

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

## Valores dos modelos (fase 4)

| Item | Valor | Fonte |
|---|---|---|
| Treble bleed | 2 nF em paralelo com 100 kΩ | [Blog da Seymour Duncan](https://www.seymourduncan.com/blog/latest-updates/worth-the-treble-a-simple-mod-to-give-you-some-zing), por resumo de busca |
| Potenciômetros com singles | 250 kΩ | [Kit de Strat da StewMac](https://www.stewmac.com/kits-and-projects/standard-wiring-kit-for-stratocaster), por resumo de busca. Selo Aproximado |
| Potenciômetros com humbuckers | 500 kΩ | Uso comum. Selo Aproximado |
| Capacitor de tone | 22 nF | Uso comum. Há kits com 47 nF. Selo Aproximado |

Os modelos Strat, Tele e HSS usam o Alnico Pro II Strat em todas as posições de single, porque é o único single com fonte no catálogo.

Para a fase 6: [Mogami 2524](https://mogamicable.com/category/products/W2524.php), 130 pF/m, e [Canare GS-6](https://canare.co.jp/en/products/cables/index.php?tid=4_016), 160 pF/m. Por resumo de busca; conferir nas páginas.

## Lacunas

| Item | Situação |
|---|---|
| EMG | O manual recusou o acesso (erro 403). Ativos são baixa prioridade |
| Ibanez VLX91 | Sem esquema oficial. Em fórum: 4 polos, 5 posições |
| Malagoli Custom 54 e 84 | Nada encontrado no [site da marca](https://www.malagoli.com.br/esquemas), que usa imagens |
| Chave comum de 5 posições | Contatos deduzidos do diagrama da DiMarzio; falta datasheet |
| Chave de 3 posições e toggle | Contatos pelo uso comum (1, 2, 3 e 1, 1+2, 2); falta datasheet |
| Push-pull de outras marcas | A StewMac avisa que os pinos da CTS ficam em outro lugar no corpo. Falta o datasheet da CTS e da Alpha |
| Ordem dos pinos das chaves | Provisória no desenho. Falta datasheet ou foto da chave do usuário |
| Cores do meio da DiMarzio | O diagrama junta preto e branco, sem dizer qual é de cada bobina |
| Tele | Nenhum captador de Tele com fonte no catálogo |
| Resistência de cada bobina | Humbuckers têm bobinas um pouco diferentes; hoje supomos metade para cada |
