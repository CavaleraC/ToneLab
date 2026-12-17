/**
 * Caminho dos fios: saem do pino para fora da peça, quase sempre para baixo, e contornam as peças, em linhas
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
  de: Ponta
  para: Ponta
}
interface Ponta {
  terminal: string
  ponto: Ponto
  peca: string
  largura: number
  /** O pino fica na borda de cima, e o fio sobe. */
  acima?: boolean | undefined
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
/** Altura do leque, do pino até os fios ficarem retos. Cabe antes da primeira pista. */
const LEQUE = 13

/** Terra, emenda e ponte das cordas: cada fio é soldado em um ponto da barra. Nos pinos, todos no mesmo. */
export const ehBarra = (largura: number) => largura > 20

/** Distância entre fios do mesmo pino. No leque, cabe no vão até o pino vizinho. */
export const passoDosFios = (largura: number, fios: number) =>
  fios > 1 ? Math.min(ehBarra(largura) ? 13 : 9, (ehBarra(largura) ? largura : 24) / (fios - 1)) : 0

export function rotear(fios: FioParaRota[], caixas: Map<string, Caixa>): Map<string, Ponto[]> {
  const pontas = espalhar(fios)
  const obstaculos = [...caixas.values()]
  const horizontais: Trecho[] = []
  const verticais: Trecho[] = []
  const rotas = new Map<string, Ponto[]>()

  fios.forEach((f, i) => {
    const a = abrir(f.de, pontas.get(`${f.id}>de`)!)
    const b = abrir(f.para, pontas.get(`${f.id}>para`)!)
    const ca = caixas.get(f.de.peca)!
    const cb = caixas.get(f.para.peca)!
    const base = (c: Caixa, pista: number, acima = false) => (acima ? c.y - pista : c.y + c.h + pista)
    const livre = (p: Ponto) => !obstaculos.some((o) => dentro(p, o))
    const ordem = PISTAS.map((_, k) => PISTAS[(i + k) % PISTAS.length]!)
    const pista =
      ordem.find((p) => livre({ x: a.x, y: base(ca, p, f.de.acima) }) && livre({ x: b.x, y: base(cb, p, f.para.acima) })) ?? PISTAS[0]!
    const inicio = { x: a.x, y: base(ca, pista, f.de.acima) }
    const fim = { x: b.x, y: base(cb, pista, f.para.acima) }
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
  separar([...rotas.values()], obstaculos)
  // A parte inclinada entra por último: é curta e não se move.
  for (const f of fios) {
    const rota = rotas.get(f.id)!
    if (rota[0]!.x !== f.de.ponto.x && !ehBarra(f.de.largura)) rota.unshift(f.de.ponto)
    if (rota.at(-1)!.x !== f.para.ponto.x && !ehBarra(f.para.largura)) rota.push(f.para.ponto)
  }
  return rotas
}

/** Fios paralelos mais perto que isto parecem um só. */
const VAO = 6.5
const DESVIOS = Array.from({ length: 24 }, (_, i) => (i % 2 ? -1 : 1) * 3.5 * (1 + (i >> 1)))

/**
 * Afasta os trechos que andam sobre outro fio. Só os do meio se movem: os das pontas são presos ao pino, e só
 * esticam ou encolhem. Cada mudança diminui o custo total, então as voltas terminam. Altera as rotas recebidas.
 */
function separar(rotas: Ponto[][], obstaculos: Caixa[]) {
  for (let volta = 0; volta < 6; volta++) {
    let mudou = false
    for (const rota of rotas) {
      for (let k = 1; k + 2 < rota.length; k++) {
        const atual = rota.slice(k - 1, k + 3)
        const antes = custoDosTrechos(atual, rota, k, rotas)
        if (antes < SOBRE) continue
        let [melhor, menor] = [atual, antes]
        const emPe = rota[k]!.x === rota[k + 1]!.x
        for (const d of DESVIOS) {
          const mover = (p: Ponto) => (emPe ? { x: p.x + d, y: p.y } : { x: p.x, y: p.y + d })
          const novo = [atual[0]!, mover(atual[1]!), mover(atual[2]!), atual[3]!]
          if (!cabe(novo, atual, k === 1, k + 3 === rota.length, obstaculos)) continue
          const custo = custoDosTrechos(novo, rota, k, rotas) + Math.abs(d) / 10
          if (custo < menor) [melhor, menor] = [novo, custo]
        }
        if (melhor === atual) continue
        rota.splice(k - 1, 4, ...melhor)
        mudou = true
      }
    }
    if (!mudou) return
  }
}

const SOBRE = 100
const CRUZA = 8

/** Quanto os três trechos andam sobre outros fios, e quantos eles cruzam. */
function custoDosTrechos(trechos: Ponto[], dono: Ponto[], k: number, rotas: Ponto[][]): number {
  let soma = 0
  for (const outra of rotas) {
    for (let j = 1; j < outra.length; j++) {
      if (outra === dono && j >= k && j <= k + 2) continue
      for (let i = 1; i < trechos.length; i++) soma += choque(trechos[i - 1]!, trechos[i]!, outra[j - 1]!, outra[j]!)
    }
  }
  return soma
}

function choque(a: Ponto, b: Ponto, c: Ponto, d: Ponto): number {
  const emPe = a.x === b.x
  const comum = (p: number, q: number, r: number, s: number) => Math.min(Math.max(p, q), Math.max(r, s)) - Math.max(Math.min(p, q), Math.min(r, s))
  const [x, y] = [comum(a.x, b.x, c.x, d.x), comum(a.y, b.y, c.y, d.y)]
  if (emPe !== (c.x === d.x)) return x >= 0 && y >= 0 ? CRUZA : 0
  const [junto, vao] = emPe ? [y, -x] : [x, -y]
  return junto > 0 && vao < VAO ? SOBRE + junto : 0
}

/** Os trechos não passam por peças nem viram ao contrário. */
function cabe(novo: Ponto[], atual: Ponto[], primeiro: boolean, ultimo: boolean, obstaculos: Caixa[]): boolean {
  for (const i of [0, 2]) {
    const tamanho = (t: Ponto[]) => t[i + 1]!.x - t[i]!.x + t[i + 1]!.y - t[i]!.y
    const [era, ficou] = [tamanho(atual), tamanho(novo)]
    if (era * ficou <= 0 || Math.abs(ficou) < Math.min(Math.abs(era), 9)) return false
  }
  return [0, 1, 2].every((i) => {
    const [p, q] = [novo[i]!, novo[i + 1]!]
    const pino = i === 0 && primeiro ? p : i === 2 && ultimo ? q : undefined
    return !obstaculos.some(
      (o) =>
        // O trecho do pino começa dentro da própria peça.
        !(pino && dentro(pino, o)) &&
        Math.max(p.x, q.x) > o.x - MARGEM && Math.min(p.x, q.x) < o.x + o.w + MARGEM &&
        Math.max(p.y, q.y) > o.y - MARGEM && Math.min(p.y, q.y) < o.y + o.h + MARGEM,
    )
  })
}

/** Onde o fio começa a andar reto: no próprio pino, ou na ponta do leque se divide o pino com outros. */
const abrir = (p: Ponta, desvio: number): Ponto => ({
  x: p.ponto.x + desvio,
  y: desvio === 0 || ehBarra(p.largura) ? p.ponto.y : p.ponto.y + (p.acima ? -LEQUE : LEQUE),
})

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
    const passo = passoDosFios(g[0]!.largura, g.length)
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
