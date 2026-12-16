import { z } from 'zod'
import { blade3, blade5, pushPull, toggle3 } from '../modelos/chaves.ts'
import type { Captador, Origem, Peca } from '../motor/tipos.ts'
import { criarProprio, FORMATOS, useCadastro, type CaptadorProprio, type Formato } from '../projeto/cadastro.ts'
import { CORES_DE_FIO } from '../projeto/esquema.ts'
import { formatarResistencia } from '../projeto/textos.ts'
import bruto from './captadores.json'
import brutoCores from './cores.json'

const selo = z.enum(['Fabricante', 'Medido', 'Seu', 'Aproximado'])

/** Cores dos fios de humbucker de 4 condutores, por fabricante. Pino sem fonte fica de fora. */
export const CORES_POR_MARCA = z
  .array(z.object({ marca: z.string(), selo, fonte: z.string(), cores: z.record(z.string(), z.enum(CORES_DE_FIO)) }))
  .parse(brutoCores)

const captadores = z
  .array(
    z.object({
      modelo: z.string(),
      marca: z.string(),
      formato: z.enum(['humbucker', 'single', 'p90']),
      resistencia: z.number().positive(),
      /** Henries, medidos a 120 Hz. Ausente: a fonte não informa. */
      indutancia: z.number().positive().optional(),
      selo,
      fonte: z.string(),
    }),
  )
  .parse(bruto)

const coresDe = (marca: string) => CORES_POR_MARCA.find((m) => m.marca === marca)?.cores

/** Captador do catálogo, pronto para a bancada ou para um modelo. */
export function captadorDoCatalogo(modelo: string, id: string, nome: string): Captador {
  const c = captadores.find((x) => x.modelo === modelo)
  if (!c) throw new Error(`Captador fora do catálogo: ${modelo}`)
  const single = c.formato !== 'humbucker'
  const cores = single ? undefined : coresDe(c.marca)
  return {
    tipo: 'captador',
    id,
    nome,
    marca: c.marca,
    ...(c.formato === 'p90' && { formato: 'p90' as const }),
    bobinas: single
      ? [{ id: 'a', nome: 'Bobina', resistencia: c.resistencia }]
      : ['a', 'b'].map((b, i) => ({ id: b, nome: `Bobina ${i + 1}`, resistencia: c.resistencia / 2 })),
    origem: { selo: c.selo, fonte: `${c.fonte}, ${c.modelo}${single ? '' : '. Bobinas supostas iguais'}` },
    ...(c.indutancia !== undefined && {
      indutancia: { valor: c.indutancia, origem: { selo: c.selo, fonte: `${c.fonte}, ${c.modelo}, a 120 Hz` } },
    }),
    ...(cores && { cores }),
  }
}

/** Rascunho de cadastro a partir de um item do catálogo. `null` se não for captador. */
export function copiarDoCatalogo(chave: string): Omit<CaptadorProprio, 'id'> | null {
  const c = captadores.find((x) => x.modelo === chave)
  if (!c) return null
  const cores = c.formato === 'humbucker' ? coresDe(c.marca) : undefined
  return {
    nome: `${c.modelo} (cópia)`,
    marca: c.marca,
    formato: c.formato,
    resistencias: [c.resistencia],
    ...(c.indutancia !== undefined && { indutancia: c.indutancia }),
    fonte: 'copia',
    copiadoDe: `${c.modelo}, ${c.selo.toLowerCase()} por ${c.fonte}`,
    ...(cores && { cores }),
  }
}

const NOMES_DE_CAPTADOR = ['Ponte', 'Meio', 'Braço', 'Captador']

const PROPRIO = 'meu:'

export const itemProprio = (c: CaptadorProprio): ItemCatalogo => ({
  chave: `${PROPRIO}${c.id}`,
  familia: c.formato,
  rotulo: c.nome,
  detalhe: formatarResistencia(c.resistencias.reduce((s, r) => s + r, 0)),
  nomes: NOMES_DE_CAPTADOR,
  criar: (id, nome) => criarProprio(c, id, nome),
})

/** Procura no catálogo e nos captadores da pessoa. */
export function acharItem(chave: string): ItemCatalogo | undefined {
  if (!chave.startsWith(PROPRIO)) return catalogo.find((i) => i.chave === chave)
  const meu = useCadastro.getState().captadores.find((c) => c.id === chave.slice(PROPRIO.length))
  return meu && itemProprio(meu)
}

export const GRUPOS = ['Captadores', 'Controles', 'Componentes', 'Saída e terra'] as const

export interface Familia {
  id: Formato | 'potenciometro' | 'seletora' | 'push-pull' | 'capacitor' | 'resistor' | 'jack' | 'terra' | 'emenda'
  grupo: (typeof GRUPOS)[number]
  nome: string
}

/** Um desenho por família na lista de peças. Com mais de um item, a pessoa escolhe qual. */
export const FAMILIAS: Familia[] = [
  ...(Object.keys(FORMATOS) as Formato[]).map((id): Familia => ({ id, grupo: 'Captadores', nome: FORMATOS[id] })),
  { id: 'potenciometro', grupo: 'Controles', nome: 'Potenciômetro' },
  { id: 'push-pull', grupo: 'Controles', nome: 'Potenciômetro push-pull' },
  { id: 'seletora', grupo: 'Controles', nome: 'Chave seletora' },
  { id: 'capacitor', grupo: 'Componentes', nome: 'Capacitor' },
  { id: 'resistor', grupo: 'Componentes', nome: 'Resistor' },
  { id: 'jack', grupo: 'Saída e terra', nome: 'Jack' },
  { id: 'terra', grupo: 'Saída e terra', nome: 'Terra' },
  { id: 'emenda', grupo: 'Saída e terra', nome: 'Emenda' },
]

