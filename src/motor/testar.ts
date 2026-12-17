/**
 * Motor de teste de uma ligação de instrumento, passivo ou com preamp e captador ativo.
 *
 * 1. Valida o circuito (lança ErroDeCircuito).
 * 2. Junta terminais em nós (fios, contatos da chave, resistência exatamente zero).
 * 3. Faz a análise nodal com a manga como referência: em corrente contínua para a
 *    leitura do multímetro e em 1 kHz (complexa) para o sinal de cada bobina.
 * 4. Gera os diagnósticos. Os do preamp ficam em `preamp.ts`.
 */
import { UniaoBusca, agruparFios, falha, listar, positivo, seletorDe, shieldDe, terminaisDe, todosDoCaptador, variarChaves } from './nos.ts'
import { conferirPreamps, entradasDe, potsDeControle, pecasLigadas, TOLERANCIA, validarPreamp, type Sonda } from './preamp.ts'
import {
  type BobinaTestada,
  type Circuito,
  type Diagnostico,
  type Estado,
  type Peca,
  type ResultadoTeste,
  type Uniao,
} from './tipos.ts'

export { seletorDe, terminaisDe }

const FREQUENCIA = 1000
/** Onde o efeito do tone é medido. Sem indutância no modelo, o extremo agudo dá a maior diferença. */
const AGUDO = 20_000
const GRAVE = 80
/** Diferença relativa a partir da qual girar o tone conta como efeito. */
const MUDANCA = 0.01
const CARGA_AMPLIFICADOR = 1e6
/**
 * Carga da entrada e resistência de saída de um preamp, em ohms. Só levam o sinal de um lado ao
 * outro: não são o valor do modelo usado e não aparecem na tela. A ordem de grandeza é a do EMG BQC.
 */
const ENTRADA_DO_PREAMP = 1e6
const SAIDA_DO_PREAMP = 2000
/** Saída de um captador ativo que não a informa. Mesma regra: só leva o sinal. É a ordem de grandeza da EMG. */
const SAIDA_DO_ATIVO = 10e3
const LIMIAR_ABSOLUTO = 1e-6
const LIMIAR_RELATIVO = 0.01

// ---------------------------------------------------------------- validação

function validar(circuito: Circuito, estado: Estado | undefined): void {
  const jacks = circuito.pecas.filter((p) => p.tipo === 'jack')
  if (jacks.length !== 1) falha(`O circuito precisa ter exatamente um jack (tem ${jacks.length}).`)
  validarPecasEFios(circuito)
  validarEstado(circuito, estado)
}

/** Vale também para um projeto incompleto, ainda sem jack. */
export function validarPecasEFios(circuito: Circuito): void {
  const ids = new Set<string>()
  for (const peca of circuito.pecas) {
    if (ids.has(peca.id)) falha(`Há duas peças com o mesmo id "${peca.id}".`)
    ids.add(peca.id)

    if (peca.tipo === 'captador') {
      const bobinas = new Set<string>()
      if (peca.bobinas.length === 0) falha(`O captador "${peca.nome}" precisa de ao menos uma bobina.`)
      for (const b of peca.bobinas) {
        if (bobinas.has(b.id)) falha(`O captador "${peca.nome}" tem duas bobinas com o id "${b.id}".`)
        bobinas.add(b.id)
        if (peca.ativo) {
          if (b.resistencia !== undefined || b.capacitancia !== undefined) falha(`O captador ativo "${peca.nome}" não tem resistência nem capacitância de bobina.`)
        } else if (b.capacitancia !== undefined) {
          if (!positivo(b.capacitancia)) falha(`A capacitância do piezo "${peca.nome}" deve ser um número maior que zero.`)
        } else if (b.resistencia === undefined || !positivo(b.resistencia)) {
          falha(`A resistência da bobina "${b.nome}" do captador "${peca.nome}" deve ser um número maior que zero.`)
        }
      }
      for (const n of [peca.ativo?.saida, peca.ativo?.tensaoMaxima, peca.ativo?.consumo, peca.ativo?.potenciometro]) {
        if (n !== undefined && !positivo(n)) falha(`Os dados do captador ativo "${peca.nome}" devem ser números maiores que zero.`)
      }
    } else if (peca.tipo === 'potenciometro' || peca.tipo === 'resistor') {
      if (!positivo(peca.resistencia)) falha(`A resistência de "${peca.nome}" deve ser um número maior que zero.`)
    } else if (peca.tipo === 'capacitor') {
      if (!positivo(peca.capacitancia)) falha(`A capacitância de "${peca.nome}" deve ser um número maior que zero.`)
    } else if (peca.tipo === 'bateria') {
      if (peca.tensao !== 9 && peca.tensao !== 18) falha(`A bateria "${peca.nome}" deve ter 9 V ou 18 V.`)
    } else if (peca.tipo === 'preamp') {
      validarPreamp(peca)
    }

    const seletor = seletorDe(peca)
    if (seletor) {
      const terminais = new Set<string>()
      for (const t of seletor.terminais) {
        if (terminais.has(t)) falha(`A chave "${peca.nome}" tem dois terminais com o id "${t}".`)
        terminais.add(t)
      }
      if (seletor.posicoes.length < 1) falha(`A chave "${peca.nome}" precisa de ao menos uma posição.`)
      for (const posicao of seletor.posicoes) {
        for (const contato of posicao.contatos) {
          for (const t of contato) {
            if (!terminais.has(t)) {
              falha(`A posição "${posicao.nome}" da chave "${peca.nome}" usa o terminal "${t}", que não existe.`)
            }
          }
        }
      }
    }
  }

  const terminais = new Set<string>()
  for (const t of circuito.pecas.flatMap(terminaisDe)) {
    if (terminais.has(t)) falha(`Há dois terminais com o mesmo endereço "${t}".`)
    terminais.add(t)
  }
  for (const fio of circuito.fios) {
    for (const t of fio) {
      if (!terminais.has(t)) falha(`Um fio usa o terminal "${t}", que não existe.`)
    }
  }

}

