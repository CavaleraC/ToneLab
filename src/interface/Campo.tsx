import { Dialog } from '@base-ui/react/dialog'
import { useId, type ReactNode } from 'react'

interface PropsDoCampo {
  id: string
  className: string
  'aria-invalid': boolean
  'aria-describedby': string | undefined
}

/** Campo de formulário com rótulo, nota e erro. */
export function Campo({
  rotulo,
  erro,
  nota,
  children,
}: {
  rotulo: string
  erro?: string
  nota?: string | undefined
  children: (p: PropsDoCampo) => ReactNode
}) {
  const id = useId()
  const texto = erro || nota
  return (
    <div>
      <label htmlFor={id} className="block pb-0.5">
        {rotulo}
      </label>
      {children({ id, className: 'campo', 'aria-invalid': !!erro, 'aria-describedby': texto ? `${id}-nota` : undefined })}
      {texto && (
        <p id={`${id}-nota`} className={`pt-0.5 text-xs ${erro ? 'font-semibold text-orange-drop' : 'opacity-80'}`}>
          {texto}
        </p>
      )}
    </div>
  )
}

interface PropsDaJanela {
  aberta: boolean
  titulo: string
  descricao: string
  aoFechar: () => void
  children: ReactNode
}

/** Moldura das janelas de cadastro. */
export function JanelaDeCadastro({ aberta, titulo, descricao, aoFechar, children }: PropsDaJanela) {
  return (
    <Dialog.Root open={aberta} onOpenChange={(a) => !a && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-baquelite/40" />
        <Dialog.Popup className="nokey surge fixed inset-0 m-auto flex h-fit max-h-[92dvh] w-[560px] max-w-[94vw] flex-col gap-3 overflow-auto rounded-lg bg-camada p-5 text-sm shadow-xl">
          <div>
            <Dialog.Title className="text-lg font-semibold">{titulo}</Dialog.Title>
            <Dialog.Description className="opacity-80">{descricao}</Dialog.Description>
          </div>
          {children}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function BotoesDoCadastro({ guardar }: { guardar: string }) {
  return (
    <div className="flex justify-end gap-2">
      <Dialog.Close className="botao">Cancelar</Dialog.Close>
      <button type="submit" className="botao bg-baquelite! text-camada">
        {guardar}
      </button>
    </div>
  )
}
