import { z } from 'zod'
import { blade3, blade5, miniToggle, pushPull, superSwitch5, toggle3 } from '../modelos/chaves.ts'
import type { Captador, Dieletrico, Origem, Peca, Preamp, Selo, Tensao } from '../motor/tipos.ts'
import { criarProprio, useCadastro, type CaptadorProprio } from '../projeto/cadastro.ts'
import { CORES_DE_FIO, dadosDoAtivo } from '../projeto/esquema.ts'
import { criarPreamp, usePreamps, type PreampProprio } from '../projeto/preamps.ts'
import {
  ehPiezo,
  FORMATOS,
  instrumentoDoFormato,
  marcasDoFormato,
  nomesDasBobinas,
  pecaDoAtivo,
  TODOS_OS_FORMATOS,
  type Formato,
  type Instrumento,
} from '../projeto/formatos.ts'
import { formatarCapacitancia, formatarResistencia, valorDoCaptador } from '../projeto/textos.ts'
import bruto from './captadores.json'
import brutoCores from './cores.json'
import { PREAMP_GENERICO, PREAMPS, preampDoCatalogo, type PreampDoCatalogo } from './preamps.ts'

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
      formato: z.enum(TODOS_OS_FORMATOS),
      /** Do captador inteiro, com as bobinas em série. Só o piezo não tem. */
      resistencia: z.number().positive().optional(),
      /** Farads. Só no piezo. */
      capacitancia: z.number().positive().optional(),
      /** Duas bobinas já unidas por dentro. */
      condutores: z.literal(2).optional(),
      /** Henries. Ausente: a fonte não informa. */
      indutancia: z.number().positive().optional(),
      /** Frequência em que a indutância foi medida, quando a fonte diz. */
      hertz: z.number().positive().optional(),
      /** Captador ativo: sem resistência nem capacitância. */
      ativo: dadosDoAtivo.optional(),
      /** Cores dos fios que a ficha deste modelo dá, quando não são as da marca. */
      cores: z.record(z.string(), z.enum(CORES_DE_FIO)).optional(),
      selo,
      fonte: z.string(),
    }).refine((c) => c.ativo ? !c.resistencia && !c.capacitancia && !c.indutancia && !c.condutores : (ehPiezo(c.formato) ? c.capacitancia && !c.resistencia : c.resistencia && !c.capacitancia)),
  )
  .parse(bruto)

const coresDe = (c: (typeof captadores)[number]) =>
  c.cores ?? (c.formato === 'humbucker' ? CORES_POR_MARCA.find((m) => m.marca === c.marca)?.cores : undefined)

/** Captador do catálogo, pronto para a bancada ou para um modelo. */
export function captadorDoCatalogo(modelo: string, id: string, nome: string): Captador {
  const c = captadores.find((x) => x.modelo === modelo)
  if (!c) throw new Error(`Captador fora do catálogo: ${modelo}`)
  const nomes = nomesDasBobinas(c.formato)
  const cores = coresDe(c)
  if (c.ativo) {
    const origem = { selo: c.selo, fonte: `${c.fonte}, ${c.modelo}` }
    return { tipo: 'captador', id, nome, marca: c.marca, modelo: c.modelo, ...pecaDoAtivo(c.formato, c.ativo), origem, ...(cores && { cores }) }
  }
  return {
    tipo: 'captador',
    id,
    nome,
    marca: c.marca,
    modelo: c.modelo,
    ...(c.condutores && { condutores: c.condutores }),
    ...marcasDoFormato(c.formato),
    bobinas: nomes.map((n, i) => ({ id: 'ab'[i]!, nome: n, ...(c.capacitancia ? { capacitancia: c.capacitancia } : { resistencia: c.resistencia! / nomes.length }) })),
    origem: { selo: c.selo, fonte: `${c.fonte}, ${c.modelo}${nomes.length > 1 ? '. Bobinas supostas iguais' : ''}` },
    ...(c.indutancia !== undefined && {
      indutancia: { valor: c.indutancia, origem: { selo: c.selo, fonte: `${c.fonte}, ${c.modelo}${c.hertz ? `, a ${c.hertz} Hz` : ''}` } },
    }),
    ...(cores && { cores }),
  }
}