function validarEstado(circuito: Circuito, estado: Estado | undefined): void {
  for (const [id, posicao] of Object.entries(estado?.chaves ?? {})) {
    const peca = circuito.pecas.find((p) => p.id === id)
    const chave = peca && seletorDe(peca)
    if (!chave) falha(`O estado menciona a chave "${id}", que não existe.`)
    if (!Number.isInteger(posicao) || posicao < 1 || posicao > chave.posicoes.length) {
      falha(`A chave "${chave.nome}" tem posições de 1 a ${chave.posicoes.length}; recebeu ${posicao}.`)
    }
  }
  for (const [id, giro] of Object.entries(estado?.giros ?? {})) {
    const pot = circuito.pecas.find((p) => p.id === id)
    if (pot?.tipo !== 'potenciometro') falha(`O estado menciona o potenciômetro "${id}", que não existe.`)
    if (!Number.isFinite(giro) || giro < 0 || giro > 1) {
      falha(`O giro de "${pot.nome}" deve estar entre 0 e 1; recebeu ${giro}.`)
    }
  }
}

// ------------------------------------------------------------------ números complexos

interface Complexo {
  re: number
  im: number
}

const ZERO: Complexo = { re: 0, im: 0 }
const soma = (a: Complexo, b: Complexo): Complexo => ({ re: a.re + b.re, im: a.im + b.im })
const sub = (a: Complexo, b: Complexo): Complexo => ({ re: a.re - b.re, im: a.im - b.im })
const mul = (a: Complexo, b: Complexo): Complexo => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
})
const modulo2 = (a: Complexo) => a.re * a.re + a.im * a.im
const div = (a: Complexo, b: Complexo): Complexo => {
  const d = modulo2(b)
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d }
}

/** Eliminação de Gauss com pivô parcial. `a` é n x n e `b` tem n entradas. */
function resolverSistema(a: Complexo[][], b: Complexo[]): Complexo[] {
  const n = b.length
  for (let col = 0; col < n; col++) {
    let melhor = col
    for (let i = col + 1; i < n; i++) {
      if (modulo2(a[i]![col]!) > modulo2(a[melhor]![col]!)) melhor = i
    }
    ;[a[col], a[melhor]] = [a[melhor]!, a[col]!]
    ;[b[col], b[melhor]] = [b[melhor]!, b[col]!]
    const pivo = a[col]![col]!
    for (let i = col + 1; i < n; i++) {
      const fator = div(a[i]![col]!, pivo)
      if (fator.re === 0 && fator.im === 0) continue
      for (let j = col; j < n; j++) a[i]![j] = sub(a[i]![j]!, mul(fator, a[col]![j]!))
      b[i] = sub(b[i]!, mul(fator, b[col]!))
    }
  }
  const x: Complexo[] = new Array(n)
  for (let i = n - 1; i >= 0; i--) {
    let resto = b[i]!
    for (let j = i + 1; j < n; j++) resto = sub(resto, mul(a[i]![j]!, x[j]!))
    x[i] = div(resto, a[i]![i]!)
  }
  return x
}

// ------------------------------------------------------------------ nós

/** Fração da resistência total entre os terminais 1 e 2. Exata nos extremos. */
function fracaoDoGiro(curva: 'linear' | 'audio10', giro: number): number {
  if (giro <= 0) return 0
  if (giro >= 1) return 1
  return curva === 'linear' ? giro : (Math.pow(81, giro) - 1) / 80
}

interface Elemento {
  a: number
  b: number
  /** Admitância (S). */
  y: Complexo
}

interface Bancada {
  /** Nó (raiz) de cada terminal. */
  no: (terminal: string) => number
  /** Resistências e bobinas: conduzem em corrente contínua. */
  resistivos: Elemento[]
  capacitores: { a: number; b: number; capacitancia: number }[]
  bobinas: {
    captador: string
    bobina: string
    mais: number
    menos: number
    /** Exatamente um dos dois: bobina ou piezo. Nenhum, no captador ativo. */
    resistencia: number | undefined
    capacitancia: number | undefined
  }[]
  ativos: Map<string, { sinal: number; terra: number; saida: number }>
  preamps: { id: string; entradas: number[]; saida: number }[]
}

