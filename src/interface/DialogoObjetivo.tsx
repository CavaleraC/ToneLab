import { Dialog } from '@base-ui/react/dialog'
import type { Captador, Seletor } from '../motor/tipos.ts'
import { useLoja } from '../projeto/loja.ts'

export function DialogoObjetivo({ chave }: { chave: Seletor }) {
  const { pecas, objetivo } = useLoja((s) => s.projeto)
  const editar = useLoja((s) => s.editar)
  const captadores = pecas.filter((p): p is Captador => p.tipo === 'captador')
  const linhas = chave.posicoes.map((_, i) => (objetivo?.chave === chave.id ? (objetivo.linhas[i] ?? {}) : {}))

  const definir = (posicao: number, captador: string, quantas: number) =>
    editar((p) => ({
      ...p,
      objetivo: {
        chave: chave.id,
        linhas: linhas.map((l, i) => (i === posicao ? { ...l, [captador]: quantas } : l)),
      },
    }))

  return (
    <Dialog.Root>
      <Dialog.Trigger className="botao shrink-0">{objetivo ? 'Editar objetivo' : 'Definir objetivo'}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 bg-baquelite/40" />
        <Dialog.Popup className="nokey surge fixed inset-0 m-auto flex h-fit max-h-[90dvh] w-fit max-w-[94vw] flex-col gap-4 overflow-auto rounded-lg bg-camada p-5 shadow-xl">
          <div>
            <Dialog.Title className="text-lg font-semibold">O que deve soar em cada posição</Dialog.Title>
            <Dialog.Description className="text-sm opacity-80">
              O programa compara com a ligação e mostra o que falta.
            </Dialog.Description>
          </div>
          {captadores.length === 0 ? (
            <p className="text-sm">Coloque um captador na bancada primeiro.</p>
          ) : (
            <table className="text-sm">
              <thead>
                <tr>
                  <th className="pr-4 pb-1 text-left font-semibold">Posição</th>
                  {captadores.map((c) => (
                    <th key={c.id} className="pr-3 pb-1 text-left font-semibold">
                      {c.nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {linhas.map((l, i) => (
                  <tr key={i}>
                    <th className="pr-4 text-left font-semibold">{i + 1}</th>
                    {captadores.map((c) => (
                      <td key={c.id} className="py-1 pr-3">
                        <select
                          className="campo"
                          aria-label={`Posição ${i + 1}, ${c.nome}`}
                          value={l[c.id] ?? 0}
                          onChange={(e) => definir(i, c.id, Number(e.target.value))}
                        >
                          <option value={0}>Mudo</option>
                          {c.bobinas.map((b, n) => (
                            <option key={b.id} value={n + 1}>
                              {c.bobinas.length === 1 ? 'Ligado' : n + 1 === c.bobinas.length ? 'Completo' : 'Uma bobina'}
                            </option>
                          ))}
                        </select>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div className="flex justify-end gap-2">
            {objetivo && (
              <button type="button" className="botao" onClick={() => editar((p) => ({ ...p, objetivo: null }))}>
                Remover objetivo
              </button>
            )}
            <Dialog.Close className="botao">Fechar</Dialog.Close>
          </div>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
