import { toast } from 'sonner'
import type { Projeto } from '../projeto/esquema.ts'
import { mudarJack, mudarPushPull, remover } from '../projeto/editar.ts'
import { useLoja } from '../projeto/loja.ts'
import { resumirExclusao, resumirFiosSoltos } from '../projeto/textos.ts'

/** Edita e, se houver o que dizer, mostra o aviso com Desfazer. */
function editarAvisando(fn: (p: Projeto) => Projeto, texto: (antes: Projeto, depois: Projeto) => string | null) {
  const { projeto: antes, editar } = useLoja.getState()
  editar(fn)
  const depois = useLoja.getState().projeto
  const mensagem = depois === antes ? null : texto(antes, depois)
  if (!mensagem) return
  const id = toast(mensagem, {
    // Tempo para ler e decidir.
    duration: 8000,
    action: { label: 'Desfazer', onClick: () => useLoja.getState().desfazer() },
  })
  // Depois de outra edição, o botão desfaria a edição errada: o aviso sai.
  const parar = useLoja.subscribe((s) => {
    if (s.passado.at(-1)?.projeto === antes) return
    parar()
    toast.dismiss(id)
  })
}

export const excluir = (pecas: string[], fios: string[]) =>
  editarAvisando((p) => remover(p, pecas, fios), resumirExclusao)

export const tirarPushPull = (id: string) =>
  editarAvisando((p) => mudarPushPull(p, id, undefined), (antes, depois) => resumirFiosSoltos(antes, depois))

export const tirarAnel = (id: string) =>
  editarAvisando((p) => mudarJack(p, id, false), (antes, depois) => resumirFiosSoltos(antes, depois, 'Anel do jack'))