/** Resolve os nós para um estado: posições das chaves e giros dos potenciômetros. */
function montar(
  circuito: Circuito,
  chaves: Record<string, number>,
  giros: Record<string, number>,
  /** Deixa este potenciômetro de fora, para medir o efeito dele. */
  semPot?: string,
): Bancada {
  const uf = new UniaoBusca()
  const indice = new Map<string, number>()
  for (const peca of circuito.pecas) {
    for (const t of peca.tipo === 'captador' ? [...todosDoCaptador(peca), ...shieldDe(peca)] : terminaisDe(peca)) indice.set(t, uf.criar())
  }
  const idx = (t: string) => indice.get(t)!

  for (const [a, b] of circuito.fios) uf.unir(idx(a), idx(b))

  // Resistências em ohms; as exatamente zero viram o mesmo nó.
  const pendentes: { a: string; b: string; resistencia: number }[] = []
  const comResistencia = (a: string, b: string, resistencia: number) => {
    if (resistencia === 0) uf.unir(idx(a), idx(b))
    else pendentes.push({ a, b, resistencia })
  }

  const bobinasPendentes: { captador: string; bobina: string; mais: string; menos: string; resistencia: number | undefined; capacitancia: number | undefined }[] = []
  const capacitoresPendentes: { a: string; b: string; capacitancia: number }[] = []

  for (const peca of circuito.pecas) {
    const posicao = seletorDe(peca)?.posicoes[(chaves[peca.id] ?? 1) - 1]
    for (const [x, y] of posicao?.contatos ?? []) uf.unir(idx(`${peca.id}.${x}`), idx(`${peca.id}.${y}`))

    if (peca.tipo === 'potenciometro') {
      if (peca.id === semPot) continue
      const f = fracaoDoGiro(peca.curva, giros[peca.id] ?? 1)
      comResistencia(`${peca.id}.1`, `${peca.id}.2`, peca.resistencia * f)
      comResistencia(`${peca.id}.2`, `${peca.id}.3`, peca.resistencia * (1 - f))
    } else if (peca.tipo === 'resistor') {
      comResistencia(`${peca.id}.a`, `${peca.id}.b`, peca.resistencia)
    } else if (peca.tipo === 'capacitor') {
      capacitoresPendentes.push({ a: `${peca.id}.a`, b: `${peca.id}.b`, capacitancia: peca.capacitancia })
    } else if (peca.tipo === 'captador' && peca.ativo) {
      const [mais, menos] = peca.polaridadeInvertida ? ['terra', 'sinal'] : ['sinal', 'terra']
      for (const b of peca.bobinas) {
        bobinasPendentes.push({ captador: peca.id, bobina: b.id, mais: `${peca.id}.${mais}`, menos: `${peca.id}.${menos}`, resistencia: undefined, capacitancia: undefined })
      }
    } else if (peca.tipo === 'captador') {
      if (peca.condutores === 2) {
        peca.bobinas.slice(1).forEach((b, i) => {
          const anterior = `${peca.id}.${peca.bobinas[i]!.id}`
          const esta = `${peca.id}.${b.id}`
          if (peca.internas === 'paralelo') {
            uf.unir(idx(`${anterior}.mais`), idx(`${esta}.mais`))
            uf.unir(idx(`${anterior}.menos`), idx(`${esta}.menos`))
          } else uf.unir(idx(`${anterior}.menos`), idx(`${esta}.mais`))
        })
      }
      const [mais, menos] = peca.polaridadeInvertida ? ['menos', 'mais'] : ['mais', 'menos']
      for (const b of peca.bobinas) {
        bobinasPendentes.push({
          captador: peca.id,
          bobina: b.id,
          mais: `${peca.id}.${b.id}.${mais}`,
          menos: `${peca.id}.${b.id}.${menos}`,
          resistencia: b.resistencia,
          capacitancia: b.capacitancia,
        })
        if (b.capacitancia !== undefined) {
          capacitoresPendentes.push({ a: `${peca.id}.${b.id}.mais`, b: `${peca.id}.${b.id}.menos`, capacitancia: b.capacitancia })
        }
      }
    }
  }

  const no = (t: string) => uf.raiz(idx(t))
  const condutancia = (r: number): Complexo => ({ re: 1 / r, im: 0 })
  return {
    no,
    resistivos: [
      ...pendentes.map((p) => ({ a: no(p.a), b: no(p.b), y: condutancia(p.resistencia) })),
      ...bobinasPendentes.flatMap((p) =>
        p.resistencia === undefined ? [] : [{ a: no(p.mais), b: no(p.menos), y: condutancia(p.resistencia) }],
      ),
    ],
    capacitores: capacitoresPendentes.map((c) => ({ a: no(c.a), b: no(c.b), capacitancia: c.capacitancia })),
    bobinas: bobinasPendentes.map((p) => ({
      captador: p.captador,
      bobina: p.bobina,
      mais: no(p.mais),
      menos: no(p.menos),
      resistencia: p.resistencia,
      capacitancia: p.capacitancia,
    })),
    ativos: new Map(
      circuito.pecas.flatMap((p) =>
        p.tipo === 'captador' && p.ativo ? [[p.id, { sinal: no(`${p.id}.sinal`), terra: no(`${p.id}.terra`), saida: p.ativo.saida ?? SAIDA_DO_ATIVO }] as const] : [],
      ),
    ),
    preamps: circuito.pecas.flatMap((p) =>
      p.tipo === 'preamp' ? [{ id: p.id, entradas: [...new Set(entradasDe(p).map(no))], saida: no(`${p.id}.saida`) }] : [],
    ),
  }
}

/**
 * Análise nodal com `referencia` a 0 V. Só entram os elementos ligados à
 * referência (direta ou indiretamente), então a matriz nunca é singular.
 * Devolve a tensão de cada nó, ou `null` para nó fora do componente da referência.
 */
