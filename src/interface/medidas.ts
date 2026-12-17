import { terminaisDe } from '../motor/testar.ts'
import type { Chave, Contatos, Peca, Preamp } from '../motor/tipos.ts'
import type { Projeto } from '../projeto/esquema.ts'
import { pecaDoTerminal } from '../projeto/editar.ts'
import { rotear, type Caixa, type Ponto } from './rotas.ts'

export interface Lugar {
  terminal: string
  /** Furo do pino, onde o fio é soldado. */
  x: number
  y: number
  rotulo: string
  /** Espaço para vários fios lado a lado. */
  largura: number
  /** Pino na borda de cima, com o fio para o alto. */
  acima?: true
}

export interface Medidas {
  w: number
  h: number
  /** Altura em que os pinos saem do corpo. */
  base: number
  /** Altura do nome da peça, quando não fica no topo. */
  nome?: number
  lugares: Lugar[]
}

/** Do corpo até o furo, e até a ponta do pino. */
export const FURO = 20
export const PINO = 28

/** Super Switch: duas placas, cada uma com uma fila de pinos, e a alavanca entre elas. */
export const SUPER = { topo: PINO + 2, placa: 48, metal: 74, base: 190 }

export const comum = (t: string) => t.endsWith('0')
const polo = (t: string) => t.slice(0, -1)

/** Projetos antigos não dizem o formato: um polo com duas vias só pode ser um toggle. */
export const formatoDaChave = (c: Chave): NonNullable<Chave['formato']> =>
  c.formato ?? (c.terminais.length <= 3 ? 'toggle' : 'lamina')

/**
 * Ordem dos pinos na fila. Na lâmina, os comuns ficam no meio (A1 A2 A3 A0 B0 B1 B2 B3);
 * no toggle e no push-pull, o comum fica entre as vias. Só a do push-pull tem datasheet.
 */
function ordemDosPinos(c: Contatos, meio: boolean): string[] {
  const polos = [...new Set(c.terminais.map(polo))]
  return polos.flatMap((p, i) => {
    const comuns = c.terminais.filter((t) => polo(t) === p && comum(t))
    const vias = c.terminais.filter((t) => polo(t) === p && !comum(t))
    if (meio) return [...vias.slice(0, 1), ...comuns, ...vias.slice(1)]
    return i % 2 === 0 ? [...vias, ...comuns] : [...comuns, ...vias]
  })
}

/** Tamanho e pinos de cada peça. Por trás, só a posição horizontal dos pinos espelha. */
export function medidas(peca: Peca, porTras = false): Medidas {
  const m = deFrente(peca)
  return porTras ? { ...m, lugares: m.lugares.map((l) => ({ ...l, x: m.w - l.x })) } : m
}