/** Projetos antigos não guardam o modelo, mas a fonte da resistência o cita. */
export const modeloPelaFonte = (p: Captador): string | undefined =>
  captadores.find((c) => [`${c.fonte}, ${c.modelo}`, `${c.fonte}, ${c.modelo}. Bobinas supostas iguais`].includes(p.origem.fonte))?.modelo

/** Rascunho de cadastro a partir de um item do catálogo. `null` se não for captador. */
export function copiarDoCatalogo(chave: string): Omit<CaptadorProprio, 'id'> | null {
  const c = captadores.find((x) => x.modelo === chave)
  if (!c) return null
  const cores = coresDe(c)
  return {
    nome: `${c.modelo} (cópia)`,
    marca: c.marca,
    formato: c.formato,
    resistencias: c.resistencia ? [c.resistencia] : [],
    ...(c.ativo && { ativo: c.ativo }),
    ...(c.capacitancia && { capacitancia: c.capacitancia }),
    ...(c.condutores && { condutores: c.condutores }),
    ...(c.indutancia !== undefined && { indutancia: c.indutancia }),
    fonte: 'copia',
    copiadoDe: `${c.modelo}, ${c.selo.toLowerCase()} por ${c.fonte}`,
    ...(cores && { cores }),
  }
}

const nomesPara = (f: Formato) =>
  ehPiezo(f) ? ['Piezo'] : instrumentoDoFormato(f) === 'violao' ? ['Captador de boca'] : ['Ponte', 'Meio', 'Braço', 'Captador']

const PROPRIO = 'meu:'

export const itemProprio = (c: CaptadorProprio): ItemCatalogo => ({
  chave: `${PROPRIO}${c.id}`,
  familia: c.formato,
  rotulo: c.nome,
  detalhe: valorDoCaptador(criarProprio(c, 'x', '')),
  nomes: nomesPara(c.formato),
  criar: (id, nome) => criarProprio(c, id, nome),
})

const PREAMP_PROPRIO = 'meu-preamp:'

/** "2 entradas, 9 ou 18 V, 3 controles". */
export const resumirPreamp = (p: Pick<Preamp, 'entradas' | 'tensoes' | 'controles'>): string =>
  [
    p.entradas === 1 ? '1 entrada' : '2 entradas',
    p.tensoes.length > 0 ? `${p.tensoes.join(' ou ')} V` : 'tensão não informada',
    p.controles.length === 0 ? 'sem controles' : p.controles.length === 1 ? '1 controle' : `${p.controles.length} controles`,
  ].join(', ')

export const itemPreampProprio = (p: PreampProprio): ItemCatalogo => ({
  chave: `${PREAMP_PROPRIO}${p.id}`,
  familia: 'preamp',
  rotulo: p.nome,
  detalhe: resumirPreamp(p),
  nomes: ['Preamp'],
  criar: (id, nome) => criarPreamp(p, id, nome),
})

const itemPreamp = (p: PreampDoCatalogo): ItemCatalogo => ({
  chave: p.modelo,
  familia: 'preamp',
  rotulo: p.modelo,
  detalhe: resumirPreamp(p),
  nomes: ['Preamp'],
  criar: (id, nome) => preampDoCatalogo(p.modelo, id, nome),
})

/** Rascunho de cadastro a partir de um preamp do catálogo. `null` se não for preamp. */
export function copiarPreamp(chave: string): Omit<PreampProprio, 'id'> | null {
  const p = [PREAMP_GENERICO, ...PREAMPS].find((x) => x.modelo === chave)
  if (!p) return null
  const { modelo, origem, ...resto } = p
  return { ...resto, nome: `${modelo} (cópia)`, fonte: 'copia', copiadoDe: `${modelo}, ${origem.selo.toLowerCase()} por ${origem.fonte}` }
}