function analisar(
  elementos: Elemento[],
  referencia: number,
  injecoes: { no: number; corrente: Complexo }[],
  /** Corrente em `para` proporcional à tensão em `de`: a saída de um preamp. */
  fontes: { de: number; para: number; ganho: number }[] = [],
): (no: number) => Complexo | null {
  const uteis = elementos.filter((e) => e.a !== e.b)

  const vizinhos = new Map<number, number[]>()
  const ligar = (x: number, y: number) => {
    if (!vizinhos.has(x)) vizinhos.set(x, [])
    vizinhos.get(x)!.push(y)
  }
  for (const e of uteis) {
    ligar(e.a, e.b)
    ligar(e.b, e.a)
  }

  // Componente conexo da referência.
  const visitados = new Set<number>([referencia])
  const fila = [referencia]
  while (fila.length > 0) {
    const atual = fila.pop()!
    for (const v of vizinhos.get(atual) ?? []) {
      if (!visitados.has(v)) {
        visitados.add(v)
        fila.push(v)
      }
    }
  }

  const incognitas = [...visitados].filter((n) => n !== referencia)
  const posicao = new Map(incognitas.map((n, i) => [n, i]))
  const n = incognitas.length
  const a: Complexo[][] = Array.from({ length: n }, () => Array.from({ length: n }, () => ZERO))
  const b: Complexo[] = Array.from({ length: n }, () => ZERO)

  for (const e of uteis) {
    if (!visitados.has(e.a)) continue
    const i = posicao.get(e.a)
    const j = posicao.get(e.b)
    if (i !== undefined) a[i]![i] = soma(a[i]![i]!, e.y)
    if (j !== undefined) a[j]![j] = soma(a[j]![j]!, e.y)
    if (i !== undefined && j !== undefined) {
      a[i]![j] = sub(a[i]![j]!, e.y)
      a[j]![i] = sub(a[j]![i]!, e.y)
    }
  }
  for (const f of fontes) {
    const i = posicao.get(f.para)
    const j = posicao.get(f.de)
    if (i !== undefined && j !== undefined) a[i]![j] = sub(a[i]![j]!, { re: f.ganho, im: 0 })
  }
  for (const inj of injecoes) {
    const i = posicao.get(inj.no)
    if (i !== undefined) b[i] = soma(b[i]!, inj.corrente)
  }

  const x = resolverSistema(a, b)
  return (no) => {
    if (no === referencia) return ZERO
    const i = posicao.get(no)
    return i === undefined ? null : x[i]!
  }
}

// ------------------------------------------------------------------ medições

interface Ligacoes {
  ponta: string
  manga: string
}

/**
 * Ohmímetro entre dois terminais quaisquer, com a guitarra montada: conta todos
 * os caminhos, como na bancada. `null` se aberto. Não precisa de jack.
 */
export function medirEntre(circuito: Circuito, estado: Estado | undefined, a: string, b: string): number | null {
  validarPecasEFios(circuito)
  validarEstado(circuito, estado)
  const terminais = circuito.pecas.flatMap(terminaisDe)
  for (const t of [a, b]) if (!terminais.includes(t)) falha(`O terminal "${t}" não existe.`)
  return lerMultimetro(montar(circuito, estado?.chaves ?? {}, estado?.giros ?? {}), { ponta: a, manga: b })
}

/** Ohms entre ponta e manga em corrente contínua; `null` se aberto. */
function lerMultimetro(banca: Bancada, lig: Ligacoes): number | null {
  const ponta = banca.no(lig.ponta)
  const manga = banca.no(lig.manga)
  if (ponta === manga) return 0
  const tensao = analisar(banca.resistivos, manga, [{ no: ponta, corrente: { re: 1, im: 0 } }])
  return tensao(ponta)?.re ?? null
}

/** Recebe o id de um preamp ou de um captador ativo. */
type Ligado = (id: string) => boolean

/** Resposta complexa em qualquer nó, pela manga, para cada bobina, com 1 V em uma por vez. */
function medirSinais(banca: Bancada, lig: Ligacoes, frequencia: number, ligado: Ligado): { curto: boolean; em: (no: number) => Complexo }[] {
  const ponta = banca.no(lig.ponta)
  const manga = banca.no(lig.manga)
  const omega = 2 * Math.PI * frequencia

  const elementos: Elemento[] = [
    ...banca.resistivos,
    ...banca.capacitores.map((c) => ({ a: c.a, b: c.b, y: { re: 0, im: omega * c.capacitancia } })),
    { a: ponta, b: manga, y: { re: 1 / CARGA_AMPLIFICADOR, im: 0 } },
  ]
  for (const [id, a] of banca.ativos) if (ligado(id)) elementos.push({ a: a.sinal, b: a.terra, y: { re: 1 / a.saida, im: 0 } })
  // Entrada e saída no mesmo ponto: o preamp não faz nada.
  const preamps = banca.preamps.filter((p) => ligado(p.id) && !p.entradas.includes(p.saida))
  for (const p of preamps) {
    for (const e of p.entradas) elementos.push({ a: e, b: manga, y: { re: 1 / ENTRADA_DO_PREAMP, im: 0 } })
    elementos.push({ a: p.saida, b: manga, y: { re: 1 / SAIDA_DO_PREAMP, im: 0 } })
  }
  const fontes = preamps.flatMap((p) => p.entradas.map((e) => ({ de: e, para: p.saida, ganho: 1 / SAIDA_DO_PREAMP })))

  return banca.bobinas.map((bobina) => {
    if (bobina.mais === bobina.menos) return { curto: true, em: () => ZERO }
    const ativo = banca.ativos.get(bobina.captador)
    if (ativo && !ligado(bobina.captador)) return { curto: false, em: () => ZERO }
    // 1 V em série com a bobina ou com o piezo, trocado pela fonte de corrente equivalente.
    const interna = ativo?.saida ?? bobina.resistencia
    const corrente: Complexo =
      interna !== undefined ? { re: 1 / interna, im: 0 } : { re: 0, im: omega * bobina.capacitancia! }
    const injecoes = [
      { no: bobina.mais, corrente },
      { no: bobina.menos, corrente: sub(ZERO, corrente) },
    ]
    const tensao = analisar(elementos, manga, injecoes, fontes)
    return { curto: false, em: (no) => tensao(no) ?? ZERO }
  })
}

