import type { Captador, DadosDoAtivo, Peca, Ponto } from '../motor/tipos.ts'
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
  rastilho: 'Piezo de rastilho',
  contato: 'Piezo de contato',
  contato3: 'Piezo de 3 discos',
  boca: 'Boca simples',
  'boca-hum': 'Boca humbucker',
} as const
export type Formato = keyof typeof FORMATOS
export const TODOS_OS_FORMATOS = Object.keys(FORMATOS) as [Formato, ...Formato[]]

export type Instrumento = 'guitarra' | 'baixo' | 'violao'
export const INSTRUMENTOS: Record<Instrumento, { nome: string; cordas: number[]; padrao: number }> = {
  guitarra: { nome: 'Guitarra', cordas: [6, 7, 8], padrao: 6 },
  baixo: { nome: 'Baixo', cordas: [4, 5, 6], padrao: 4 },
  violao: { nome: 'Violão', cordas: [6, 7, 8], padrao: 6 },
}

const DE_BAIXO: Formato[] = ['precision', 'jazz', 'musicman', 'soapbar']
const DE_VIOLAO: Formato[] = ['rastilho', 'contato', 'contato3', 'boca', 'boca-hum']
export const instrumentoDoFormato = (f: Formato): Instrumento =>
  DE_BAIXO.includes(f) ? 'baixo' : DE_VIOLAO.includes(f) ? 'violao' : 'guitarra'

const ehDeContato = (f: Formato) => f === 'contato' || f === 'contato3'
/** Tem capacitância no lugar da resistência. */
export const ehPiezo = (f: Formato) => f === 'rastilho' || ehDeContato(f)

export const temDuasBobinas = (f: Formato) => !ehPiezo(f) && !['single', 'p90', 'jazz', 'boca'].includes(f)

/** Duas bobinas que já vêm em série, com dois fios e sem malha. */
export const jaVemUnido = (f: Formato) => f === 'precision' || f === 'boca-hum'

/** Nomes das bobinas, na ordem. No Precision, cada metade cobre parte das cordas. */
export const nomesDasBobinas = (f: Formato): string[] =>
  ehPiezo(f) ? ['Piezo'] : f === 'precision' ? ['Metade grave', 'Metade aguda'] : temDuasBobinas(f) ? ['North Coil', 'South Coil'] : ['Bobina']

/** Bobinas do captador ativo: as do formato, salvo quando a ficha mostra outras barras. */
export const bobinasDoAtivo = (f: Formato, a: DadosDoAtivo): string[] =>
  a.barras === 'uma' ? ['Bobina'] : nomesDasBobinas(a.barras === 'divididas' ? 'precision' : f)

/** A peça de um captador ativo. Os fios são sempre três, seja qual for o formato. */
export const pecaDoAtivo = (f: Formato, a: DadosDoAtivo): Pick<Captador, 'formato' | 'bobinas' | 'ativo'> => {
  const { formato } = marcasDoFormato(f)
  return { ...(formato && { formato }), bobinas: bobinasDoAtivo(f, a).map((nome, i) => ({ id: 'ab'[i]!, nome })), ativo: a }
}

/** O que o formato diz sobre a peça. Humbucker e single se deduzem das bobinas. */
export const marcasDoFormato = (f: Formato): Pick<Captador, 'formato' | 'condutores' | 'semShield'> => ({
  ...(f !== 'humbucker' && f !== 'single' && { formato: f }),
  ...(jaVemUnido(f) && { condutores: 2 as const, semShield: true as const }),
})

export const formatoDe = (c: Captador): Formato => c.formato ?? (c.bobinas.length > 1 ? 'humbucker' : 'single')

/** O instrumento dos captadores do projeto. Com vários, baixo ou guitarra: piezo numa guitarra não a torna violão. `undefined` se não há captador. */
export function instrumentoDe(p: Pick<Projeto, 'pecas'>): Instrumento | undefined {
  const todos = p.pecas.flatMap((x) => (x.tipo === 'captador' ? [instrumentoDoFormato(formatoDe(x))] : []))
  return (['baixo', 'guitarra', 'violao'] as const).find((i) => todos.includes(i))
}

/** Vazio se a peça não tem cordas, como o piezo colado no tampo. A ponte serve a todos os instrumentos. */
export function cordasPossiveis(x: Peca): number[] {
  if (x.tipo === 'captador') {
    const f = formatoDe(x)
    return ehDeContato(f) ? [] : INSTRUMENTOS[instrumentoDoFormato(f)].cordas
  }
  return x.tipo === 'ponto' && x.formato === 'ponte' ? [4, 5, 6, 7, 8] : []
}

export function cordasDe(x: Captador | Ponto): number {
  if (x.cordas !== undefined && cordasPossiveis(x).includes(x.cordas)) return x.cordas
  return x.tipo === 'captador' ? INSTRUMENTOS[instrumentoDoFormato(formatoDe(x))].padrao : 6
}

/** A mesma peça com `n` cordas. Volta igual se ela não aceita esse número. */
export const comCordas = (x: Peca, n: number): Peca =>
  (x.tipo === 'captador' || x.tipo === 'ponto') && cordasPossiveis(x).includes(n) ? { ...x, cordas: n } : x
