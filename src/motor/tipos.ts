/**
 * Contratos do motor de ligação. Nada aqui depende da interface.
 * Resistências em ohms, capacitâncias em farads.
 */

export type Selo = 'Fabricante' | 'Medido' | 'Seu' | 'Aproximado'

/** Todo valor elétrico diz de onde veio. */
export interface Origem {
  selo: Selo
  fonte: string
}

/** Valor elétrico opcional, com a própria origem. */
export interface Valor {
  valor: number
  origem: Origem
}

/**
 * Endereço de um terminal.
 *
 * | Peça          | Terminais                                            |
 * |---------------|------------------------------------------------------|
 * | captador      | `<id>.<bobina>.mais` e `<id>.<bobina>.menos`         |
 * |               | com 2 condutores, só o primeiro `mais` e o último `menos` |
 * |               | humbucker: também `<id>.shield`, salvo `semShield`   |
 * |               | ativo: só `<id>.sinal`, `<id>.terra` e `<id>.mais` (da bateria) |
 * | potenciometro | `<id>.1` (anti-horário), `<id>.2` (cursor), `<id>.3` |
 * |               | com push-pull, também os terminais da chave: `<id>.A0` |
 * | chave         | `<id>.<terminal>`                                    |
 * | capacitor     | `<id>.a` e `<id>.b`                                  |
 * | resistor      | `<id>.a` e `<id>.b`                                  |
 * | jack          | `<id>.ponta` e `<id>.manga`; no estéreo, também `<id>.anel` |
 * | bateria       | `<id>.mais` e `<id>.menos`                           |
 * | preamp        | `<id>.entrada` (ou `entrada1` e `entrada2`), `<id>.saida`, |
 * |               | `<id>.terra`, `<id>.mais` e `<id>.<controle>.<fio>`  |
 * | ponto         | `<id>` (carcaça, emenda, aterramento)                |
 */
export type Terminal = string

/** No humbucker, a primeira bobina é a norte e a segunda, a sul. */
export interface BobinaMagnetica {
  id: string
  nome: string
  /** Resistência em corrente contínua. */
  resistencia: number
  capacitancia?: undefined
}

/** Cristal: gera sinal como uma bobina, mas em série com um capacitor. Não conduz corrente contínua. */
export interface ElementoPiezo {
  id: string
  nome: string
  capacitancia: number
  resistencia?: undefined
}

/** Bobina de captador ativo: o amplificador de dentro a esconde, e o multímetro não a lê. */
export interface BobinaDeAtivo {
  id: string
  nome: string
  resistencia?: undefined
  capacitancia?: undefined
}

export type Bobina = BobinaMagnetica | ElementoPiezo | BobinaDeAtivo

/** O que o manual de um captador ativo informa. Ausente: não informado, e não é conferido. */
export interface DadosDoAtivo {
  /** Impedância de saída, em ohms. */
  saida?: number
  /** Volts. */
  tensaoMaxima?: number
  /** Amperes. */
  consumo?: number
  /** Volume e tone que ele pede, em ohms. */
  potenciometro?: number
  /** O manual manda não ligar as cordas ao terra. */
  cordasSoltas?: true
  /** Barras sob a capa, quando diferem do formato: uma só, ou cada uma em metade das cordas, como no Precision. */
  barras?: 'uma' | 'divididas'
}

/**
 * Os terminais `mais` e `menos` seguem o SINAL, já contando enrolamento e ímã:
 * bobinas ligadas no mesmo sentido somam. Trocar os dois fios inverte a fase.
 */