function deFrente(peca: Peca): Medidas {
  const fila = (w: number, base: number, pinos: [terminal: string, x: number, rotulo: string][]): Medidas => ({
    w,
    h: base + PINO + 2,
    base,
    lugares: pinos.map(([terminal, x, rotulo]) => ({ terminal, x, y: base + FURO, rotulo, largura: 8 })),
  })
  switch (peca.tipo) {
    case 'captador': {
      if (peca.ativo) {
        return fila(210, 120, (['sinal', 'terra', 'mais'] as const).map((t, i) => [`${peca.id}.${t}`, 63 + i * 42, t === 'mais' ? '+' : t]))
      }
      const todos = terminaisDe(peca)
      const pinos = todos.filter((t) => !t.endsWith('.shield'))
      const shield = todos.filter((t) => t.endsWith('.shield'))
      const varias = peca.bobinas.length > 1 && peca.condutores !== 2
      return fila(210, 120, [
        ...pinos.map((t, i): [string, number, string] => {
          const sinal = t.endsWith('.mais') ? '+' : '−'
          const passo = varias ? 32 : 34
          // Um vão maior separa os pares de cada bobina.
          const vao = (Math.floor(i / 2) - (pinos.length / 2 - 1) / 2) * 10
          const x = 105 + (i - (pinos.length - 1) / 2) * passo + vao - shield.length * 20
          return [t, x, varias ? `${'NS'[Math.floor(i / 2)] ?? ''}${sinal}` : sinal]
        }),
        ...shield.map((t): [string, number, string] => [t, varias ? 173 : 150, 'shield']),
      ])
    }
    case 'chave': {
      if (formatoDaChave(peca) === 'super') return superSwitch(peca)
      const pinos = ordemDosPinos(peca, formatoDaChave(peca) !== 'lamina')
      const w = { super: 0, mini: 200, lamina: Math.max(240, pinos.length * 30 + 60), toggle: 140, 'push-pull': pinos.length * 30 + 20 }[formatoDaChave(peca)]
      return fila(
        Math.max(w, pinos.length * 30 + 20),
        124,
        pinos.map((t, i) => [`${peca.id}.${t}`, Math.max(w, pinos.length * 30 + 20) / 2 + (i - (pinos.length - 1) / 2) * 30, t]),
      )
    }
    case 'potenciometro':
      if (peca.pushPull) {
        // Um polo de cada lado dos três pinos do potenciômetro, com o comum no meio.
        const daChave = ordemDosPinos(peca.pushPull, true)
        const lado = Math.ceil(daChave.length / 2)
        const pinos = [...daChave.slice(0, lado), '1', '2', '3', ...daChave.slice(lado)]
        const x = (i: number) => 26 + i * 28 + (i >= lado ? 8 : 0) + (i >= lado + 3 ? 8 : 0)
        return fila(x(pinos.length - 1) + 26, 134, pinos.map((n, i) => [`${peca.id}.${n}`, x(i), n]))
      }
      return fila(110, 134, ['1', '2', '3'].map((n, i) => [`${peca.id}.${n}`, 27 + i * 28, n]))
    case 'capacitor':
      // O de papel em óleo é um cilindro deitado, com uma perna em cada ponta.
      return peca.dieletrico === 'papel-oleo' ? pernas(150, 98, [14, 136]) : pernas(90, 118, [29, 61])
    case 'resistor':
      return pernas(110, 92, [14, 96])
    case 'jack':
      if (peca.estereo) {
        return fila(140, 108, ['ponta', 'anel', 'manga'].map((n, i) => [`${peca.id}.${n}`, 28 + i * 42, n]))
      }
      return fila(110, 108, [
        [`${peca.id}.ponta`, 32, 'ponta'],
        [`${peca.id}.manga`, 78, 'manga'],
      ])
    case 'bateria':
      return fila(110, 96, [
        [`${peca.id}.mais`, 32, '+'],
        [`${peca.id}.menos`, 78, '−'],
      ])
    case 'preamp':
      return preamp(peca, fila)
    case 'ponto': {
      const w = peca.formato === 'ponte' ? 170 : peca.aterramento ? 160 : 80
      return {
        w,
        h: 86,
        base: 58,
        lugares: [{ terminal: peca.id, x: w / 2, y: 72, rotulo: '', largura: peca.aterramento ? 128 : 34 }],
      }
    }
  }
  function pernas(w: number, y: number, xs: [number, number]): Medidas {
    return {
      w,
      h: y + 6,
      base: y - 34,
      lugares: ['a', 'b'].map((n, i) => ({ terminal: `${peca.id}.${n}`, x: xs[i]!, y, rotulo: n, largura: 6 })),
    }
  }
}

const ROTULOS: Record<string, string> = { entrada: 'entrada', entrada1: 'entr. 1', entrada2: 'entr. 2', saida: 'saída', terra: 'terra', mais: '+' }

/** Sinal e energia primeiro, depois os fios de cada controle, juntos. Os da placa são botões no corpo. */
function preamp(peca: Preamp, fila: (w: number, base: number, pinos: [string, number, string][]) => Medidas): Medidas {
  const doPreamp = (t: string) => t.slice(peca.id.length + 1)
  let x = 34
  let grupo = ''
  const pinos = terminaisDe(peca).map((t, i): [string, number, string] => {
    const [inicio = '', ponta] = doPreamp(t).split('.')
    const agora = ponta ? inicio : ''
    if (i > 0) x += agora === '' ? 50 : agora === grupo ? 30 : 52
    grupo = agora
    return [t, x, ponta ?? ROTULOS[inicio] ?? inicio]
  })
  const placa = peca.controles.filter((c) => c.tipo === 'placa').length
  const w = Math.max(x + 34, placa * 84 + 20)
  // A caixa larga por causa dos botões deixa os pinos no centro.
  const sobra = (w - x - 34) / 2
  const base = 56 + (placa > 0 ? 70 : 0) + (grupo ? 24 : 0)
  return fila(w, Math.max(base, 96), pinos.map(([t, px, r]) => [t, px + sobra, r]))
}

/** Como no diagrama da fonte: em cada fila, A0 A5…A1 e B5…B1 B0. A e B em cima, C e D embaixo. */
function superSwitch(c: Chave): Medidas {
  const polos = [...new Set(c.terminais.map(polo))]
  const lugares = polos.flatMap((p, i) => {
    const vias = c.terminais.filter((t) => polo(t) === p && !comum(t)).reverse()
    const comuns = c.terminais.filter((t) => polo(t) === p && comum(t))
    const direita = i % 2 === 1
    const acima = i < 2
    return (direita ? [...vias, ...comuns] : [...comuns, ...vias]).map(
      (t, n): Lugar => ({
        terminal: `${c.id}.${t}`,
        x: (direita ? 250 : 30) + n * 30,
        y: acima ? SUPER.topo - FURO : SUPER.base + FURO,
        rotulo: t,
        largura: 8,
        ...(acima && { acima: true as const }),
      }),
    )
  })
  return { w: 430, h: SUPER.base + PINO + 2, base: SUPER.base, nome: 91, lugares }
}

