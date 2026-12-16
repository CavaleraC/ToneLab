import { Dialog } from '@base-ui/react/dialog'

const ATALHOS = [
  ['1 a 5', 'Mudar a posição da chave (1 = ponte)'],
  ['O', 'Ligar ou desligar o ohmímetro'],
  ['Ctrl+Z', 'Desfazer'],
  ['Ctrl+Y', 'Refazer'],
  ['Ctrl+A', 'Selecionar todas as peças'],
  ['Delete', 'Excluir a peça ou o fio selecionado'],
  ['Setas', 'Mover a peça selecionada, ou a alavanca e o botão em foco'],
  ['Ctrl+O', 'Abrir projeto'],
  ['Ctrl+S', 'Salvar projeto'],
]

export function DialogoAtalhos({ aberto, aoFechar }: { aberto: boolean; aoFechar: () => void }) {
  return (
    <Dialog.Root open={aberto} onOpenChange={(a) => !a && aoFechar()}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-baquelite/40" />
        <Dialog.Popup className="surge fixed inset-0 m-auto flex h-fit max-h-[92dvh] w-[480px] max-w-[94vw] flex-col gap-3 overflow-auto rounded-lg bg-camada p-5 text-sm shadow-xl">
          <Dialog.Title className="text-lg font-semibold">Como usar</Dialog.Title>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Escolha as peças na lista da esquerda.</li>
            <li>Ligue os fios: arraste de um pino a outro, ou clique em um e depois no outro.</li>
            <li>Arraste a alavanca da chave. As bobinas que soam ficam verdes.</li>
            <li>Confira a leitura no jack e os avisos à direita.</li>
            <li>Para medir entre dois pinos, ligue o ohmímetro e clique em um e depois no outro.</li>
          </ol>
          <table className="w-full">
            <caption className="pb-1 text-left font-semibold">Atalhos do teclado</caption>
            <tbody>
              {ATALHOS.map(([tecla, acao]) => (
                <tr key={tecla} className="border-t border-baquelite/15">
                  <th scope="row" className="py-1.5 pr-4 text-left font-semibold whitespace-nowrap">
                    {tecla}
                  </th>
                  <td className="py-1.5">{acao}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Dialog.Close className="botao self-end">Fechar</Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
