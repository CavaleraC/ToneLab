import { z } from 'zod'
import { seletorDe, validarPecasEFios } from '../motor/testar.ts'
import { ErroDeCircuito, type Circuito, type Peca } from '../motor/tipos.ts'
import { instrumentoDe } from './formatos.ts'

export const CORES_DE_FIO = ['vermelho', 'preto', 'branco', 'verde', 'azul', 'amarelo', 'cinza', 'laranja', 'violeta', 'marrom'] as const
export type CorDeFio = (typeof CORES_DE_FIO)[number]

/** `verde` ou, com listra, `verde/laranja`. `null` se não for cor de fio. */
export function lerCorDeFio(texto: string): { cor: CorDeFio; listra?: CorDeFio } | null {
  const [cor, listra, ...resto] = texto.split('/')
  const ehCor = (c: string | undefined): c is CorDeFio => (CORES_DE_FIO as readonly (string | undefined)[]).includes(c)
  if (!ehCor(cor) || resto.length > 0 || (listra !== undefined && !ehCor(listra))) return null
  return listra ? { cor, listra } : { cor }
}

export const CORES_DE_CAPACITOR = ['laranja', 'azul', 'branco', 'verde', 'vermelho', 'amarelo', 'preto'] as const
export type CorDeCapacitor = (typeof CORES_DE_CAPACITOR)[number]

/** Nomes por extenso. Nos pinos, só N e S. */
export const BOBINAS_DO_HUMBUCKER = ['North Coil', 'South Coil'] as const

const origem = z.object({ selo: z.enum(['Fabricante', 'Medido', 'Seu', 'Aproximado']), fonte: z.string() })
const base = { id: z.string().regex(/^[a-z0-9-]+$/), nome: z.string() }
/** Ohms ou farads. A faixa larga só barra números que estouram a conta. */
const positivo = z.number().min(1e-18).max(1e12)

const valor = z.object({ valor: positivo, origem })
const cordas = z.number().int().min(4).max(8)
/** Comum ao projeto e ao cadastro de captadores. */
export const dadosDoAtivo = z.object({
  saida: positivo.optional(),
  tensaoMaxima: positivo.optional(),
  consumo: positivo.optional(),
  potenciometro: positivo.optional(),
  cordasSoltas: z.literal(true).optional(),
  barras: z.enum(['uma', 'divididas']).optional(),
})
const captador = z.object({
  tipo: z.literal('captador'),
  ...base,
  bobinas: z.array(z.union([z.object({ ...base, resistencia: positivo }), z.object({ ...base, capacitancia: positivo }), z.strictObject(base)])).min(1),
  ativo: dadosDoAtivo.optional(),
  origem,
  marca: z.string().optional(),
  modelo: z.string().optional(),
  formato: z.enum(['p90', 'precision', 'jazz', 'musicman', 'soapbar', 'rastilho', 'contato', 'contato3', 'boca', 'boca-hum']).optional(),
  cordas: cordas.optional(),
  condutores: z.literal(2).optional(),
  internas: z.literal('paralelo').optional(),
  semShield: z.literal(true).optional(),
  polaridadeInvertida: z.boolean().optional(),
  indutancia: valor.optional(),
  capacitancia: valor.optional(),
  cores: z.record(z.string(), z.enum(CORES_DE_FIO)).optional(),
  observacao: z.string().optional(),
})

const contatos = {
  terminais: z.array(z.string()),
  posicoes: z
    .array(z.object({ nome: z.string(), contatos: z.array(z.tuple([z.string(), z.string()])) }))
    .min(1),
}

const tensao = z.union([z.literal(9), z.literal(18)])
/** Comuns ao projeto e ao cadastro de preamps. Quais fios cada controle pode ter: `validarPreamp`. */
export const camposDoPreamp = {
  marca: z.string().optional(),
  entradas: z.union([z.literal(1), z.literal(2)]),
  tensoes: z.array(tensao),
  aceita: z.enum(['passivo', 'ativo', 'ambos']).optional(),
  controles: z.array(
    z.object({
      ...base,
      tipo: z.enum(['placa', 'pot', 'chave']),
      fios: z.array(z.string()),
      resistencia: positivo.optional(),
      curva: z.enum(['linear', 'audio10']).optional(),
      opcional: z.literal(true).optional(),
    }),
  ),
  iguais: z.array(z.tuple([z.string(), z.string()])).optional(),
  cores: z.record(z.string(), z.string().refine((c) => lerCorDeFio(c) !== null)).optional(),
  observacao: z.string().optional(),
}

const peca: z.ZodType<Peca> = z.discriminatedUnion('tipo', [
  captador,
  z.object({
    tipo: z.literal('potenciometro'),
    ...base,
    resistencia: positivo,
    curva: z.enum(['linear', 'audio10']),
    funcao: z.enum(['volume', 'tone', 'outro']),
    origem,
    origemCurva: origem,
    pushPull: z.object({ ...contatos, origem }).optional(),
  }),
  z.object({
    tipo: z.literal('chave'),
    ...base,
    ...contatos,
    formato: z.enum(['lamina', 'super', 'toggle', 'mini', 'push-pull']).optional(),
    origem: origem.optional(),
  }),
  z.object({
    tipo: z.literal('capacitor'),
    ...base,
    capacitancia: positivo,
    origem,
    dieletrico: z.enum(['ceramico', 'papel-oleo']).optional(),
    tensao: valor.optional(),
    tolerancia: z.object({ menos: z.number().positive().max(100), mais: z.number().positive().max(1000), origem }).optional(),
    cor: z.enum(CORES_DE_CAPACITOR).optional(),
  }),
  z.object({ tipo: z.literal('resistor'), ...base, resistencia: positivo, origem }),
  z.object({ tipo: z.literal('jack'), ...base, estereo: z.literal(true).optional() }),
  z.object({ tipo: z.literal('bateria'), ...base, tensao, origem }),
  z.object({ tipo: z.literal('preamp'), ...base, modelo: z.string().optional(), ...camposDoPreamp, origem }),
  z.object({ tipo: z.literal('ponto'), ...base, aterramento: z.boolean().optional(), formato: z.literal('ponte').optional(), cordas: cordas.optional() }),
])