export const ehCaptador = (f: Familia): f is Familia & { id: Formato } => f.id in FORMATOS

export const itensDa = (f: Familia): ItemCatalogo[] => catalogo.filter((i) => i.familia === f.id)

export interface ItemCatalogo {
  chave: string
  familia: Familia['id']
  rotulo: string
  detalhe: string
  /** Nomes sugeridos, em ordem. O primeiro livre é usado. */
  nomes: string[]
  criar: (id: string, nome: string) => Peca
}

const curvaCts: Origem = { selo: 'Aproximado', fonte: 'Curva A da CTS 450G, usada como referência' }
const valorBourns: Origem = { selo: 'Fabricante', fonte: 'Valor padrão da Bourns PDB183-GTR' }
const valorCts: Origem = { selo: 'Fabricante', fonte: 'Valor padrão da CTS 450G' }
const dimarzio: Origem = { selo: 'Fabricante', fonte: 'Diagrama HSH da DiMarzio, 10/2023' }
const partida: Origem = { selo: 'Aproximado', fonte: 'Valor de partida. Ajuste para a sua peça' }

const pot = (
  chave: string,
  funcao: 'volume' | 'tone',
  rotulo: string,
  resistencia: number,
  puxa = false,
): ItemCatalogo => ({
  chave,
  familia: puxa ? 'push-pull' : 'potenciometro',
  rotulo,
  detalhe: `${formatarResistencia(resistencia)}, comum com ${resistencia === 250e3 ? 'singles' : 'humbuckers'}`,
  nomes: [rotulo],
  criar: (id, nome) => ({
    tipo: 'potenciometro',
    id,
    nome,
    funcao,
    resistencia,
    curva: 'audio10',
    origem: puxa ? valorBourns : valorCts,
    origemCurva: curvaCts,
    ...(puxa && { pushPull: pushPull() }),
  }),
})

export const catalogo: ItemCatalogo[] = [
  ...captadores.map(
    (c): ItemCatalogo => ({
      chave: c.modelo,
      familia: c.formato,
      rotulo: c.modelo,
      detalhe: `${formatarResistencia(c.resistencia)}, ${c.selo.toLowerCase()}`,
      nomes: NOMES_DE_CAPTADOR,
      criar: (id, nome) => captadorDoCatalogo(c.modelo, id, nome),
    }),
  ),
  pot('volume', 'volume', 'Volume', 500e3),
  pot('volume-250', 'volume', 'Volume', 250e3),
  pot('tone', 'tone', 'Tone', 500e3),
  pot('tone-250', 'tone', 'Tone', 250e3),
  pot('volume-push-pull', 'volume', 'Volume', 500e3, true),
  pot('volume-push-pull-250', 'volume', 'Volume', 250e3, true),
  pot('tone-push-pull', 'tone', 'Tone', 500e3, true),
  pot('tone-push-pull-250', 'tone', 'Tone', 250e3, true),
  {
    chave: 'blade5',
    familia: 'seletora',
    rotulo: 'Lâmina de 5 posições',
    detalhe: '2 polos, como na Strat',
    nomes: ['Chave'],
    criar: blade5,
  },
  {
    chave: 'blade3',
    familia: 'seletora',
    rotulo: 'Lâmina de 3 posições',
    detalhe: '2 polos, como na Tele',
    nomes: ['Chave'],
    criar: blade3,
  },
  {
    chave: 'toggle3',
    familia: 'seletora',
    rotulo: 'Toggle de 3 posições',
    detalhe: '2 captadores, como na Les Paul',
    nomes: ['Toggle'],
    criar: toggle3,
  },
  {
    chave: 'capacitor',
    familia: 'capacitor',
    rotulo: 'Capacitor',
    detalhe: '22 nF',
    nomes: ['Capacitor'],
    criar: (id, nome) => ({ tipo: 'capacitor', id, nome, capacitancia: 22e-9, origem: dimarzio }),
  },
  {
    chave: 'resistor',
    familia: 'resistor',
    rotulo: 'Resistor',
    detalhe: '100 kΩ, ajuste depois',
    nomes: ['Resistor'],
    criar: (id, nome) => ({ tipo: 'resistor', id, nome, resistencia: 100e3, origem: partida }),
  },
  {
    chave: 'jack',
    familia: 'jack',
    rotulo: 'Jack',
    detalhe: 'Um por projeto',
    nomes: ['Jack'],
    criar: (id, nome) => ({ tipo: 'jack', id, nome }),
  },
  {
    chave: 'terra',
    familia: 'terra',
    rotulo: 'Terra',
    detalhe: 'Carcaça, ponte, blindagem',
    nomes: ['Terra'],
    criar: (id, nome) => ({ tipo: 'ponto', id, nome, aterramento: true }),
  },
  {
    chave: 'emenda',
    familia: 'emenda',
    rotulo: 'Emenda',
    detalhe: 'Junta fios no ar',
    nomes: ['Emenda'],
    criar: (id, nome) => ({ tipo: 'ponto', id, nome }),
  },
]
