/**
 * Caminho dos fios: saem do pino para baixo e contornam as peças, em linhas
 * retas com cantos arredondados. Usado na bancada e na impressão.
 */

export interface Ponto {
  x: number
  y: number
}
export interface Caixa extends Ponto {
  w: number
  h: number
}
export interface FioParaRota {
  id: string
  /** Pinos e as caixas das peças a que pertencem. */
  de: { terminal: string; ponto: Ponto; peca: string; largura: number }
  para: { terminal: string; ponto: Ponto; peca: string; largura: number }
}
interface Trecho {
  fixo: number
  ini: number
  fim: number
}

const CURVA = 45
const REPETIDO = 4
/** Distância entre o fio e as peças. Cada fio usa uma, para não andarem um sobre o outro. */
const PISTAS = [12, 19, 26, 33, 40, 47, 54]
const MARGEM = 5
const RAIO = 8

export function rotear(fios: FioParaRota[], caixas: Map<string, Caixa>): Map<string, Ponto[]> {
  const pontas = espalhar(fios)
  const obstaculos = [...caixas.values()]
  const horizontais: Trecho[] = []
  const verticais: Trecho[] = []
  const rotas = new Map<string, Ponto[]>()

  fios.forEach((f, i) => {
    const a = { x: f.de.ponto.x + pontas.get(`${f.id}>de`)!, y: f.de.ponto.y }
    const b = { x: f.para.ponto.x + pontas.get(`${f.id}>para`)!, y: f.para.ponto.y }
    const ca = caixas.get(f.de.peca)!
    const cb = caixas.get(f.para.peca)!
    const base = (c: Caixa, pista: number) => c.y + c.h + pista
    const livre = (p: Ponto) => !obstaculos.some((o) => dentro(p, o))
    const ordem = PISTAS.map((_, k) => PISTAS[(i + k) % PISTAS.length]!)
    const pista =
      ordem.find((p) => livre({ x: a.x, y: base(ca, p) }) && livre({ x: b.x, y: base(cb, p) })) ?? PISTAS[0]!
    const inicio = { x: a.x, y: base(ca, pista) }
    const fim = { x: b.x, y: base(cb, pista) }
    const meio = procurar(inicio, fim, pista, obstaculos, horizontais, verticais) ?? [inicio, { x: fim.x, y: inicio.y }, fim]
    const rota = simplificar([a, ...meio, b])
    for (let k = 1; k < rota.length; k++) {
      const p = rota[k - 1]!
      const q = rota[k]!
      if (p.x === q.x) verticais.push({ fixo: p.x, ini: Math.min(p.y, q.y), fim: Math.max(p.y, q.y) })
      else horizontais.push({ fixo: p.y, ini: Math.min(p.x, q.x), fim: Math.max(p.x, q.x) })
    }
    rotas.set(f.id, rota)
  })
  return rotas
}

const dentro = (p: Ponto, o: Caixa) =>
  p.x > o.x - MARGEM && p.x < o.x + o.w + MARGEM && p.y > o.y - MARGEM && p.y < o.y + o.h + MARGEM

/** Vários fios no mesmo pino ficam lado a lado, na ordem de onde vão. */
function espalhar(fios: FioParaRota[]): Map<string, number> {
  const grupos = new Map<string, { chave: string; outro: number; largura: number }[]>()
  const por = (terminal: string, item: { chave: string; outro: number; largura: number }) => {
    if (!grupos.has(terminal)) grupos.set(terminal, [])
    grupos.get(terminal)!.push(item)
  }
  for (const f of fios) {
    por(f.de.terminal, { chave: `${f.id}>de`, outro: f.para.ponto.x, largura: f.de.largura })
    por(f.para.terminal, { chave: `${f.id}>para`, outro: f.de.ponto.x, largura: f.para.largura })
  }
  const desvios = new Map<string, number>()
  for (const g of grupos.values()) {
    g.sort((a, b) => a.outro - b.outro || (a.chave < b.chave ? -1 : 1))
    const passo = g.length > 1 ? Math.min(10, g[0]!.largura / (g.length - 1)) : 0
    g.forEach((x, i) => desvios.set(x.chave, (i - (g.length - 1) / 2) * passo))
  }
  return desvios
}

