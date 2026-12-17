import { z } from 'zod'
import { create } from 'zustand'
import type { Captador, Origem } from '../motor/tipos.ts'
import { BOBINAS_DO_HUMBUCKER, CORES_DE_FIO, ErroDeArquivo } from './esquema.ts'

/** Captadores cadastrados pela pessoa. Ficam no navegador; o projeto leva uma cópia. */

export const FONTES = {
  multimetro: 'Multímetro',
  embalagem: 'Embalagem',
  site: 'Site do fabricante',
  copia: 'Copiado do catálogo',
} as const
export const FORMATOS = { humbucker: 'Humbucker', single: 'Single', p90: 'P90' } as const
export type Formato = keyof typeof FORMATOS
export type Fonte = keyof typeof FONTES

const positivo = z.number().min(1e-18).max(1e12)

const captadorProprio = z
  .object({
    id: z.string().min(1),
    nome: z.string().trim().min(1),
    marca: z.string().optional(),
    formato: z.enum(['humbucker', 'single', 'p90']),
    /** Humbucker com dois fios: as bobinas já vêm em série e não há split. */
    condutores: z.literal(2).optional(),
    /** Ohms. Um valor = total. Dois = cada bobina, só para humbucker. */
    resistencias: z.array(positivo).min(1).max(2),
    fonte: z.enum(['multimetro', 'embalagem', 'site', 'copia']),
    /** Origem dos valores quando `fonte` é `copia`. */
    copiadoDe: z.string().optional(),
    polaridadeInvertida: z.boolean().optional(),
    /** Henries e farads, do captador inteiro. Ausente = não informado. */
    indutancia: positivo.optional(),
    capacitancia: positivo.optional(),
    cores: z.record(z.string(), z.enum(CORES_DE_FIO)).optional(),
    observacao: z.string().optional(),
  })
  .refine((c) => c.formato === 'humbucker' || (c.resistencias.length === 1 && !c.condutores), {
    message: 'Single e P90 têm só uma bobina.',
  })
export type CaptadorProprio = z.infer<typeof captadorProprio>

const arquivo = z.object({
  formato: z.literal('tonelab-captadores'),
  versao: z.literal(1),
  captadores: z.array(captadorProprio),
})

/** Peça completa e independente do cadastro. */
export function criarProprio(c: CaptadorProprio, id: string, nome: string): Captador {
  const [primeira, segunda] = c.resistencias as [number, number?]
  const daPessoa: Origem = {
    selo: 'Seu',
    fonte: c.fonte === 'copia' && c.copiadoDe ? `${FONTES.copia}: ${c.copiadoDe}` : FONTES[c.fonte],
  }
  const supostas = c.formato === 'humbucker' && segunda === undefined
  return {
    tipo: 'captador',
    id,
    nome,
    bobinas:
      c.formato !== 'humbucker'
        ? [{ id: 'a', nome: 'Bobina', resistencia: primeira }]
        : [
            { id: 'a', nome: BOBINAS_DO_HUMBUCKER[0], resistencia: segunda === undefined ? primeira / 2 : primeira },
            { id: 'b', nome: BOBINAS_DO_HUMBUCKER[1], resistencia: segunda ?? primeira / 2 },
          ],
    origem: { ...daPessoa, fonte: `${c.nome}. ${daPessoa.fonte}${supostas ? '. Bobinas supostas iguais' : ''}` },
    ...(c.marca && { marca: c.marca }),
    ...(c.formato === 'p90' && { formato: 'p90' as const }),
    ...(c.condutores && { condutores: c.condutores }),
    ...(c.polaridadeInvertida && { polaridadeInvertida: true }),
    ...(c.indutancia !== undefined && { indutancia: { valor: c.indutancia, origem: daPessoa } }),
    ...(c.capacitancia !== undefined && { capacitancia: { valor: c.capacitancia, origem: daPessoa } }),
    ...(c.cores && Object.keys(c.cores).length > 0 && { cores: c.cores }),
    ...(c.observacao && { observacao: c.observacao }),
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