/** Caminho de cada fio, pelo id. Aceita posições em curso, durante um arraste. */
export function rotasDe(
  p: Pick<Projeto, 'pecas' | 'fios'>,
  posicoes: Record<string, Ponto>,
  porTras: boolean,
): Map<string, Ponto[]> {
  const caixas = new Map<string, Caixa>()
  const pinos = new Map<string, Lugar>()
  for (const peca of p.pecas) {
    const { x, y } = posicoes[peca.id] ?? { x: 0, y: 0 }
    const m = medidas(peca, porTras)
    caixas.set(peca.id, { x, y, w: m.w, h: m.h })
    for (const l of m.lugares) pinos.set(l.terminal, { ...l, x: x + l.x, y: y + l.y })
  }
  const ponta = (t: string) => {
    const l = pinos.get(t)!
    return { terminal: t, ponto: { x: l.x, y: l.y }, peca: pecaDoTerminal(t), largura: l.largura, acima: l.acima }
  }
  return rotear(
    p.fios.filter((f) => pinos.has(f.de) && pinos.has(f.para)).map((f) => ({ id: f.id, de: ponta(f.de), para: ponta(f.para) })),
    caixas,
  )
}

/** Onde cada tipo começa: captadores em cima, controles no meio, terra e saída embaixo. */
const INICIO: Record<Peca['tipo'], Ponto> = {
  captador: { x: 0, y: 0 },
  chave: { x: 0, y: 270 },
  potenciometro: { x: 400, y: 270 },
  capacitor: { x: 0, y: 560 },
  resistor: { x: 0, y: 560 },
  jack: { x: 880, y: 270 },
  preamp: { x: 0, y: 560 },
  bateria: { x: 880, y: 560 },
  ponto: { x: 340, y: 560 },
}
/** Espaço para os fios passarem. */
const FOLGA = { x: 70, y: 116 }
const LARGURA = 1050

type Lugares = Pick<Projeto, 'pecas' | 'posicoes'>

/** Primeiro espaço vazio a partir da linha do tipo, da esquerda para a direita e depois para baixo. */
export function lugarLivre(p: Lugares, peca: Peca): Ponto {
  const { w, h } = medidas(peca)
  const ocupados = p.pecas.map((x) => ({ ...(p.posicoes[x.id] ?? { x: 0, y: 0 }), ...medidas(x) }))
  const inicio = INICIO[peca.tipo]
  let { x, y } = inicio
  let baixo = Infinity
  for (;;) {
    const bate = ocupados.filter(
      (o) => x < o.x + o.w + FOLGA.x && o.x < x + w + FOLGA.x && y < o.y + o.h + FOLGA.y && o.y < y + h + FOLGA.y,
    )
    if (bate.length === 0) return { x, y }
    baixo = Math.min(baixo, ...bate.map((o) => o.y + o.h + FOLGA.y))
    x = Math.max(...bate.map((o) => o.x + o.w)) + FOLGA.x
    if (x + w > LARGURA) {
      x = 0
      y = baixo
      baixo = Infinity
    }
  }
}

/**
 * Projetos salvos antes das peças novas: afasta tudo, mantendo a arrumação, e
 * tira de cima das outras a peça que ainda encostar.
 */
export function arrumarAntigo(p: Projeto): Projeto {
  if (p.desenho === 2) return p
  const posicoes: Projeto['posicoes'] = {}
  const prontas: Peca[] = []
  for (const peca of p.pecas) {
    const antes = p.posicoes[peca.id] ?? { x: 0, y: 0 }
    const { w, h } = medidas(peca)
    const aqui = { x: Math.round(antes.x * 1.3), y: Math.round(antes.y * 1.9) }
    const bate = prontas.some((o) => {
      const m = medidas(o)
      const q = posicoes[o.id]!
      return aqui.x < q.x + m.w + 20 && q.x < aqui.x + w + 20 && aqui.y < q.y + m.h + 40 && q.y < aqui.y + h + 40
    })
    posicoes[peca.id] = bate ? lugarLivre({ pecas: prontas, posicoes }, peca) : aqui
    prontas.push(peca)
  }
  return { ...p, posicoes, desenho: 2 }
}
