import { z } from 'zod'
import { create } from 'zustand'
import { ErroDeArquivo } from './esquema.ts'

/** Lista que a pessoa cadastra. Fica no navegador; o projeto leva uma cópia de cada peça. */
interface Lista<T> {
  itens: T[]
  /** O navegador recusou a última gravação. */
  falhou: boolean
  /** Cria, ou troca o que tem o mesmo id. */
  guardar: (item: T) => void
  excluir: (id: string) => void
  /** Devolve quantos entraram. Os que já existem iguais são ignorados. */
  importar: (novos: T[]) => number
}

export const novoId = () => `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`

const conteudo = ({ id: _, ...c }: { id: string }) => JSON.stringify(Object.entries(c).sort(([a], [b]) => (a < b ? -1 : 1)))

/** `plural` dá nome ao campo do arquivo, ao formato `tonelab-…` e ao lugar no navegador. */
export function criarLista<T extends { id: string }>(plural: string, esquema: z.ZodType<T>) {
  const formato = `tonelab-${plural}`
  const chave = `tonelab.${plural}`
  const arquivo = z.object({ formato: z.literal(formato), versao: z.literal(1), [plural]: z.array(esquema) })

  const gravar = (itens: T[]): string => JSON.stringify({ formato, versao: 1, [plural]: itens }, null, 2)

  const ler = (texto: string): T[] => {
    let dados: unknown
    try {
      dados = JSON.parse(texto)
    } catch {
      throw new ErroDeArquivo(`O arquivo não é uma lista de ${plural} ou está corrompido.`)
    }
    if (typeof dados !== 'object' || dados === null || !('formato' in dados) || dados.formato !== formato) {
      throw new ErroDeArquivo(`O arquivo não é uma lista de ${plural} do Tone Lab.`)
    }
    if ('versao' in dados && typeof dados.versao === 'number' && dados.versao > 1) {
      throw new ErroDeArquivo('A lista foi salva por uma versão mais nova do Tone Lab.')
    }
    const r = arquivo.safeParse(dados)
    if (!r.success) throw new ErroDeArquivo(`Lista inválida no campo "${r.error.issues[0]!.path.join('.')}".`)
    return (r.data as Record<string, unknown>)[plural] as T[]
  }

  const guardados = (): T[] => {
    let texto: string | null = null
    try {
      texto = localStorage.getItem(chave)
      return texto ? ler(texto) : []
    } catch {
      try {
        // Não perde a lista que não pôde ser lida.
        if (texto) localStorage.setItem(`${chave}.com-defeito`, texto)
      } catch {
        // Sem armazenamento.
      }
      return []
    }
  }

  const usar = create<Lista<T>>((set, get) => {
    const trocar = (itens: T[]) => {
      let falhou = false
      try {
        localStorage.setItem(chave, gravar(itens))
      } catch {
        falhou = true
      }
      set({ itens, falhou })
    }
    return {
      itens: guardados(),
      falhou: false,
      guardar: (item) => {
        const valido = esquema.parse(item)
        const { itens } = get()
        trocar(itens.some((x) => x.id === item.id) ? itens.map((x) => (x.id === item.id ? valido : x)) : [...itens, valido])
      },
      excluir: (id) => trocar(get().itens.filter((c) => c.id !== id)),
      importar: (novos) => {
        const { itens } = get()
        const vistos = new Set(itens.map(conteudo))
        const ids = new Set(itens.map((c) => c.id))
        const entram: T[] = []
        for (const c of novos) {
          if (vistos.has(conteudo(c))) continue
          vistos.add(conteudo(c))
          const id = ids.has(c.id) ? novoId() : c.id
          ids.add(id)
          entram.push({ ...c, id })
        }
        if (entram.length > 0) trocar([...itens, ...entram])
        return entram.length
      },
    }
  })
  return { usar, gravar, ler }
}