/** Procura no catálogo e nas peças cadastradas pela pessoa. */
export function acharItem(chave: string): ItemCatalogo | undefined {
  if (chave.startsWith(PREAMP_PROPRIO)) {
    const meu = usePreamps.getState().itens.find((p) => p.id === chave.slice(PREAMP_PROPRIO.length))
    return meu && itemPreampProprio(meu)
  }
  if (!chave.startsWith(PROPRIO)) return catalogo.find((i) => i.chave === chave)
  const meu = useCadastro.getState().itens.find((c) => c.id === chave.slice(PROPRIO.length))
  return meu && itemProprio(meu)
}

export const GRUPOS = ['Captadores', 'Controles', 'Capacitores', 'Resistores', 'Preamp e bateria', 'Saída e terra'] as const

/** Só cabe um jack no projeto, mono ou estéreo. */
export const ehJack = (f: Pick<Familia, 'id'>) => f.id === 'jack' || f.id === 'jack-estereo'

export interface Familia {
  id:
    | Formato
    | Dieletrico
    | 'potenciometro'
    | 'seletora'
    | 'push-pull'
    | 'mini-toggle'
    | 'resistor'
    | 'preamp'
    | 'bateria'
    | 'jack'
    | 'jack-estereo'
    | 'terra'
    | 'ponte-cordas'
    | 'emenda'
  grupo: (typeof GRUPOS)[number]
  nome: string
}

export const DIELETRICOS: Record<Dieletrico, string> = { ceramico: 'Cerâmico', 'papel-oleo': 'Papel em óleo' }

/** Um desenho por família na lista de peças. Com mais de um item, a pessoa escolhe qual. */
export const FAMILIAS: Familia[] = [
  ...TODOS_OS_FORMATOS.map((id): Familia => ({ id, grupo: 'Captadores', nome: FORMATOS[id] })),
  { id: 'potenciometro', grupo: 'Controles', nome: 'Potenciômetro' },
  { id: 'push-pull', grupo: 'Controles', nome: 'Potenciômetro push-pull' },
  { id: 'seletora', grupo: 'Controles', nome: 'Chave seletora' },
  { id: 'mini-toggle', grupo: 'Controles', nome: 'Mini toggle' },
  { id: 'ceramico', grupo: 'Capacitores', nome: DIELETRICOS.ceramico },
  { id: 'papel-oleo', grupo: 'Capacitores', nome: DIELETRICOS['papel-oleo'] },
  { id: 'resistor', grupo: 'Resistores', nome: 'Resistor' },
  { id: 'preamp', grupo: 'Preamp e bateria', nome: 'Preamp' },
  { id: 'bateria', grupo: 'Preamp e bateria', nome: 'Bateria' },
  { id: 'jack', grupo: 'Saída e terra', nome: 'Jack' },
  { id: 'jack-estereo', grupo: 'Saída e terra', nome: 'Jack estéreo' },
  { id: 'terra', grupo: 'Saída e terra', nome: 'Terra' },
  { id: 'ponte-cordas', grupo: 'Saída e terra', nome: 'Ponte das cordas' },
  { id: 'emenda', grupo: 'Saída e terra', nome: 'Emenda' },
]

export const ehCaptador = (f: Familia): f is Familia & { id: Formato } => f.id in FORMATOS

/** Captadores só do instrumento. As outras peças servem a todos. */
export const familiasDe = (grupo: Familia['grupo'], i: Instrumento): Familia[] =>
  FAMILIAS.filter((f) => f.grupo === grupo && (!ehCaptador(f) || instrumentoDoFormato(f.id) === i))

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
const valorEmg: Origem = { selo: 'Fabricante', fonte: 'Valor pedido na ficha EMG 0230-0127' }
const partida: Origem = { selo: 'Aproximado', fonte: 'Valor de partida. Ajuste para a sua peça' }

const pot = (
  chave: string,
  funcao: 'volume' | 'tone',
  rotulo: string,
  resistencia: number,
  puxa = false,
  deAtivo = false,
): ItemCatalogo => ({
  chave,
  familia: puxa ? 'push-pull' : 'potenciometro',
  rotulo,
  detalhe: `${formatarResistencia(resistencia)}, ${deAtivo ? 'para captador ativo' : `comum com ${resistencia === 250e3 ? 'singles' : 'humbuckers'}`}`,
  nomes: [rotulo],
  criar: (id, nome) => ({
    tipo: 'potenciometro',
    id,
    nome,
    funcao,
    resistencia,
    curva: 'audio10',
    origem: deAtivo ? valorEmg : puxa ? valorBourns : valorCts,
    origemCurva: curvaCts,
    ...(puxa && { pushPull: pushPull() }),
  }),
})