/** Dijkstra na grade formada pelas bordas das peças, com custo por curva e por andar sobre outro fio. */
function procurar(
  inicio: Ponto,
  fim: Ponto,
  pista: number,
  obstaculos: Caixa[],
  horizontais: Trecho[],
  verticais: Trecho[],
): Ponto[] | null {
  const unicos = (v: number[]) => [...new Set(v)].sort((a, b) => a - b)
  const xs = unicos([inicio.x, fim.x, ...obstaculos.flatMap((o) => [o.x - pista, o.x + o.w + pista])])
  const ys = unicos([inicio.y, fim.y, ...obstaculos.flatMap((o) => [o.y - pista, o.y + o.h + pista])])
  const nx = xs.length
  const total = nx * ys.length

  const custoH = (j: number, i: number) => custo(ys[j]!, xs[i]!, xs[i + 1]!, true)
  const custoV = (i: number, j: number) => custo(xs[i]!, ys[j]!, ys[j + 1]!, false)
  function custo(fixo: number, ini: number, ate: number, horizontal: boolean): number {
    for (const o of obstaculos) {
      const [f0, f1, v0, v1] = horizontal
        ? [o.y, o.y + o.h, o.x, o.x + o.w]
        : [o.x, o.x + o.w, o.y, o.y + o.h]
      if (fixo > f0 - MARGEM && fixo < f1 + MARGEM && ate > v0 - MARGEM && ini < v1 + MARGEM) return Infinity
    }
    let soma = ate - ini
    for (const t of horizontal ? horizontais : verticais) {
      if (Math.abs(t.fixo - fixo) < 5) soma += REPETIDO * Math.max(0, Math.min(ate, t.fim) - Math.max(ini, t.ini))
    }
    return soma
  }

  // Estado = cruzamento x 2 + direção (0 horizontal, 1 vertical).
  const distancia = new Float64Array(total * 2).fill(Infinity)
  const anterior = new Int32Array(total * 2).fill(-1)
  const no = (p: Ponto) => ys.indexOf(p.y) * nx + xs.indexOf(p.x)
  const origem = no(inicio) * 2 + 1
  const alvo = no(fim) * 2 + 1
  distancia[origem] = 0
  const fila = new Fila()
  fila.por(origem, 0)
  const memoH = new Float64Array(total).fill(-1)
  const memoV = new Float64Array(total).fill(-1)

  for (let atual = fila.tirar(); atual; atual = fila.tirar()) {
    const { estado, peso } = atual
    if (estado === alvo) break
    if (peso > distancia[estado]!) continue
    const n = estado >> 1
    const i = n % nx
    const j = (n - i) / nx
    const tentar = (vizinho: number, direcao: 0 | 1, passo: number) => {
      const novo = peso + passo + (direcao === (estado & 1) ? 0 : CURVA)
      const e = vizinho * 2 + direcao
      if (novo < distancia[e]!) {
        distancia[e] = novo
        anterior[e] = estado
        fila.por(e, novo)
      }
    }
    const h = (k: number) => (memoH[k]! >= 0 ? memoH[k]! : (memoH[k] = custoH((k - (k % nx)) / nx, k % nx)))
    const v = (k: number) => (memoV[k]! >= 0 ? memoV[k]! : (memoV[k] = custoV(k % nx, (k - (k % nx)) / nx)))
    if (i + 1 < nx) tentar(n + 1, 0, h(n))
    if (i > 0) tentar(n - 1, 0, h(n - 1))
    if (j + 1 < ys.length) tentar(n + nx, 1, v(n))
    if (j > 0) tentar(n - nx, 1, v(n - nx))
    // Chegar ao alvo de lado custa a curva para subir até o pino.
    if (n === alvo >> 1 && (estado & 1) === 0) tentar(n, 1, 0)
  }
  if (distancia[alvo] === Infinity) return null
  const caminho: Ponto[] = []
  for (let e = alvo; e !== -1; e = anterior[e]!) {
    const n = e >> 1
    caminho.unshift({ x: xs[n % nx]!, y: ys[Math.floor(n / nx)]! })
  }
  return caminho
}

class Fila {
  private itens: { estado: number; peso: number }[] = []
  por(estado: number, peso: number) {
    const v = this.itens
    v.push({ estado, peso })
    let i = v.length - 1
    while (i > 0) {
      const pai = (i - 1) >> 1
      if (v[pai]!.peso <= v[i]!.peso) break
      ;[v[pai], v[i]] = [v[i]!, v[pai]!]
      i = pai
    }
  }
  tirar() {
    const v = this.itens
    const topo = v[0]
    const ultimo = v.pop()
    if (v.length > 0 && ultimo) {
      v[0] = ultimo
      for (let i = 0; ; ) {
        let menor = i
        for (const f of [2 * i + 1, 2 * i + 2]) if (f < v.length && v[f]!.peso < v[menor]!.peso) menor = f
        if (menor === i) break
        ;[v[menor], v[i]] = [v[i]!, v[menor]!]
        i = menor
      }
    }
    return topo
  }
}

/** Tira pontos repetidos e os que estão na mesma reta dos vizinhos. */
function simplificar(pontos: Ponto[]): Ponto[] {
  const saida: Ponto[] = []
  for (const p of pontos) {
    const b = saida.at(-1)
    if (b && b.x === p.x && b.y === p.y) continue
    const a = saida.at(-2)
    // Vale também para quem desce e volta: senão sobra um toco de fio.
    const naReta = a && b && ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))
    if (naReta) saida.pop()
    saida.push(p)
  }
  return saida
}

export function tracar(pontos: Ponto[]): string {
  if (pontos.length === 0) return ''
  let d = `M${pontos[0]!.x} ${pontos[0]!.y}`
  for (let i = 1; i < pontos.length - 1; i++) {
    const [a, b, c] = [pontos[i - 1]!, pontos[i]!, pontos[i + 1]!]
    const antes = Math.hypot(b.x - a.x, b.y - a.y)
    const depois = Math.hypot(c.x - b.x, c.y - b.y)
    const r = Math.min(RAIO, antes / 2, depois / 2)
    const e = { x: b.x + ((a.x - b.x) / antes) * r, y: b.y + ((a.y - b.y) / antes) * r }
    const s = { x: b.x + ((c.x - b.x) / depois) * r, y: b.y + ((c.y - b.y) / depois) * r }
    d += `L${e.x} ${e.y}Q${b.x} ${b.y} ${s.x} ${s.y}`
  }
  const z = pontos.at(-1)!
  return `${d}L${z.x} ${z.y}`
}
