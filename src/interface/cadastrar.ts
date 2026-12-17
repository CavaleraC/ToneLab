import { toast } from 'sonner'
import { create } from 'zustand'
import { copiarDoCatalogo, copiarPreamp } from '../catalogo/pecas.ts'
import { baixar, escolherTexto } from '../projeto/arquivo.ts'
import { gravarCadastro, lerCadastro, useCadastro } from '../projeto/cadastro.ts'
import { ErroDeArquivo } from '../projeto/esquema.ts'
import type { Formato, Instrumento } from '../projeto/formatos.ts'
import { novoId, type criarLista } from '../projeto/lista.ts'
import { gravarPreamps, lerPreamps, usePreamps } from '../projeto/preamps.ts'
import { usePainel } from './painel.ts'

/** Ações sobre as listas da pessoa, comuns ao menu de cima e à lista de peças. */

interface Fonte<T extends { id: string }> extends ReturnType<typeof criarLista<T>> {
  um: string
  varios: string
  copiar: (chave: string) => Omit<T, 'id'> | null
}

function acoesDe<T extends { id: string; nome: string }>({ usar, gravar, ler, um, varios, copiar }: Fonte<T>) {
  /** Item aberto na janela de cadastro. */
  const useEdicao = create<{ edicao: { titulo: string; inicial: T } | null }>(() => ({ edicao: null }))
  const abrir = (titulo: string, inicial: T) => useEdicao.setState({ edicao: { titulo, inicial } })
  const fechar = () => useEdicao.setState({ edicao: null })
  const avisarSeFalhou = () => {
    if (usar.getState().falhou) toast.error('O navegador não guardou o cadastro. Exporte a lista para não perdê-la.')
  }
  return {
    useEdicao,
    fechar,
    cadastrar: (inicial: Omit<T, 'id'>) => abrir(`Cadastrar ${um}`, { ...inicial, id: novoId() } as T),
    editar: (c: T) => abrir(`Editar ${um}`, c),
    duplicar: (c: T) => abrir(`Duplicar ${um}`, { ...c, id: novoId(), nome: `${c.nome} (cópia)` }),
    duplicarDoCatalogo: (chave: string) => {
      const copia = copiar(chave)
      if (copia) abrir(`Duplicar ${um}`, { ...copia, id: novoId() } as T)
    },
    guardar: (c: T) => {
      usar.getState().guardar(c)
      avisarSeFalhou()
      fechar()
      toast.success(`Guardado: ${c.nome}`)
    },
    excluir: (c: T) => {
      usar.getState().excluir(c.id)
      avisarSeFalhou()
      toast(`Excluído: ${c.nome}. Os projetos já montados não mudam.`, {
        action: { label: 'Desfazer', onClick: () => usar.getState().guardar(c) },
      })
    },
    importar: async () => {
      try {
        const texto = await escolherTexto('.json')
        if (texto === null) return
        const n = usar.getState().importar(ler(texto))
        avisarSeFalhou()
        toast.success(n === 0 ? `Todos os ${varios} do arquivo já estavam na lista.` : `${varios[0]!.toUpperCase()}${varios.slice(1)} importados: ${n}`)
      } catch (e) {
        toast.error(e instanceof ErroDeArquivo ? e.message : 'Não foi possível ler o arquivo.')
      }
    },
    exportar: () => baixar(gravar(usar.getState().itens), `meus-${varios}.json`),
  }
}

export const meusCaptadores = acoesDe({
  usar: useCadastro,
  gravar: gravarCadastro,
  ler: lerCadastro,
  um: 'captador',
  varios: 'captadores',
  copiar: copiarDoCatalogo,
})

export const meusPreamps = acoesDe({
  usar: usePreamps,
  gravar: gravarPreamps,
  ler: lerPreamps,
  um: 'preamp',
  varios: 'preamps',
  copiar: copiarPreamp,
})

const FORMATO_INICIAL: Record<Instrumento, Formato> = { guitarra: 'humbucker', baixo: 'jazz', violao: 'rastilho' }

export const cadastrarCaptador = (formato = FORMATO_INICIAL[usePainel.getState().instrumento]) =>
  meusCaptadores.cadastrar({ nome: '', formato, resistencias: [], fonte: 'multimetro' })

export const cadastrarPreamp = () => meusPreamps.cadastrar({ nome: '', entradas: 1, tensoes: [], controles: [], fonte: 'manual' })
