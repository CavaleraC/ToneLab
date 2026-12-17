import type { ItemCatalogo } from '../catalogo/pecas.ts'
import { terminaisDe } from '../motor/testar.ts'
import type { Jack, Peca, Potenciometro } from '../motor/tipos.ts'
import { lerCorDeFio, type CorDeFio, type Projeto } from './esquema.ts'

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

type Cor = NonNullable<ReturnType<typeof lerCorDeFio>>

/** Cor do primeiro fio de captador ou de preamp com cor informada. */
export function corDoCaptador(p: Pick<Projeto, 'pecas'>, terminais: string[]): Cor | undefined {
  for (const t of terminais) {
    // Malha nua, cor de metal.
    if (t.endsWith('.shield')) return { cor: 'cinza' }
    const c = p.pecas.find((x) => x.id === pecaDoTerminal(t))
    const cor = c?.tipo === 'captador' || c?.tipo === 'preamp' ? c.cores?.[t.slice(c.id.length + 1)] : undefined
    const lida = cor && lerCorDeFio(cor)
    if (lida) return lida
  }
  return undefined
}

/** Cor do fio que já vem na peça, se conhecida. Senão, preto no terra e no − da bateria, e vermelho no resto. */
export function corInicial(p: Pick<Projeto, 'pecas'>, terminais: string[]): Cor {
  const conhecida = corDoCaptador(p, terminais)
  if (conhecida) return conhecida
  const terra = terminais.some(
    (t) =>
      t.endsWith('.manga') ||
      p.pecas.some(
        (x) =>
          (x.tipo === 'ponto' && x.aterramento && x.id === t) ||
          (x.tipo === 'bateria' && t === `${x.id}.menos`) ||
          ((x.tipo === 'preamp' || x.tipo === 'captador') && t === `${x.id}.terra`),
      ),
  )
  return { cor: terra ? 'preto' : 'vermelho' }
}

export function ligar(p: Projeto, de: string, para: string): Projeto {
  if (!podeLigar(p, de, para)) return p
  const ids = p.fios.map((f) => f.id)
  let n = 1
  while (ids.includes(`fio-${n}`)) n++
  return { ...p, fios: [...p.fios, { id: `fio-${n}`, de, para, ...corInicial(p, [de, para]) }] }
}

export function religar(p: Projeto, id: string, de: string, para: string): Projeto {
  const atual = p.fios.find((f) => f.id === id)
  if (!atual || (atual.de === de && atual.para === para) || !podeLigar(p, de, para, id)) return p
  return { ...p, fios: p.fios.map((f) => (f.id === id ? { ...f, de, para } : f)) }
}

/** A cor escolhida é lisa: a listra só vem do fio do preamp. */
export const pintarFio = (p: Projeto, id: string, cor: CorDeFio): Projeto => ({
  ...p,
  fios: p.fios.map((f) => (f.id === id ? { id, de: f.de, para: f.para, cor } : f)),
})

const semOsPerdidos = (p: Projeto, antes: Peca, depois: Peca): Projeto => {
  const perdidos = terminaisDe(antes).filter((t) => !terminaisDe(depois).includes(t))
  return { ...p, fios: p.fios.filter((f) => !perdidos.includes(f.de) && !perdidos.includes(f.para)) }
}

/** Mono ou estéreo. Ao voltar a mono, os fios do anel saem junto. */
export function mudarJack(p: Projeto, id: string, estereo: boolean): Projeto {
  const atual = p.pecas.find((x) => x.id === id)
  if (atual?.tipo !== 'jack' || !!atual.estereo === estereo) return p
  const nova: Jack = { tipo: 'jack', id, nome: atual.nome, ...(estereo && { estereo }) }
  return trocarPeca(semOsPerdidos(p, atual, nova), nova)
}

/** Põe ou tira a chave push-pull de um potenciômetro. Ao tirar, os fios dela saem junto. */
export function mudarPushPull(p: Projeto, id: string, pushPull: Potenciometro['pushPull']): Projeto {
  const atual = p.pecas.find((x) => x.id === id)
  if (atual?.tipo !== 'potenciometro') return p
  const { pushPull: _antes, ...resto } = atual
  const nova: Peca = pushPull ? { ...resto, pushPull } : resto
  const { [id]: _, ...chaves } = p.estado.chaves
  return {
    ...trocarPeca(semOsPerdidos(p, atual, nova), nova),
    estado: { ...p.estado, chaves },
    objetivo: !pushPull && p.objetivo?.chave === id ? null : p.objetivo,
  }
}

/**
 * Projetos antigos tinham o push-pull como peça à parte. Passa a chave, os fios e a
 * posição dela para o potenciômetro. A ligação elétrica não muda.
 */
export function juntarPushPull(p: Projeto, idChave: string, idPot: string): Projeto {
  const chave = p.pecas.find((x) => x.id === idChave)
  const pot = p.pecas.find((x) => x.id === idPot)
  if (chave?.tipo !== 'chave' || pot?.tipo !== 'potenciometro' || pot.pushPull) return p
  const { terminais, posicoes } = chave
  const origem = chave.origem ?? { selo: 'Aproximado' as const, fonte: 'Contatos do projeto antigo' }
  const mover = (t: string) => (pecaDoTerminal(t) === idChave ? `${idPot}${t.slice(idChave.length)}` : t)
  const { [idChave]: posicao, ...chaves } = p.estado.chaves
  const { [idChave]: _, ...posicoesNaTela } = p.posicoes
  return {
    ...p,
    pecas: p.pecas
      .filter((x) => x.id !== idChave)
      .map((x) => (x.id === idPot ? { ...pot, pushPull: { terminais, posicoes, origem } } : x)),
    posicoes: posicoesNaTela,
    fios: p.fios.map((f) => ({ ...f, de: mover(f.de), para: mover(f.para) })),
    estado: { ...p.estado, chaves: posicao === undefined ? chaves : { ...chaves, [idPot]: posicao } },
    objetivo: p.objetivo?.chave === idChave ? { ...p.objetivo, chave: idPot } : p.objetivo,
  }
}
