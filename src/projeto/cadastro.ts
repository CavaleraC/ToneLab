import { z } from 'zod'
import { create } from 'zustand'
import type { Captador, Origem } from '../motor/tipos.ts'
import { CORES_DE_FIO, ErroDeArquivo } from './esquema.ts'
import { ehPiezo, marcasDoFormato, nomesDasBobinas, temDuasBobinas, TODOS_OS_FORMATOS } from './formatos.ts'

/** Captadores cadastrados pela pessoa. Ficam no navegador; o projeto leva uma cópia. */

export const FONTES = {
  multimetro: 'Multímetro',
  embalagem: 'Embalagem',
  site: 'Site do fabricante',
  copia: 'Copiado do catálogo',
} as const
export type Fonte = keyof typeof FONTES

const positivo = z.number().min(1e-18).max(1e12)

const captadorProprio = z
  .object({
    id: z.string().min(1),
    nome: z.string().trim().min(1),
    marca: z.string().optional(),
    formato: z.enum(TODOS_OS_FORMATOS),
    /** Duas bobinas com dois fios: já vêm unidas por dentro e não há split. */
    condutores: z.literal(2).optional(),
    /** Só com dois fios. Ausente: em série. */
    internas: z.literal('paralelo').optional(),
    /** Ohms. Um valor = total. Dois = cada bobina, só para quem tem duas. Vazio no piezo. */
    resistencias: z.array(positivo).max(2),
    fonte: z.enum(['multimetro', 'embalagem', 'site', 'copia']),
    /** Origem dos valores quando `fonte` é `copia`. */
    copiadoDe: z.string().optional(),
    polaridadeInvertida: z.boolean().optional(),
    /** Henries e farads, do captador inteiro. Ausente = não informado. O piezo exige a capacitância. */
    indutancia: positivo.optional(),
    capacitancia: positivo.optional(),
    cores: z.record(z.string(), z.enum(CORES_DE_FIO)).optional(),
    observacao: z.string().optional(),
  })
  .refine((c) => (ehPiezo(c.formato) ? c.resistencias.length === 0 && c.capacitancia !== undefined : c.resistencias.length > 0), {
    message: 'O piezo pede a capacitância; os outros captadores, a resistência.',
  })
  .refine((c) => temDuasBobinas(c.formato) || ehPiezo(c.formato) || (c.resistencias.length === 1 && !c.condutores), {
    message: 'Este formato tem só uma bobina.',
  })
  .refine((c) => !c.internas || c.condutores === 2, { message: 'Bobinas em paralelo por dentro pedem dois fios.' })
export type CaptadorProprio = z.infer<typeof captadorProprio>

const arquivo = z.object({
  formato: z.literal('tonelab-captadores'),
  versao: z.literal(1),
  captadores: z.array(captadorProprio),
})

/** Peça completa e independente do cadastro. */
export function criarProprio(c: CaptadorProprio, id: string, nome: string): Captador {
  const daPessoa: Origem = {
    selo: 'Seu',
    fonte: c.fonte === 'copia' && c.copiadoDe ? `${FONTES.copia}: ${c.copiadoDe}` : FONTES[c.fonte],
  }
  const comuns = {
    tipo: 'captador' as const,
    id,
    nome,
    modelo: c.nome,
    ...(c.marca && { marca: c.marca }),
    ...marcasDoFormato(c.formato),
    ...(c.polaridadeInvertida && { polaridadeInvertida: true }),
    ...(c.cores && Object.keys(c.cores).length > 0 && { cores: c.cores }),
    ...(c.observacao && { observacao: c.observacao }),
  }
  const nomes = nomesDasBobinas(c.formato)
  if (ehPiezo(c.formato)) {
    return {
      ...comuns,
      bobinas: [{ id: 'a', nome: nomes[0]!, capacitancia: c.capacitancia! }],
      origem: { ...daPessoa, fonte: `${c.nome}. ${daPessoa.fonte}` },
    }
  }
  const [primeira, segunda] = c.resistencias as [number, number?]
  const supostas = nomes.length > 1 && segunda === undefined
  // Em paralelo, o total medido é metade de cada bobina. Em série, o dobro.
  const cada = c.internas === 'paralelo' ? primeira * 2 : primeira / 2
  return {
    ...comuns,
    bobinas: nomes.map((n, i) => ({
      id: 'ab'[i]!,
      nome: n,
      resistencia: supostas ? cada : i === 0 ? primeira : segunda!,
    })),
    origem: { ...daPessoa, fonte: `${c.nome}. ${daPessoa.fonte}${supostas ? '. Bobinas supostas iguais' : ''}` },
    ...(c.condutores && { condutores: c.condutores }),
    ...(c.internas && { internas: c.internas }),
    ...(c.indutancia !== undefined && { indutancia: { valor: c.indutancia, origem: daPessoa } }),
    ...(c.capacitancia !== undefined && { capacitancia: { valor: c.capacitancia, origem: daPessoa } }),
  }
}