/** Há caminho entre os dois nós por peças e fios, sem passar pela manga. */
function haCaminho(banca: Bancada, lig: Ligacoes, a: number, b: number): boolean {
  const manga = banca.no(lig.manga)
  if (a === manga || b === manga) return false
  const visitados = new Set([a, manga])
  const fila = [a]
  while (fila.length > 0) {
    const atual = fila.pop()!
    if (atual === b) return true
    for (const e of [...banca.resistivos, ...banca.capacitores]) {
      const outro = e.a === atual ? e.b : e.b === atual ? e.a : undefined
      if (outro === undefined || visitados.has(outro)) continue
      visitados.add(outro)
      fila.push(outro)
    }
  }
  return false
}

// ------------------------------------------------------------------ função principal

interface Medida {
  leitura: number | null
  /** A saída de um preamp ou de um captador ativo vai ao jack. */
  ativo: boolean
  /** Módulo e sinal da resposta de cada bobina no jack. */
  respostas: Complexo[]
  bobinas: Omit<BobinaTestada, 'nivel'>[]
  ativas: number[]
  unioes: Record<string, Uniao>
}

type Pot = Extract<Peca, { tipo: 'potenciometro' }>

export function testar(circuito: Circuito, estado?: Estado): ResultadoTeste {
  validar(circuito, estado)

  const jack = circuito.pecas.find((p) => p.tipo === 'jack')!
  const lig: Ligacoes = { ponta: `${jack.id}.ponta`, manga: `${jack.id}.manga` }
  const chaves = estado?.chaves ?? {}
  const giros = estado?.giros ?? {}
  const medir = (g: Record<string, number>, op: Opcoes = {}) =>
    medirTudo(circuito, lig, op.chaves ?? chaves, g, op)

  // Os defeitos são procurados com os preamps ligados: a falta de energia tem aviso próprio.
  const atual = medir(giros)

  // Os defeitos são procurados com volumes e tones abertos. Assim um volume em 0
  // não esconde um erro de ligação, nem é confundido com um.
  const deControle = potsDeControle(circuito, chaves)
  const todos = circuito.pecas.filter((p): p is Pot => p.tipo === 'potenciometro' && !deControle.has(p.id))
  const pots = todos.filter((p) => p.funcao !== 'outro')
  const volumes = pots.filter((p) => p.funcao === 'volume')
  const tones = pots.filter((p) => p.funcao === 'tone')
  const outros = todos.filter((p) => p.funcao === 'outro')
  let abertos: Record<string, number> = { ...giros, ...todosEm(pots, 1) }
  let base = medir(abertos)
  // Um botão `outro` fica onde está, a menos que seja ele quem corta o som.
  if (base.ativas.length === 0 && outros.length > 0) {
    const noMeio = { ...abertos, ...todosEm(outros, 0.5) }
    const teste = medir(noMeio)
    if (teste.ativas.length > 0) [abertos, base] = [noMeio, teste]
  }

  const nomes = circuito.pecas.flatMap((p) =>
    p.tipo === 'captador'
      ? p.bobinas.map((b) => ({ id: `${p.id}.${b.id}`, piezo: b.capacitancia !== undefined, captador: p.id, nome: p.bobinas.length > 1 ? `${p.nome} (${b.nome})` : p.nome }))
      : [],
  )
  const diagnosticos: Diagnostico[] = []
  const avisar = (
    codigo: Diagnostico['codigo'],
    gravidade: Diagnostico['gravidade'],
    mensagem: string,
    alvos: string[],
  ) => diagnosticos.push({ codigo, gravidade, mensagem, alvos })

  const meio = { ...giros, ...todosEm(todos, 0.5) }
  const sondar = (c: Record<string, number>): Sonda => {
    const banca = montar(circuito, c, meio)
    const chega = (ligado: Ligado) => {
      const sinais = medirSinais(banca, lig, FREQUENCIA, ligado)
      return (t: string, de?: 'ativo' | 'passivo') =>
        sinais.some((s, i) =>
          (de === undefined || (de === 'ativo') === banca.ativos.has(banca.bobinas[i]!.captador)) && Math.sqrt(modulo2(s.em(banca.no(t)))) > LIMIAR_ABSOLUTO)
    }
    return { sinal: chega(() => true), sinalDireto: chega((id) => banca.ativos.has(id)), caminho: (a, b) => haCaminho(banca, lig, banca.no(a), banca.no(b)) }
  }
  diagnosticos.push(...conferirPreamps(circuito, jack, chaves, sondar, base.ativo))
  // Estes já dizem por que nada chega ao jack.
  const explicado = diagnosticos.some((d) => d.gravidade === 'erro' && ['preamp-trocado', 'preamp-sem-entrada', 'preamp-sem-saida'].includes(d.codigo))
  if (base.ativo) avisar('ativo-sem-leitura', 'info', `Com ${circuito.pecas.some((p) => p.tipo === 'preamp') ? 'preamp' : 'captador ativo'}, o multímetro no jack não mostra as bobinas. Isso é normal.`, [jack.id])

  // Botão que corta o som: normal, desde que abri-lo traga o som de volta.
  if (atual.ativas.length === 0 && base.ativas.length > 0) {
    const suspeitos = [...volumes.filter((p) => giros[p.id] === 0), ...outros]
    const sozinhos = suspeitos.filter((p) => medir({ ...giros, [p.id]: abertos[p.id] ?? 1 }).ativas.length > 0)
    const alvos = sozinhos.length > 0 ? sozinhos : suspeitos
    if (alvos.length > 0) {
      avisar(
        'volume-fechado',
        'info',
        alvos.every((p) => p.funcao === 'volume')
          ? `Sem som porque o volume está no zero: ${listar(alvos)}.`
          : `Sem som pela posição do botão: ${listar(alvos)}.`,
        alvos.map((p) => p.id),
      )
    }
  }

  // Invertido: ir para o zero traz bobinas que estavam mudas no máximo.
  let invertidos = pots.filter((p) => medir({ ...abertos, [p.id]: 0 }).ativas.length > base.ativas.length)
  if (invertidos.length === 0 && base.ativas.length === 0) {
    // Dois ou mais invertidos escondem um ao outro. Acusa o menor grupo que traz som.
    invertidos =
      grupos(volumes).find((g) => medir({ ...abertos, ...todosEm(g, 0) }).ativas.length > 0) ?? []
  }
  if (invertidos.length > 0) {
    avisar(
      'potenciometro-invertido',
      'erro',
      `Ligado ao contrário, corta o som no máximo: ${listar(invertidos)}. Troque os fios dos terminais 1 e 3.`,
      invertidos.map((p) => p.id),
    )
  }

  if (base.ativas.length === 0 && invertidos.length === 0 && (!explicado || base.leitura === 0)) {
    if (base.leitura === null && !base.ativo) {
      avisar('circuito-aberto', 'erro', 'Circuito aberto: não há caminho entre a ponta e a manga do jack.', [jack.id])
    } else if (base.leitura === 0) {
      avisar('curto-no-jack', 'erro', 'Curto: a ponta do jack está ligada à manga pela fiação.', [jack.id])
    } else {
      avisar('sem-captador', 'erro', nomes.length > 0 && nomes.every((n) => n.piezo) ? 'O piezo não chega ao jack.' : 'Nenhuma bobina chega ao jack.', [...new Set(nomes.map((n) => n.captador))])
    }
  } else if (base.ativas.length > 0 && base.leitura === null && !base.ativo && base.ativas.every((i) => nomes[i]!.piezo)) {
    avisar('piezo-sem-leitura', 'info', 'Piezo: o multímetro não lê nada, e isso é normal. O sinal chega ao jack.', [jack.id])
  } else if (base.ativas.length > 0 && base.leitura === null && !base.ativo) {
    avisar(
      'circuito-aberto',
      'aviso',
      'O multímetro não lê nada porque há um capacitor em série, mas o sinal passa.',
      [jack.id],
    )
  }

  // Com capacitor, o tone nunca zera a resistência lida no jack.
  if (base.leitura !== 0) {
    const semCapacitor = tones.filter((p) => {
      const fechado = medir({ ...abertos, [p.id]: 0 })
      // Antes do preamp, o curto não aparece no jack: só o som some.
      return fechado.leitura === 0 || (base.ativo && base.ativas.length > 0 && fechado.ativas.length === 0)
    })
    if (semCapacitor.length > 0) {
      avisar(
        'tone-sem-capacitor',
        'erro',
        `Corta todo o som no zero: ${listar(semCapacitor)}. Falta o capacitor ou ele está em curto.`,
        semCapacitor.map((p) => p.id),
      )
    }
  }

  const ilhas = agruparFios(circuito)
  const soltos = terminaisSoltos(circuito, ilhas)

  // Volume e tone são julgados em todas as posições das chaves: um captador
  // desligado pela chave deixa o botão dele sem função só naquela posição.
  const cenarios = variarChaves(circuito, chaves)
    .map((c) => ({ chaves: c, aberto: medir(abertos, { chaves: c }) }))
    .filter((c) => c.aberto.ativas.length > 0)

  const naoFecham = volumes.filter((p) => {
    if (invertidos.includes(p)) return false
    let participa = false
    for (const { chaves: c, aberto } of cenarios) {
      const fechado = medir({ ...abertos, [p.id]: 0 }, { chaves: c })
      if (aberto.ativas.some((i) => !fechado.ativas.includes(i))) return false
      const semEle = medir(abertos, { chaves: c, semPot: p.id })
      participa ||= semEle.respostas.some((r, i) => Math.sqrt(modulo2(sub(r, aberto.respostas[i]!))) > 1e-9)
    }
    return participa
  })
  if (naoFecham.length > 0) {
    avisar(
      'volume-nao-fecha',
      'aviso',
      `Não corta o som no zero: ${listar(naoFecham)}. Confira o fio de terra e a saída no terminal do meio.`,
      naoFecham.map((p) => p.id),
    )
  }

  const efeitos = tones
    .filter((p) => !invertidos.includes(p))
    .map((p) => ({ p, efeito: efeitoDoTone(p.id) }))
  const aoContrario = efeitos.filter((e) => e.efeito === 'invertido').map((e) => e.p)
  if (aoContrario.length > 0) {
    avisar(
      'tone-invertido',
      'aviso',
      `Escurece no 10 e abre no zero: ${listar(aoContrario)}. Troque o fio do terminal 3 pelo 1.`,
      aoContrario.map((p) => p.id),
    )
  }
  const semEfeito = efeitos.filter((e) => e.efeito === 'nenhum').map((e) => e.p)
  // Com terminal solto, a causa já está dita.
  if (semEfeito.length > 0 && soltos.length === 0 && cenarios.length > 0) {
    avisar(
      'tone-sem-efeito',
      'aviso',
      `Não muda o som: ${listar(semEfeito)}. O capacitor deve ir do tone ao terra.`,
      semEfeito.map((p) => p.id),
    )
  }

  function efeitoDoTone(id: string): 'normal' | 'invertido' | 'nenhum' {
    const nivel = (c: Record<string, number>, giro: number, frequencia: number) =>
      Math.max(...medir({ ...abertos, [id]: giro }, { chaves: c, frequencia }).respostas.map((r) => Math.sqrt(modulo2(r))))
    let efeito: 'normal' | 'nenhum' = 'nenhum'
    for (const { chaves: c } of cenarios) {
      const agudo = nivel(c, 0, AGUDO) / nivel(c, 1, AGUDO)
      if (agudo > 1 + MUDANCA) return 'invertido'
      const grave = nivel(c, 0, GRAVE) / nivel(c, 1, GRAVE)
      if (agudo < 1 - MUDANCA || Math.abs(grave - 1) > MUDANCA) efeito = 'normal'
    }
    return efeito
  }

  const { bobinas, ativas } = atual.ativas.length > 0 ? atual : base
  const positivas = ativas.filter((i) => bobinas[i]!.polaridade === 1)
  const negativas = ativas.filter((i) => bobinas[i]!.polaridade === -1)
  if (positivas.length > 0 && negativas.length > 0) {
    const empate = positivas.length === negativas.length
    const alvos = empate ? ativas : positivas.length < negativas.length ? positivas : negativas
    const quem = listar(alvos.map((i) => nomes[i]!))
    avisar(
      'fora-de-fase',
      'aviso',
      empate
        ? `Fora de fase entre si: ${quem}. Inverta os dois fios de um dos lados.`
        : `Fora de fase em relação às outras: ${quem}. Inverta os dois fios.`,
      alvos.map((i) => nomes[i]!.id),
    )
  }

  const aterramentos = circuito.pecas.filter((p) => p.tipo === 'ponto' && p.aterramento)
  const naPonta = aterramentos.filter((p) => ilhas(p.id).has(lig.ponta) && !ilhas(p.id).has(lig.manga))
  if (naPonta.length > 0) {
    avisar('jack-invertido', 'erro', 'O terra está na ponta do jack. Troque os dois fios do jack.', [jack.id])
  }

  const doAtivo = circuito.pecas.flatMap((p) => (p.tipo === 'captador' ? [p.ativo] : []))
  const pedido = doAtivo[0]?.potenciometro
  if (pedido !== undefined && doAtivo.every((a) => a?.potenciometro === pedido)) {
    const outroValor = pots.filter((p) => Math.abs(p.resistencia / pedido - 1) > TOLERANCIA)
    if (outroValor.length > 0) {
      avisar('pot-do-ativo', 'aviso', `O captador ativo pede ${(pedido / 1000).toLocaleString('pt-BR')} kΩ: ${listar(outroValor)}.`, outroValor.map((p) => p.id))
    }
  }
  const soltaAsCordas = doAtivo.length > 0 && doAtivo.every((a) => a?.cordasSoltas)
  const ponte = circuito.pecas.filter((p) => soltaAsCordas && p.tipo === 'ponto' && p.formato === 'ponte')
  const noTerra = ponte.filter((p) => ilhas(p.id).has(lig.manga))
  if (noTerra.length > 0) {
    avisar('cordas-no-terra', 'aviso', `As cordas estão no terra: ${listar(noTerra)}. O manual destes captadores manda soltar esse fio, pelo risco de choque.`, noTerra.map((p) => p.id))
  }

  const semManga = aterramentos.filter((p) => !naPonta.includes(p) && !ponte.includes(p) && !ilhas(p.id).has(lig.manga))
  if (semManga.length > 0) {
    avisar('terra-solto', 'aviso', `Não chega à manga do jack: ${listar(semManga)}.`, semManga.map((p) => p.id))
  }

  if (soltos.length > 0) {
    avisar('terminal-solto', 'aviso', `Sem ligação: ${soltos.slice(0, 4).map((s) => s.nome).join('; ')}${soltos.length > 4 ? ` e mais ${soltos.length - 4}` : ''}.`, soltos.map((s) => s.id))
  }

  // O brilho compara com os volumes abertos e o resto como está, para o tone não apagar a cor.
  const semCorte = { ...giros, ...todosEm(volumes, 1), ...todosEm(volumes.filter((p) => invertidos.includes(p)), 0) }
  const cheias = [medir(semCorte), ...(outros.length > 0 ? [0, 0.5, 1].map((g) => medir({ ...semCorte, ...todosEm(outros, g) })) : [])]
  // O que soa de verdade: preamp ou captador ativo sem energia ou sem terra não deixa passar.
  const ligados = pecasLigadas(circuito, jack, chaves)
  const real = medir(giros, { ligado: (id) => ligados.has(id) })
  const modulo = (m: Medida, i: number) => Math.sqrt(modulo2(m.respostas[i]!))
  const nivel = (i: number) => {
    const cheio = Math.max(0, ...cheias.filter((m) => m.ativas.includes(i)).map((m) => modulo(m, i)))
    if (cheio === 0) return real.ativas.includes(i) ? 1 : 0
    return real.bobinas[i]!.situacao === 'curto' ? 0 : Math.min(1, modulo(real, i) / cheio)
  }
  return {
    leitura: atual.leitura,
    ativo: base.ativo,
    bobinas: real.bobinas.map((b, i) => ({ ...b, nivel: nivel(i) })),
    unioes: cheias[0]!.unioes,
    diagnosticos,
  }
}

