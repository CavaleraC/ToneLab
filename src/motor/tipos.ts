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
 * | potenciometro | `<id>.1` (anti-horário), `<id>.2` (cursor), `<id>.3` |
 * |               | com push-pull, também os terminais da chave: `<id>.A0` |
 * | chave         | `<id>.<terminal>`                                    |
 * | capacitor     | `<id>.a` e `<id>.b`                                  |
 * | resistor      | `<id>.a` e `<id>.b`                                  |
 * | jack          | `<id>.ponta` e `<id>.manga`                          |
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

export type Bobina = BobinaMagnetica | ElementoPiezo

/**
 * Os terminais `mais` e `menos` seguem o SINAL, já contando enrolamento e ímã:
 * bobinas ligadas no mesmo sentido somam. Trocar os dois fios inverte a fase.
 */
export interface Captador {
  tipo: 'captador'
  id: string
  nome: string
  bobinas: Bobina[]
  /** Origem da resistência ou, no piezo, da capacitância. */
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

export type Peca = Captador | Potenciometro | Chave | Capacitor | Resistor | Jack | Ponto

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

export interface Diagnostico {
  codigo: CodigoDiagnostico
  gravidade: 'erro' | 'aviso' | 'info'
  /** Frase curta em português, pronta para a tela. */
  mensagem: string
  /** Peças ou terminais envolvidos, para destacar no desenho. */
  alvos: string[]
}

export interface ResultadoTeste {
  /** Ohms entre ponta e manga, como no multímetro. `null` = circuito aberto. */
  leitura: number | null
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