export interface Captador {
  tipo: 'captador'
  id: string
  nome: string
  bobinas: Bobina[]
  /** Tem amplificador dentro e precisa de bateria. */
  ativo?: DadosDoAtivo
  /** Origem da resistência; no piezo, da capacitância; no ativo, dos dados dele. */
  origem: Origem
  marca?: string
  /** Nome do produto, no catálogo ou no cadastro. Não muda com o nome dado à peça. */
  modelo?: string
  /** Só muda o desenho. Ausente: deduzido das bobinas. */
  formato?: 'p90' | 'precision' | 'jazz' | 'musicman' | 'soapbar' | 'rastilho' | 'contato' | 'contato3' | 'boca' | 'boca-hum'
  /** Número de cordas, só para o desenho. Ausente: o comum do instrumento. */
  cordas?: number
  /** 2: bobinas unidas por dentro, sem acesso à emenda. Não faz split. */
  condutores?: 2
  /** Só com 2 condutores: como as bobinas se juntam por dentro. Ausente: em série. */
  internas?: 'paralelo'
  /** Duas bobinas, mas sem a malha do cabo, como no Precision. */
  semShield?: true
  /** O sinal sai trocado em relação aos rótulos + e −. Não é o caso do RWRP, que já sai em fase. */
  polaridadeInvertida?: boolean
  /** Henries, com todas as bobinas em série. */
  indutancia?: Valor
  /** Farads, com todas as bobinas em série. No piezo fica vazia: o valor está no elemento. */
  capacitancia?: Valor
  /** Cor do fio de cada terminal, sem o id do captador: `a.mais`. */
  cores?: Record<string, string>
  observacao?: string
}

export type CurvaPot = 'linear' | 'audio10'

/** Contatos de uma chave, seja ela uma peça ou parte de um potenciômetro. */
export interface Contatos {
  terminais: string[]
  /** Índice 0 = posição 1. Cada contato une dois terminais da própria chave. */
  posicoes: { nome: string; contatos: [string, string][] }[]
}

export interface Potenciometro {
  tipo: 'potenciometro'
  id: string
  nome: string
  resistencia: number
  curva: CurvaPot
  /** Define o que se espera do botão. `outro` (blend etc.) não é verificado. */
  funcao: 'volume' | 'tone' | 'outro'
  /** Origem da resistência. */
  origem: Origem
  origemCurva: Origem
  /**
   * Chave acionada ao puxar o mesmo eixo. Posição 1 = abaixado, 2 = puxado.
   * Não tem ligação elétrica com a resistência: só os fios as unem.
   */
  pushPull?: Contatos & { origem: Origem }
}

/** Serve para blade, toggle e superswitch: muda só a tabela. */
export interface Chave extends Contatos {
  tipo: 'chave'
  id: string
  nome: string
  /**
   * Muda o desenho. Ausente: deduzido dos terminais. `mini` não comanda a barra de posições
   * se houver outra chave. `push-pull` só em projetos antigos, sem o potenciômetro.
   */
  formato?: 'lamina' | 'super' | 'toggle' | 'mini' | 'push-pull'
  /** De onde veio a tabela de contatos. */
  origem?: Origem
}

/** O que muda de posição: uma chave ou a parte push-pull de um potenciômetro. */
export type Seletor = Contatos & { id: string; nome: string }

export type Dieletrico = 'ceramico' | 'papel-oleo'

export interface Capacitor {
  tipo: 'capacitor'
  id: string
  nome: string
  capacitancia: number
  origem: Origem
  /** Ausente: tipo não informado, como em projetos antigos. */
  dieletrico?: Dieletrico
  /** Volts. Só para registro: não entra no teste. */
  tensao?: Valor
  /** Em %, para menos e para mais. Só para registro: não entra no teste. */
  tolerancia?: { menos: number; mais: number; origem: Origem }
  /** Cor do corpo. Ausente: a padrão do tipo. */
  cor?: string
}

export interface Resistor {
  tipo: 'resistor'
  id: string
  nome: string
  resistencia: number
  origem: Origem
}

export interface Jack {
  tipo: 'jack'
  id: string
  nome: string
  /** Tem também o anel. O plugue mono, ao entrar, une o anel à manga: é o que liga a bateria. */
  estereo?: true
}

/** 18 V = duas de 9 V em série, numa peça só. */
export type Tensao = 9 | 18

export interface Bateria {
  tipo: 'bateria'
  id: string
  nome: string
  tensao: Tensao
  origem: Origem
}