const potDeControle = (resistencia: number, curva: 'audio10' | 'linear', de: string): ItemCatalogo => ({
  chave: `controle-${resistencia / 1000}`,
  familia: 'potenciometro',
  rotulo: 'Controle de preamp',
  detalhe: `${formatarResistencia(resistencia)} ${curva === 'linear' ? 'linear' : 'áudio'}, como no ${de}`,
  nomes: ['Controle'],
  criar: (id, nome) => {
    const origem: Origem = { selo: 'Fabricante', fonte: `Valor pedido no diagrama do ${de}` }
    return { tipo: 'potenciometro', id, nome, funcao: 'outro', resistencia, curva, origem, origemCurva: curva === 'linear' ? origem : curvaCts }
  },
})

const bateria = (tensao: Tensao): ItemCatalogo => ({
  chave: `bateria-${tensao}`,
  familia: 'bateria',
  rotulo: `Bateria de ${tensao} V`,
  detalhe: tensao === 9 ? 'Uma de 9 V' : 'Duas de 9 V em série, numa peça só',
  nomes: ['Bateria'],
  criar: (id, nome) => ({ tipo: 'bateria', id, nome, tensao, origem: { selo: 'Aproximado', fonte: 'Tensão nominal' } }),
})

interface DadosDoCapacitor {
  chave: string
  familia: Dieletrico
  nF: number
  volts: number
  /** Em %, para os dois lados. Ausente: a fonte não informa. */
  tolerancia?: number
  de: string
  selo: Selo
  fonte: string
}

const CAPACITORES: DadosDoCapacitor[] = [
  { chave: 'capacitor', familia: 'ceramico', nF: 22, volts: 100, tolerancia: 20, de: 'comum com humbuckers', selo: 'Aproximado', fonte: 'Tensão e tolerância como as do disco de 50 nF da Fender. Confira no seu' },
  { chave: 'ceramico-47', familia: 'ceramico', nF: 47, volts: 50, de: 'comum com singles', selo: 'Aproximado', fonte: 'Disco de 47 nF da Warmoth, por resumo de busca' },
  { chave: 'ceramico-50', familia: 'ceramico', nF: 50, volts: 100, tolerancia: 20, de: 'Fender', selo: 'Aproximado', fonte: 'Peça 0015552049 da Fender, por resumo de busca' },
  { chave: 'oleo-22-emerson', familia: 'papel-oleo', nF: 22, volts: 300, tolerancia: 10, de: 'Emerson', selo: 'Aproximado', fonte: 'Emerson, pelas lojas StewMac e Guitar Center' },
  { chave: 'oleo-47-emerson', familia: 'papel-oleo', nF: 47, volts: 300, de: 'Emerson', selo: 'Aproximado', fonte: 'Emerson, pela loja StewMac' },
  { chave: 'oleo-15-emerson', familia: 'papel-oleo', nF: 15, volts: 300, de: 'Emerson', selo: 'Aproximado', fonte: 'Emerson, pela loja StewMac' },
  { chave: 'oleo-22-dimarzio', familia: 'papel-oleo', nF: 22, volts: 50, tolerancia: 10, de: 'DiMarzio EP1022OF', selo: 'Fabricante', fonte: 'Página do EP1022OF da DiMarzio, que diz óleo mineral, sem citar papel' },
  { chave: 'oleo-22-jupiter', familia: 'papel-oleo', nF: 22, volts: 400, tolerancia: 10, de: 'Jupiter Bumblebee', selo: 'Aproximado', fonte: 'Jupiter, pelas lojas Thomann e Northwest Guitars, por resumo de busca' },
  { chave: 'oleo-22-hosco', familia: 'papel-oleo', nF: 22, volts: 630, tolerancia: 10, de: 'Hosco', selo: 'Aproximado', fonte: 'Hosco, pela loja Northwest Guitars' },
]