const fio = z.object({ id: z.string(), de: z.string(), para: z.string(), cor: z.enum(CORES_DE_FIO), listra: z.enum(CORES_DE_FIO).optional() })
export type Fio = z.infer<typeof fio>

const projeto = z
  .object({
    formato: z.literal('tonelab'),
    versao: z.literal(1),
    nome: z.string(),
    /** 2: peças realistas, com pinos embaixo. Ausente: projeto anterior, a ser rearrumado. */
    desenho: z.literal(2).optional(),
    pecas: z.array(peca),
    posicoes: z.record(z.string(), z.object({ x: z.number(), y: z.number() })),
    fios: z.array(fio),
    estado: z.object({
      chaves: z.record(z.string(), z.number()),
      giros: z.record(z.string(), z.number()),
    }),
    /** Quantas bobinas de cada captador devem soar em cada posição da chave. */
    objetivo: z
      .object({ chave: z.string(), linhas: z.array(z.record(z.string(), z.number().int().nonnegative())) })
      .nullable(),
  })
  .superRefine((p, ctx) => {
    const erro = (message: string) => ctx.addIssue({ code: 'custom', message })
    if (p.pecas.filter((x) => x.tipo === 'jack').length > 1) erro('O projeto tem mais de um jack.')
    if (new Set(p.fios.map((f) => f.id)).size !== p.fios.length) erro('Há dois fios com o mesmo id.')
    try {
      validarPecasEFios(circuitoDe(p))
    } catch (e) {
      if (!(e instanceof ErroDeCircuito)) throw e
      erro(e.message)
    }
  })

export type Projeto = z.infer<typeof projeto>
export type Objetivo = NonNullable<Projeto['objetivo']>

export function circuitoDe(p: Pick<Projeto, 'pecas' | 'fios'>): Circuito {
  return { pecas: p.pecas, fios: p.fios.map((f) => [f.de, f.para]) }
}

/** Descarta chaves e giros que não existem mais ou estão fora da faixa. */
export function estadoValido(p: Pick<Projeto, 'pecas' | 'estado'>): Projeto['estado'] {
  const chaves: Record<string, number> = {}
  const giros: Record<string, number> = {}
  for (const x of p.pecas) {
    const n = p.estado.chaves[x.id]
    const total = seletorDe(x)?.posicoes.length ?? 0
    if (n !== undefined && Number.isInteger(n) && n >= 1 && n <= total) chaves[x.id] = n
    if (x.tipo === 'potenciometro') {
      const g = p.estado.giros[x.id]
      if (g !== undefined && g >= 0 && g <= 1) giros[x.id] = g
    }
  }
  return { chaves, giros }
}

export class ErroDeArquivo extends Error {
  override name = 'ErroDeArquivo'
}

export function lerProjeto(texto: string): Projeto {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch {
    throw new ErroDeArquivo('O arquivo não é um projeto do Tone Lab ou está corrompido.')
  }
  if (typeof dados !== 'object' || dados === null || !('formato' in dados) || dados.formato !== 'tonelab') {
    throw new ErroDeArquivo('O arquivo não é um projeto do Tone Lab.')
  }
  if ('versao' in dados && typeof dados.versao === 'number' && dados.versao > 1) {
    throw new ErroDeArquivo('O arquivo foi salvo por uma versão mais nova do Tone Lab.')
  }
  const r = projeto.safeParse(dados)
  if (!r.success) {
    const i = r.error.issues[0]!
    throw new ErroDeArquivo(
      i.code === 'custom' ? `Projeto inválido: ${i.message}` : `Projeto inválido no campo "${i.path.join('.')}".`,
    )
  }
  return { ...r.data, pecas: cordasDaPonte(r.data.pecas.map(renomearBobinas)), estado: estadoValido(r.data) }
}

/** Projetos antigos não dizem quantas cordas a ponte tem: com captador de baixo, são 4. */
const cordasDaPonte = (pecas: Peca[]): Peca[] =>
  instrumentoDe({ pecas }) === 'baixo'
    ? pecas.map((x) => (x.tipo === 'ponto' && x.formato === 'ponte' && x.cordas === undefined ? { ...x, cordas: 4 } : x))
    : pecas

/** Projetos antigos chamavam as bobinas do humbucker de 1 e 2. */
function renomearBobinas(p: Peca): Peca {
  if (p.tipo !== 'captador' || p.bobinas.length !== 2) return p
  const antigos = ['Bobina 1', 'Bobina 2']
  return { ...p, bobinas: p.bobinas.map((b, i) => (b.nome === antigos[i] ? { ...b, nome: BOBINAS_DO_HUMBUCKER[i]! } : b)) }
}

export const gravarProjeto = (p: Projeto): string => JSON.stringify(p, null, 2)

export const projetoVazio = (): Projeto => ({
  formato: 'tonelab',
  versao: 1,
  nome: 'Novo projeto',
  desenho: 2,
  pecas: [],
  posicoes: {},
  fios: [],
  estado: { chaves: {}, giros: {} },
  objetivo: null,
})