/** Um botão ou chave do preamp. O efeito no som não é simulado. */
export interface ControleDePreamp {
  id: string
  nome: string
  /** `placa`: já vem montado, sem fios. `pot` e `chave`: a pessoa solda os fios. */
  tipo: 'placa' | 'pot' | 'chave'
  /**
   * Ponta de cada fio. No `pot`, o terminal do potenciômetro em que ele vai: dois ou três de
   * `1`, `2` e `3`. Na `chave`, os pares que ela une: `a1` e `a2`, e talvez `b1` e `b2`.
   */
  fios: string[]
  /** Potenciômetro que o manual pede. Ausente: não informado, e não é conferido. */
  resistencia?: number
  curva?: CurvaPot
  /** O manual aceita deixar os fios deste controle soltos. */
  opcional?: true
}

/**
 * Caixa preta: o teste conhece a função de cada fio, nunca o circuito de dentro. O que está
 * aqui vem do manual ou da pessoa, e o teste confia nisso.
 */
export interface Preamp {
  tipo: 'preamp'
  id: string
  nome: string
  marca?: string
  /** Nome do produto, no catálogo ou no cadastro. */
  modelo?: string
  entradas: 1 | 2
  /** Tensões que ele aceita. Vazio: não informado, e não é conferido. */
  tensoes: Tensao[]
  /** Captador que a entrada aceita. Ausente: não informado. */
  aceita?: 'passivo' | 'ativo' | 'ambos'
  controles: ControleDePreamp[]
  /** Fios que são o mesmo ponto por dentro e podem ser trocados entre si, sem o id do preamp. */
  iguais?: [string, string][]
  /** Cor de cada fio, sem o id do preamp. Com listra: `verde/laranja`. */
  cores?: Record<string, string>
  origem: Origem
  observacao?: string
}

export interface Ponto {
  tipo: 'ponto'
  id: string
  nome: string
  /** Carcaças, ponte e blindagem: deve ir à manga do jack. */
  aterramento?: boolean
  /** Só muda o desenho: a ponte, por onde as cordas vão ao terra. */
  formato?: 'ponte'
  /** Só na ponte, e só para o desenho. Ausente: 6. */
  cordas?: number
}

export type Peca = Captador | Potenciometro | Chave | Capacitor | Resistor | Jack | Ponto | Bateria | Preamp

export interface Circuito {
  /** Exatamente um jack. */
  pecas: Peca[]
  fios: [Terminal, Terminal][]
}

/** O que a pessoa mexe. Ausente: chave na posição 1, potenciômetro todo aberto. */
export interface Estado {
  /** Posição de cada chave ou push-pull, a partir de 1. */
  chaves?: Record<string, number>
  /** Giro de cada potenciômetro, de 0 (anti-horário) a 1 (horário). */
  giros?: Record<string, number>
}

export interface BobinaTestada {
  captador: string
  bobina: string
  /**
   * - `ativa`: o sinal chega ao jack (verde).
   * - `curto`: os dois terminais estão juntos. É o normal de um split.
   * - `sem-sinal`: não há caminho útil até o jack.
   */
  situacao: 'ativa' | 'curto' | 'sem-sinal'
  /** 1 ou -1 se ativa; 0 se não. Sinais opostos entre ativas = fora de fase. */
  polaridade: 1 | -1 | 0
  /**
   * Quanto do sinal dela chega ao jack, de 0 a 1, em amplitude. 1 = o mesmo que com
   * os volumes abertos. Cai junto com o giro, sem salto.
   */
  nivel: number
}

export type Uniao = 'serie' | 'paralelo'

