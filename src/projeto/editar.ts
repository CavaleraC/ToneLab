import type { ItemCatalogo } from '../catalogo/pecas.ts'
import { terminaisDe } from '../motor/testar.ts'
import type { Peca } from '../motor/tipos.ts'
import type { CorDeFio, Projeto } from './esquema.ts'

/** Funções puras: recebem um projeto e devolvem outro, ou o mesmo se nada muda. */

type Ponto = { x: number; y: number }

export const pecaDoTerminal = (terminal: string) => terminal.split('.')[0]!

function primeiroLivre(usados: string[], opcoes: string[], separador: string): string {
  const livre = opcoes.find((o) => !usados.includes(o))
  if (livre) return livre
  let n = 2
  while (usados.includes(`${opcoes.at(-1)}${separador}${n}`)) n++
  return `${opcoes.at(-1)}${separador}${n}`
}

/** `null` se a peça não pode ser repetida (jack). */
export function adicionarPeca(p: Projeto, item: ItemCatalogo, posicao: Ponto): { projeto: Projeto; id: string } | null {
  const nome = primeiroLivre(p.pecas.map((x) => x.nome), item.nomes, ' ')
  const { tipo } = item.criar('x', nome)
  if (tipo === 'jack' && p.pecas.some((x) => x.tipo === 'jack')) return null
  const ids = p.pecas.map((x) => x.id)
  let n = 1
  while (ids.includes(`${tipo}-${n}`)) n++
  const id = `${tipo}-${n}`
  return {
    id,
    projeto: { ...p, pecas: [...p.pecas, item.criar(id, nome)], posicoes: { ...p.posicoes, [id]: posicao } },
  }
}

export const trocarPeca = (p: Projeto, nova: Peca): Projeto => ({
  ...p,
  pecas: p.pecas.map((x) => (x.id === nova.id ? nova : x)),
})

export function moverPecas(p: Projeto, novas: Record<string, Ponto>): Projeto {
  const mudou = Object.entries(novas).some(([id, n]) => p.posicoes[id]?.x !== n.x || p.posicoes[id]?.y !== n.y)
  return mudou ? { ...p, posicoes: { ...p.posicoes, ...novas } } : p
}

export function remover(p: Projeto, pecas: string[], fios: string[]): Projeto {
  if (pecas.length === 0 && fios.length === 0) return p
  const limpo = <T>(r: Record<string, T>) =>
    Object.fromEntries(Object.entries(r).filter(([id]) => !pecas.includes(id)))
  return {
    ...p,
    pecas: p.pecas.filter((x) => !pecas.includes(x.id)),
    fios: p.fios.filter(
      (f) => !fios.includes(f.id) && !pecas.includes(pecaDoTerminal(f.de)) && !pecas.includes(pecaDoTerminal(f.para)),
    ),
    posicoes: limpo(p.posicoes),
    estado: { chaves: limpo(p.estado.chaves), giros: limpo(p.estado.giros) },
    objetivo:
      p.objetivo && !pecas.includes(p.objetivo.chave)
        ? { ...p.objetivo, linhas: p.objetivo.linhas.map(limpo) }
        : null,
  }
}

export function podeLigar(p: Projeto, de: string, para: string, ignorar?: string): boolean {
  if (de === para) return false
  const existem = p.pecas.flatMap(terminaisDe)
  if (!existem.includes(de) || !existem.includes(para)) return false
  return !p.fios.some(
    (f) => f.id !== ignorar && ((f.de === de && f.para === para) || (f.de === para && f.para === de)),
  )
}

/** Cor do primeiro fio de captador com cor informada. */
export function corDoCaptador(p: Pick<Projeto, 'pecas'>, terminais: string[]): CorDeFio | undefined {
  for (const t of terminais) {
    const c = p.pecas.find((x) => x.id === pecaDoTerminal(t))
    const cor = c?.tipo === 'captador' ? c.cores?.[t.slice(c.id.length + 1)] : undefined
    if (cor) return cor as CorDeFio
  }
  return undefined
}

/** Cor do fio do captador, se conhecida. Senão, preto no aterramento e vermelho no resto. */
export function corInicial(p: Pick<Projeto, 'pecas'>, terminais: string[]): CorDeFio {
  const conhecida = corDoCaptador(p, terminais)
  if (conhecida) return conhecida
  const terra = terminais.some(
    (t) => t.endsWith('.manga') || p.pecas.some((x) => x.tipo === 'ponto' && x.aterramento && x.id === t),
  )
  return terra ? 'preto' : 'vermelho'
}

export function ligar(p: Projeto, de: string, para: string): Projeto {
  if (!podeLigar(p, de, para)) return p
  const ids = p.fios.map((f) => f.id)
  let n = 1
  while (ids.includes(`fio-${n}`)) n++
  return { ...p, fios: [...p.fios, { id: `fio-${n}`, de, para, cor: corInicial(p, [de, para]) }] }
}

export function religar(p: Projeto, id: string, de: string, para: string): Projeto {
  const atual = p.fios.find((f) => f.id === id)
  if (!atual || (atual.de === de && atual.para === para) || !podeLigar(p, de, para, id)) return p
  return { ...p, fios: p.fios.map((f) => (f.id === id ? { ...f, de, para } : f)) }
}

export const pintarFio = (p: Projeto, id: string, cor: CorDeFio): Projeto => ({
  ...p,
  fios: p.fios.map((f) => (f.id === id ? { ...f, cor } : f)),
})
