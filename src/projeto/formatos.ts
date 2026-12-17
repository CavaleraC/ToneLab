import type { Captador, Peca, Ponto } from '../motor/tipos.ts'
import type { Projeto } from './esquema.ts'

/** Formatos de captador e número de cordas. As cordas só mudam o desenho, nunca o teste. */

export const FORMATOS = {
  humbucker: 'Humbucker',
  single: 'Single',
  p90: 'P90',
  precision: 'Precision',
  jazz: 'Jazz',
  musicman: 'Music Man',
  soapbar: 'Soapbar',
} as const
export type Formato = keyof typeof FORMATOS
export const TODOS_OS_FORMATOS = Object.keys(FORMATOS) as [Formato, ...Formato[]]

export type Instrumento = 'guitarra' | 'baixo'
export const INSTRUMENTOS: Record<Instrumento, { nome: string; cordas: number[]; padrao: number }> = {
  guitarra: { nome: 'Guitarra', cordas: [6, 7, 8], padrao: 6 },
  baixo: { nome: 'Baixo', cordas: [4, 5, 6], padrao: 4 },
}

const DE_BAIXO: Formato[] = ['precision', 'jazz', 'musicman', 'soapbar']
export const instrumentoDoFormato = (f: Formato): Instrumento => (DE_BAIXO.includes(f) ? 'baixo' : 'guitarra')

export const temDuasBobinas = (f: Formato) => !['single', 'p90', 'jazz'].includes(f)

/** Nomes das bobinas, na ordem. No Precision, cada metade cobre parte das cordas. */
export const nomesDasBobinas = (f: Formato): string[] =>
  f === 'precision' ? ['Metade grave', 'Metade aguda'] : temDuasBobinas(f) ? ['North Coil', 'South Coil'] : ['Bobina']

/** O que o formato diz sobre a peça. Humbucker e single se deduzem das bobinas. */
export const marcasDoFormato = (f: Formato): Pick<Captador, 'formato' | 'condutores' | 'semShield'> => ({
  ...(f !== 'humbucker' && f !== 'single' && { formato: f }),
  // As metades do Precision já vêm em série, com dois fios e sem malha.
  ...(f === 'precision' && { condutores: 2 as const, semShield: true as const }),
})

export const formatoDe = (c: Captador): Formato => c.formato ?? (c.bobinas.length > 1 ? 'humbucker' : 'single')

/** O instrumento dos captadores do projeto. Com os dois, baixo. `undefined` se não há captador. */
export function instrumentoDe(p: Pick<Projeto, 'pecas'>): Instrumento | undefined {
  const todos = p.pecas.flatMap((x) => (x.tipo === 'captador' ? [instrumentoDoFormato(formatoDe(x))] : []))
  return todos.includes('baixo') ? 'baixo' : todos[0]
}

/** Vazio se a peça não tem cordas. A ponte serve aos dois instrumentos. */
export function cordasPossiveis(x: Peca): number[] {
  if (x.tipo === 'captador') return INSTRUMENTOS[instrumentoDoFormato(formatoDe(x))].cordas
  return x.tipo === 'ponto' && x.formato === 'ponte' ? [4, 5, 6, 7, 8] : []
}

export function cordasDe(x: Captador | Ponto): number {
  if (x.cordas !== undefined && cordasPossiveis(x).includes(x.cordas)) return x.cordas
  return x.tipo === 'captador' ? INSTRUMENTOS[instrumentoDoFormato(formatoDe(x))].padrao : 6
}

/** A mesma peça com `n` cordas. Volta igual se ela não aceita esse número. */
export const comCordas = (x: Peca, n: number): Peca =>
  (x.tipo === 'captador' || x.tipo === 'ponto') && cordasPossiveis(x).includes(n) ? { ...x, cordas: n } : x