/** Fora `volume-fechado`, tudo é avaliado com volumes e tones abertos. */
export type CodigoDiagnostico =
  /** Sem som só pela posição de um volume, ou de um botão `outro`. Não é defeito. */
  | 'volume-fechado'
  /** O potenciômetro corta o som no máximo em vez de no zero. */
  | 'potenciometro-invertido'
  /** O multímetro não lê nada. É aviso, e não erro, se um capacitor em série deixa o sinal passar. */
  | 'circuito-aberto'
  /** O multímetro não lê nada porque só há piezo. É o normal, não um defeito. */
  | 'piezo-sem-leitura'
  /** Ponta e manga unidas pela fiação. */
  | 'curto-no-jack'
  /** Há leitura no jack, mas nenhuma bobina chega a ele. */
  | 'sem-captador'
  /** O tone zera a saída: capacitor ausente ou em curto. */
  | 'tone-sem-capacitor'
  /** O tone escurece no 10 e abre no zero. */
  | 'tone-invertido'
  /** Girar o tone não muda nada, em nenhuma posição das chaves. */
  | 'tone-sem-efeito'
  /** O volume participa da ligação, mas não cala nenhuma bobina, em nenhuma posição das chaves. */
  | 'volume-nao-fecha'
  /** Bobinas ativas com polaridades opostas. Alvos: as que são minoria, ou todas se empatar. */
  | 'fora-de-fase'
  /** O aterramento está na ponta do jack: o sinal sai, mas a carcaça vira antena. */
  | 'jack-invertido'
  /** Um aterramento que os fios não levam à manga do jack. */
  | 'terra-solto'
  /** Terminal cujos fios não chegam a nenhuma outra peça. */
  | 'terminal-solto'
  /** O sinal sai de um preamp ou de um captador ativo: o multímetro não vê as bobinas. É o normal. */
  | 'ativo-sem-leitura'
  /** A bateria não chega ao + e ao terra do preamp ou do captador ativo. */
  | 'sem-energia'
  /** O terra do preamp ou do captador ativo não chega à manga do jack. */
  | 'sem-terra'
  /** O preamp recebe a tensão ao contrário. */
  | 'bateria-invertida'
  /** Os polos da bateria estão unidos, ou duas baterias brigam entre si. */
  | 'bateria-em-curto'
  /** O preamp segue ligado sem o plugue no jack. */
  | 'bateria-sempre-ligada'
  /** A tensão não é uma das que o preamp aceita. */
  | 'tensao-errada'
  /** O captador chega à saída, e a entrada vai ao jack. */
  | 'preamp-trocado'
  /** Entrada e saída no mesmo ponto. */
  | 'preamp-unido'
  /** Nenhum captador chega a uma entrada, em nenhuma posição das chaves. Aviso, se a outra recebe. */
  | 'preamp-sem-entrada'
  /** A saída não chega ao jack, em nenhuma posição das chaves. */
  | 'preamp-sem-saida'
  /** O preamp não aceita esse captador: pede ativo e recebe passivo, ou o contrário. */
  | 'captador-incompativel'
  /** Volume ou tone de valor diferente do que o captador ativo pede. */
  | 'pot-do-ativo'
  /** As cordas estão no terra, e todos os captadores pedem que não. */
  | 'cordas-no-terra'
  /** Falta ligar fio de um controle. */
  | 'controle-solto'
  /** Fio de controle fora do terminal cadastrado, ou unido a outro fio do preamp. */
  | 'controle-errado'
  /** Fios dos terminais 1 e 3 trocados: funciona, mas gira ao contrário. */
  | 'controle-invertido'
  /** O potenciômetro não é o que o manual pede. */
  | 'controle-valor'

export interface Diagnostico {
  codigo: CodigoDiagnostico
  gravidade: 'erro' | 'aviso' | 'info'
  /** Frase curta em português, pronta para a tela. */
  mensagem: string
  /** Peças ou terminais envolvidos, para destacar no desenho. */
  alvos: string[]
}

export interface ResultadoTeste {
  /** Ohms entre ponta e manga, como no multímetro. `null` = circuito aberto ou `ativo`. */
  leitura: number | null
  /** A saída de um preamp vai ao jack: não há leitura dos captadores. */
  ativo: boolean
  /** Todas as bobinas do circuito, na ordem das peças. */
  bobinas: BobinaTestada[]
  /**
   * Como estão unidas as duas bobinas de cada captador, com os volumes abertos. Ausente:
   * uma bobina só, alguma delas apagada, ou uma união que não é nem uma coisa nem outra.
   */
  unioes: Record<string, Uniao>
  diagnosticos: Diagnostico[]
}

/** Circuito malformado: terminal inexistente, id repetido, valor inválido, jack ausente. */
export class ErroDeCircuito extends Error {
  override name = 'ErroDeCircuito'
}
