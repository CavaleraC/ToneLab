/** Terminais, seletores e nós: o que o teste e as regras do preamp usam em comum. */
import { ErroDeCircuito, type Captador, type Circuito, type Peca, type Seletor } from './tipos.ts'

export function falha(mensagem: string): never {
  throw new ErroDeCircuito(mensagem)
}

export const positivo = (valor: number) => Number.isFinite(valor) && valor > 0

/** Inclui os pontos internos que um captador de 2 condutores não deixa soldar. */
export const todosDoCaptador = (c: Captador) =>
  c.ativo ? ['sinal', 'terra', 'mais'].map((t) => `${c.id}.${t}`) : c.bobinas.flatMap((b) => [`${c.id}.${b.id}.mais`, `${c.id}.${b.id}.menos`])

/** A malha do cabo do humbucker. Não toca em nenhuma bobina: só os fios a ligam a algo. */
export const shieldDe = (c: Captador) => (c.bobinas.length > 1 && !c.semShield && !c.ativo ? [`${c.id}.shield`] : [])

/** A chave da peça: ela mesma, ou a que vem no potenciômetro push-pull. */
export function seletorDe(peca: Peca): Seletor | undefined {
  if (peca.tipo === 'chave') return peca
  if (peca.tipo === 'potenciometro' && peca.pushPull) return { id: peca.id, nome: peca.nome, ...peca.pushPull }
  return undefined
}

/** Todos os terminais que podem receber fio, em ordem estável. */
export function terminaisDe(peca: Peca): string[] {
  switch (peca.tipo) {
    case 'captador':
      return [
        ...(peca.condutores === 2 && !peca.ativo
          ? [`${peca.id}.${peca.bobinas[0]!.id}.mais`, `${peca.id}.${peca.bobinas.at(-1)!.id}.menos`]
          : todosDoCaptador(peca)),
        ...shieldDe(peca),
      ]
    case 'potenciometro':
      return ['1', '2', '3', ...(peca.pushPull?.terminais ?? [])].map((t) => `${peca.id}.${t}`)
    case 'chave':
      return peca.terminais.map((t) => `${peca.id}.${t}`)
    case 'capacitor':
    case 'resistor':
      return [`${peca.id}.a`, `${peca.id}.b`]
    case 'jack':
      return [`${peca.id}.ponta`, ...(peca.estereo ? [`${peca.id}.anel`] : []), `${peca.id}.manga`]
    case 'bateria':
      return [`${peca.id}.mais`, `${peca.id}.menos`]
    case 'preamp':
      return [
        ...(peca.entradas === 2 ? ['entrada1', 'entrada2'] : ['entrada']),
        'saida',
        'terra',
        'mais',
        ...peca.controles.flatMap((c) => c.fios.map((f) => `${c.id}.${f}`)),
      ].map((t) => `${peca.id}.${t}`)
    case 'ponto':
      return [peca.id]
  }
}

export class UniaoBusca {
  private pai: number[] = []
  criar(): number {
    this.pai.push(this.pai.length)
    return this.pai.length - 1
  }
  raiz(i: number): number {
    while (this.pai[i] !== i) {
      this.pai[i] = this.pai[this.pai[i]!]!
      i = this.pai[i]!
    }
    return i
  }
  unir(a: number, b: number): void {
    this.pai[this.raiz(a)] = this.raiz(b)
  }
}

/** Nós formados só pelos fios e, se houver `chaves`, pelos contatos das chaves nessas posições. */
export function unirFios(
  circuito: Circuito,
  chaves?: Record<string, number>,
  extras: [string, string][] = [],
): { no: (terminal: string) => number; terminais: string[] } {
  const uf = new UniaoBusca()
  const terminais = circuito.pecas.flatMap(terminaisDe)
  const indice = new Map(terminais.map((t) => [t, uf.criar()]))
  const unir = (a: string, b: string) => uf.unir(indice.get(a)!, indice.get(b)!)
  for (const [a, b] of [...circuito.fios, ...extras]) unir(a, b)
  if (chaves) {
    for (const peca of circuito.pecas) {
      const posicao = seletorDe(peca)?.posicoes[(chaves[peca.id] ?? 1) - 1]
      for (const [a, b] of posicao?.contatos ?? []) unir(`${peca.id}.${a}`, `${peca.id}.${b}`)
    }
  }
  return { no: (t) => uf.raiz(indice.get(t)!), terminais }
}

/** Terminais unidos só pelos fios, sem contar chaves nem potenciômetros. */
export function agruparFios(circuito: Circuito): (terminal: string) => Set<string> {
  const { no, terminais } = unirFios(circuito)
  const grupos = new Map<number, Set<string>>()
  for (const t of terminais) {
    if (!grupos.has(no(t))) grupos.set(no(t), new Set())
    grupos.get(no(t))!.add(t)
  }
  return (t) => grupos.get(no(t))!
}

/** A combinação atual e todas as que mudam uma chave só. */
export function variarChaves(circuito: Circuito, atuais: Record<string, number>): Record<string, number>[] {
  const outras = circuito.pecas.flatMap((p) =>
    (seletorDe(p)?.posicoes ?? []).flatMap((_, i) =>
      i + 1 === (atuais[p.id] ?? 1) ? [] : [{ ...atuais, [p.id]: i + 1 }],
    ),
  )
  return [atuais, ...outras]
}

export const listar = (itens: { nome: string }[]) => itens.map((i) => i.nome).join(', ')