/** Série ou paralelo, pelos nós das duas bobinas de cada captador. Só com as duas soando. */
function unirBobinas(banca: Bancada, lig: Ligacoes, ativas: number[]): Record<string, Uniao> {
  const unioes: Record<string, Uniao> = {}
  const elementos = [...banca.resistivos, ...banca.capacitores].filter((e) => e.a !== e.b)
  const jack = [banca.no(lig.ponta), banca.no(lig.manga)]
  for (const id of new Set(banca.bobinas.map((b) => b.captador))) {
    const par = banca.bobinas.flatMap((b, i) => (b.captador === id ? [{ ...b, i }] : []))
    if (banca.ativos.has(id) || par.length !== 2 || !par.every((b) => ativas.includes(b.i))) continue
    const [x, y] = par as [(typeof par)[0], (typeof par)[0]]
    const comuns = [x.mais, x.menos].filter((n) => n === y.mais || n === y.menos)
    if (comuns.length === 2) unioes[id] = 'paralelo'
    // Em série, nada mais se liga à emenda: toda a corrente de uma passa pela outra.
    else if (comuns.length === 1 && !jack.includes(comuns[0]!) && elementos.filter((e) => e.a === comuns[0] || e.b === comuns[0]).length === 2) {
      unioes[id] = 'serie'
    }
  }
  return unioes
}

