import { toast } from 'sonner'
import { create } from 'zustand'
import { copiarDoCatalogo } from '../catalogo/pecas.ts'
import { baixar, escolherTexto } from '../projeto/arquivo.ts'
import { gravarCadastro, lerCadastro, novoId, useCadastro, type CaptadorProprio } from '../projeto/cadastro.ts'
import { ErroDeArquivo } from '../projeto/esquema.ts'
import type { Formato, Instrumento } from '../projeto/formatos.ts'
import { usePainel } from './painel.ts'

/** Ações sobre "Meus captadores", comuns ao menu de cima e à lista de peças. */

type Edicao = { titulo: string; inicial: CaptadorProprio } | null

/** Captador aberto na janela de cadastro. */
export const useEdicao = create<{ edicao: Edicao }>(() => ({ edicao: null }))
const abrir = (titulo: string, inicial: CaptadorProprio) => useEdicao.setState({ edicao: { titulo, inicial } })
export const fecharEdicao = () => useEdicao.setState({ edicao: null })

const avisarSeFalhou = () => {
  if (useCadastro.getState().falhou) {
    toast.error('O navegador não guardou o cadastro. Exporte a lista para não perdê-la.')
  }
}

const FORMATO_INICIAL: Record<Instrumento, Formato> = { guitarra: 'humbucker', baixo: 'jazz', violao: 'rastilho' }

export const cadastrar = (formato = FORMATO_INICIAL[usePainel.getState().instrumento]) =>
  abrir('Cadastrar captador', { id: novoId(), nome: '', formato, resistencias: [], fonte: 'multimetro' })

export const editarCaptador = (c: CaptadorProprio) => abrir('Editar captador', c)

export const duplicar = (c: CaptadorProprio) =>
  abrir('Duplicar captador', { ...c, id: novoId(), nome: `${c.nome} (cópia)` })

export function duplicarDoCatalogo(chave: string) {
  const copia = copiarDoCatalogo(chave)
  if (copia) abrir('Duplicar captador', { ...copia, id: novoId() })
}

export function guardar(c: CaptadorProprio) {
  useCadastro.getState().guardar(c)
  avisarSeFalhou()
  fecharEdicao()
  toast.success(`Guardado: ${c.nome}`)
}

export function excluir(c: CaptadorProprio) {
  useCadastro.getState().excluir(c.id)
  avisarSeFalhou()
  toast(`Excluído: ${c.nome}. Os projetos já montados não mudam.`, {
    action: { label: 'Desfazer', onClick: () => useCadastro.getState().guardar(c) },
  })
}

export async function importarLista() {
  try {
    const texto = await escolherTexto('.json')
    if (texto === null) return
    const n = useCadastro.getState().importar(lerCadastro(texto))
    avisarSeFalhou()
    toast.success(n === 0 ? 'Todos os captadores do arquivo já estavam na lista.' : `Captadores importados: ${n}`)
  } catch (e) {
    toast.error(e instanceof ErroDeArquivo ? e.message : 'Não foi possível ler o arquivo.')
  }
}

export const exportarLista = () => baixar(gravarCadastro(useCadastro.getState().captadores), 'meus-captadores.json')
