import { z } from 'zod'
import { blade3, blade5, pushPull, toggle3 } from '../modelos/chaves.ts'
import type { Captador, Origem, Peca } from '../motor/tipos.ts'
import { criarProprio, useCadastro, type CaptadorProprio } from '../projeto/cadastro.ts'
import { CORES_DE_FIO } from '../projeto/esquema.ts'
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
      formato: z.enum(['humbucker', 'single']),
      resistencia: z.number().positive(),
      /** Henries, medidos a 120 Hz. */
      indutancia: z.number().positive(),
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
  const single = c.formato === 'single'
  const cores = single ? undefined : coresDe(c.marca)
  return {
    tipo: 'captador',
    id,
    nome,
    marca: c.marca,
    bobinas: single
      ? [{ id: 'a', nome: 'Bobina', resistencia: c.resistencia }]
      : ['a', 'b'].map((b, i) => ({ id: b, nome: `Bobina ${i + 1}`, resistencia: c.resistencia / 2 })),
    origem: { selo: c.selo, fonte: `${c.fonte}, ${c.modelo}${single ? '' : '. Bobinas supostas iguais'}` },
    indutancia: { valor: c.indutancia, origem: { selo: c.selo, fonte: `${c.fonte}, ${c.modelo}, a 120 Hz` } },
    ...(cores && { cores }),
  }
}

/** Rascunho de cadastro a partir de um item do catálogo. `null` se não for captador. */
export function copiarDoCatalogo(chave: string): Omit<CaptadorProprio, 'id'> | null {
  const c = captadores.find((x) => x.modelo === chave)
  if (!c) return null
  const cores = c.formato === 'single' ? undefined : coresDe(c.marca)
  return {
    nome: `${c.modelo} (cópia)`,
    marca: c.marca,
    formato: c.formato,
    resistencias: [c.resistencia],
    indutancia: c.indutancia,
    fonte: 'copia',
    copiadoDe: `${c.modelo}, ${c.selo.toLowerCase()} por ${c.fonte}`,
    ...(cores && { cores }),
  }
}

const NOMES_DE_CAPTADOR = ['Ponte', 'Meio', 'Braço', 'Captador']
const detalheDeCaptador = (formato: 'humbucker' | 'single', ohms: number) =>
  `${formato === 'single' ? 'Single' : 'Humbucker'}, ${(ohms / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kΩ`

const PROPRIO = 'meu:'

export const itemProprio = (c: CaptadorProprio): ItemCatalogo => ({
  chave: `${PROPRIO}${c.id}`,
  grupo: 'Captadores',
  rotulo: c.nome,
  detalhe: detalheDeCaptador(c.formato, c.resistencias.reduce((s, r) => s + r, 0)),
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

export interface ItemCatalogo {
  chave: string
  grupo: (typeof GRUPOS)[number]
  rotulo: string
  detalhe: string
  /** Nomes sugeridos, em ordem. O primeiro livre é usado. */
  nomes: string[]
  criar: (id: string, nome: string) => Peca
}

const curvaCts: Origem = { selo: 'Aproximado', fonte: 'Curva A da CTS 450G, usada como referência' }
const valorCts: Origem = { selo: 'Fabricante', fonte: 'Valor padrão da CTS 450G' }
const dimarzio: Origem = { selo: 'Fabricante', fonte: 'Diagrama HSH da DiMarzio, 10/2023' }
const partida: Origem = { selo: 'Aproximado', fonte: 'Valor de partida. Ajuste para a sua peça' }

const pot = (funcao: 'volume' | 'tone', rotulo: string): ItemCatalogo => ({
  chave: funcao,
  grupo: 'Controles',
  rotulo,
  detalhe: '500 kΩ',
  nomes: [rotulo],
  criar: (id, nome) => ({
    tipo: 'potenciometro',
    id,
    nome,
    funcao,
    resistencia: 500e3,
    curva: 'audio10',
    origem: valorCts,
    origemCurva: curvaCts,
  }),
})

export const catalogo: ItemCatalogo[] = [
  ...captadores.map(
    (c): ItemCatalogo => ({
      chave: c.modelo,
      grupo: 'Captadores',
      rotulo: c.modelo,
      detalhe: detalheDeCaptador(c.formato, c.resistencia),
      nomes: NOMES_DE_CAPTADOR,
      criar: (id, nome) => captadorDoCatalogo(c.modelo, id, nome),
    }),
  ),
  pot('volume', 'Volume'),
  pot('tone', 'Tone'),
  {
    chave: 'blade5',
    grupo: 'Controles',
    rotulo: 'Chave de 5 posições',
    detalhe: 'Lâmina, 2 polos',
    nomes: ['Chave'],
    criar: blade5,
  },
  {
    chave: 'blade3',
    grupo: 'Controles',
    rotulo: 'Chave de 3 posições',
    detalhe: 'Lâmina, 2 polos',
    nomes: ['Chave'],
    criar: blade3,
  },
  {
    chave: 'toggle3',
    grupo: 'Controles',
    rotulo: 'Toggle de 3 posições',
    detalhe: 'Alavanca, 2 captadores',
    nomes: ['Toggle'],
    criar: toggle3,
  },
  {
    chave: 'push-pull',
    grupo: 'Controles',
    rotulo: 'Push-pull',
    detalhe: 'Só a chave, 6 pinos. Some um Volume ou Tone',
    nomes: ['Push-pull'],
    criar: pushPull,
  },
  {
    chave: 'capacitor',
    grupo: 'Componentes',
    rotulo: 'Capacitor',
    detalhe: '22 nF',
    nomes: ['Capacitor'],
    criar: (id, nome) => ({ tipo: 'capacitor', id, nome, capacitancia: 22e-9, origem: dimarzio }),
  },
  {
    chave: 'resistor',
    grupo: 'Componentes',
    rotulo: 'Resistor',
    detalhe: 'Valor a definir',
    nomes: ['Resistor'],
    criar: (id, nome) => ({ tipo: 'resistor', id, nome, resistencia: 100e3, origem: partida }),
  },
  {
    chave: 'jack',
    grupo: 'Saída e terra',
    rotulo: 'Jack',
    detalhe: 'Um por projeto',
    nomes: ['Jack'],
    criar: (id, nome) => ({ tipo: 'jack', id, nome }),
  },
  {
    chave: 'terra',
    grupo: 'Saída e terra',
    rotulo: 'Terra',
    detalhe: 'Carcaça, ponte, blindagem',
    nomes: ['Terra'],
    criar: (id, nome) => ({ tipo: 'ponto', id, nome, aterramento: true }),
  },
  {
    chave: 'emenda',
    grupo: 'Saída e terra',
    rotulo: 'Emenda',
    detalhe: 'Junta fios no ar',
    nomes: ['Emenda'],
    criar: (id, nome) => ({ tipo: 'ponto', id, nome }),
  },
]