interface Opcoes {
  chaves?: Record<string, number>
  semPot?: string
  frequencia?: number
  /** Ausente: todos os preamps e captadores ativos funcionam. */
  ligado?: Ligado
}

const todosEm = (pots: Pot[], giro: number) => Object.fromEntries(pots.map((p) => [p.id, giro]))

/** Todos os grupos de 2 ou mais, do menor para o maior. Acima de 6, só o conjunto inteiro. */
function grupos(pots: Pot[]): Pot[][] {
  if (pots.length > 6) return [pots]
  return Array.from({ length: 2 ** pots.length }, (_, mascara) => pots.filter((_, i) => mascara & (1 << i)))
    .filter((g) => g.length > 1)
    .sort((a, b) => a.length - b.length)
}

function medirTudo(
  circuito: Circuito,
  lig: Ligacoes,
  chaves: Record<string, number>,
  giros: Record<string, number>,
  { semPot, frequencia = FREQUENCIA, ligado = () => true }: Opcoes,
): Medida {
  const banca = montar(circuito, chaves, giros, semPot)
  const ponta = banca.no(lig.ponta)
  const sinais = medirSinais(banca, lig, frequencia, ligado).map((s) => ({ curto: s.curto, resposta: s.em(ponta) }))
  const modulos = sinais.map((s) => Math.sqrt(modulo2(s.resposta)))
  const minimo = LIMIAR_RELATIVO * Math.max(0, ...modulos)
  const bobinas = sinais.map(({ curto, resposta }, i): Medida['bobinas'][number] => {
    const { captador, bobina } = banca.bobinas[i]!
    if (curto) return { captador, bobina, situacao: 'curto', polaridade: 0 }
    if (modulos[i]! > LIMIAR_ABSOLUTO && modulos[i]! >= minimo) {
      return { captador, bobina, situacao: 'ativa', polaridade: resposta.re < 0 ? -1 : 1 }
    }
    return { captador, bobina, situacao: 'sem-sinal', polaridade: 0 }
  })
  const ativas = bobinas.flatMap((b, i) => (b.situacao === 'ativa' ? [i] : []))
  const ativo = [...banca.preamps.map((p) => p.saida), ...[...banca.ativos.values()].map((a) => a.sinal)].some((s) => haCaminho(banca, lig, s, ponta))
  return {
    leitura: ativo ? null : lerMultimetro(banca, lig),
    ativo,
    respostas: sinais.map((s) => s.resposta),
    bobinas,
    ativas,
    unioes: unirBobinas(banca, lig, ativas),
  }
}