export const gravarCadastro = (captadores: CaptadorProprio[]): string =>
  JSON.stringify({ formato: 'tonelab-captadores', versao: 1, captadores }, null, 2)

export function lerCadastro(texto: string): CaptadorProprio[] {
  let dados: unknown
  try {
    dados = JSON.parse(texto)
  } catch {
    throw new ErroDeArquivo('O arquivo não é uma lista de captadores ou está corrompido.')
  }
  if (typeof dados !== 'object' || dados === null || !('formato' in dados) || dados.formato !== 'tonelab-captadores') {
    throw new ErroDeArquivo('O arquivo não é uma lista de captadores do Tone Lab.')
  }
  if ('versao' in dados && typeof dados.versao === 'number' && dados.versao > 1) {
    throw new ErroDeArquivo('A lista foi salva por uma versão mais nova do Tone Lab.')
  }
  const r = arquivo.safeParse(dados)
  if (!r.success) throw new ErroDeArquivo(`Lista inválida no campo "${r.error.issues[0]!.path.join('.')}".`)
  return r.data.captadores
}

const CHAVE = 'tonelab.captadores'
const CHAVE_DEFEITO = 'tonelab.captadores.com-defeito'

function guardados(): CaptadorProprio[] {
  let texto: string | null = null
  try {
    texto = localStorage.getItem(CHAVE)
    return texto ? lerCadastro(texto) : []
  } catch {
    try {
      // Não perde a lista que não pôde ser lida.
      if (texto) localStorage.setItem(CHAVE_DEFEITO, texto)
    } catch {
      // Sem armazenamento.
    }
    return []
  }
}

interface Cadastro {
  captadores: CaptadorProprio[]
  /** O navegador recusou a última gravação. */
  falhou: boolean
  /** Cria, ou troca o que tem o mesmo id. */
  guardar: (c: CaptadorProprio) => void
  excluir: (id: string) => void
  /** Devolve quantos entraram. Os que já existem iguais são ignorados. */
  importar: (novos: CaptadorProprio[]) => number
}

export const novoId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

const conteudo = ({ id: _, ...c }: CaptadorProprio) => JSON.stringify(Object.entries(c).sort(([a], [b]) => (a < b ? -1 : 1)))

export const useCadastro = create<Cadastro>((set, get) => {
  const trocar = (captadores: CaptadorProprio[]) => {
    let falhou = false
    try {
      localStorage.setItem(CHAVE, gravarCadastro(captadores))
    } catch {
      falhou = true
    }
    set({ captadores, falhou })
  }
  return {
    captadores: guardados(),
    falhou: false,
    guardar: (c) => {
      const valido = captadorProprio.parse(c)
      const { captadores } = get()
      trocar(
        captadores.some((x) => x.id === c.id) ? captadores.map((x) => (x.id === c.id ? valido : x)) : [...captadores, valido],
      )
    },
    excluir: (id) => trocar(get().captadores.filter((c) => c.id !== id)),
    importar: (novos) => {
      const { captadores } = get()
      const vistos = new Set(captadores.map(conteudo))
      const ids = new Set(captadores.map((c) => c.id))
      const entram: CaptadorProprio[] = []
      for (const c of novos) {
        if (vistos.has(conteudo(c))) continue
        vistos.add(conteudo(c))
        const id = ids.has(c.id) ? novoId() : c.id
        ids.add(id)
        entram.push({ ...c, id })
      }
      if (entram.length > 0) trocar([...captadores, ...entram])
      return entram.length
    },
  }
})