const itemCapacitor = (c: DadosDoCapacitor): ItemCatalogo => {
  const origem: Origem = { selo: c.selo, fonte: c.fonte }
  return {
    chave: c.chave,
    familia: c.familia,
    rotulo: `${formatarCapacitancia(c.nF / 1e9)}, ${c.volts} V`,
    detalhe: `${c.tolerancia ? `±${c.tolerancia}%, ` : ''}${c.de}`,
    nomes: ['Capacitor'],
    criar: (id, nome) => ({
      tipo: 'capacitor',
      id,
      nome,
      capacitancia: c.nF / 1e9,
      origem,
      dieletrico: c.familia,
      tensao: { valor: c.volts, origem },
      ...(c.tolerancia && { tolerancia: { menos: c.tolerancia, mais: c.tolerancia, origem } }),
    }),
  }
}

export const catalogo: ItemCatalogo[] = [
  ...captadores.map(
    (c): ItemCatalogo => ({
      chave: c.modelo,
      familia: c.formato,
      rotulo: c.modelo,
      detalhe: `${valorDoCaptador(captadorDoCatalogo(c.modelo, 'x', ''))}, ${c.selo.toLowerCase()}`,
      nomes: nomesPara(c.formato),
      criar: (id, nome) => captadorDoCatalogo(c.modelo, id, nome),
    }),
  ),
  pot('volume', 'volume', 'Volume', 500e3),
  pot('volume-250', 'volume', 'Volume', 250e3),
  pot('volume-25', 'volume', 'Volume', 25e3, false, true),
  pot('tone', 'tone', 'Tone', 500e3),
  pot('tone-250', 'tone', 'Tone', 250e3),
  pot('tone-25', 'tone', 'Tone', 25e3, false, true),
  pot('volume-push-pull', 'volume', 'Volume', 500e3, true),
  pot('volume-push-pull-250', 'volume', 'Volume', 250e3, true),
  pot('tone-push-pull', 'tone', 'Tone', 500e3, true),
  pot('tone-push-pull-250', 'tone', 'Tone', 250e3, true),
  potDeControle(25e3, 'audio10', 'Aguilar OBP-1'),
  potDeControle(50e3, 'linear', 'Aguilar OBP-3'),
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
    chave: 'super5',
    familia: 'seletora',
    rotulo: 'Super Switch, 5 posições',
    detalhe: '4 polos, 24 terminais',
    nomes: ['Chave'],
    criar: superSwitch5,
  },
  {
    chave: 'mini-toggle',
    familia: 'mini-toggle',
    rotulo: 'Mini toggle on-on',
    detalhe: '2 posições, 6 terminais. Fase, split e outras',
    nomes: ['Mini toggle'],
    criar: miniToggle,
  },
  ...CAPACITORES.map(itemCapacitor),
  {
    chave: 'resistor',
    familia: 'resistor',
    rotulo: 'Resistor',
    detalhe: '100 kΩ, ajuste depois',
    nomes: ['Resistor'],
    criar: (id, nome) => ({ tipo: 'resistor', id, nome, resistencia: 100e3, origem: partida }),
  },
  {
    chave: 'jack-estereo',
    familia: 'jack-estereo',
    rotulo: 'Jack estéreo',
    detalhe: 'Ponta, anel e manga. O anel liga a bateria',
    nomes: ['Jack'],
    criar: (id, nome) => ({ tipo: 'jack', id, nome, estereo: true }),
  },
  ...[PREAMP_GENERICO, ...PREAMPS].map(itemPreamp),
  bateria(9),
  bateria(18),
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
    detalhe: 'Carcaça e blindagem',
    nomes: ['Terra'],
    criar: (id, nome) => ({ tipo: 'ponto', id, nome, aterramento: true }),
  },
  {
    chave: 'ponte-cordas',
    familia: 'ponte-cordas',
    rotulo: 'Ponte das cordas',
    detalhe: 'Leva as cordas ao terra. Não muda o teste',
    nomes: ['Ponte das cordas'],
    criar: (id, nome) => ({ tipo: 'ponto', id, nome, aterramento: true, formato: 'ponte' }),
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