/**
 * Terminal solto: seus fios não chegam a nenhuma outra peça. Pontos de emenda não
 * contam como peça, nem o shield, nem o outro terminal da mesma bobina. Um potenciômetro pode
 * ter um terminal livre, mas não dois.
 */
function terminaisSoltos(
  circuito: Circuito,
  ilhas: (terminal: string) => Set<string>,
): { id: string; nome: string }[] {
  const pontos = new Set(circuito.pecas.flatMap((p) => (p.tipo === 'ponto' ? [p.id] : p.tipo === 'captador' ? shieldDe(p) : [])))
  const isolado = (t: string, proprios: string[]) =>
    [...ilhas(t)].every((x) => x === t || pontos.has(x) || proprios.includes(x))

  return circuito.pecas.flatMap((p) => {
    // O terra e o + têm avisos próprios.
    if (p.tipo === 'captador' && p.ativo) return isolado(`${p.id}.sinal`, []) ? [{ id: `${p.id}.sinal`, nome: `${p.nome}, sinal` }] : []
    if (p.tipo === 'captador' && p.condutores === 2) {
      const par = terminaisDe(p).filter((t) => !pontos.has(t))
      return par.filter((t) => isolado(t, par)).map((id) => ({ id, nome: `${p.nome} ${id.endsWith('.mais') ? '+' : '−'}` }))
    }
    if (p.tipo === 'captador') {
      return p.bobinas.flatMap((b) => {
        const par = [`${p.id}.${b.id}.mais`, `${p.id}.${b.id}.menos`]
        const nome = p.bobinas.length > 1 ? `${p.nome} (${b.nome})` : p.nome
        return par.filter((t) => isolado(t, par)).map((id) => ({ id, nome: `${nome} ${id.endsWith('.mais') ? '+' : '−'}` }))
      })
    }
    // O preamp tem avisos próprios para cada fio.
    if (p.tipo === 'chave' || p.tipo === 'ponto' || p.tipo === 'preamp') return []
    // Pinos da chave do push-pull podem sobrar, como os de qualquer chave.
    const proprios = p.tipo === 'potenciometro' ? ['1', '2', '3'].map((n) => `${p.id}.${n}`) : terminaisDe(p)
    // O anel só serve para a bateria.
    const livres = proprios.filter((t) => isolado(t, []) && !(p.tipo === 'jack' && t.endsWith('.anel')))
    if (p.tipo === 'potenciometro' && livres.length < 2) return []
    return livres.map((id) => ({ id, nome: `${p.nome}, terminal ${id.split('.').at(-1)}` }))
  })
}
