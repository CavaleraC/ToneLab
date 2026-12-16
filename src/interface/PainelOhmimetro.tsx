import { useMemo } from 'react'
import { medirEntre, terminaisDe } from '../motor/testar.ts'
import { pecaDoTerminal } from '../projeto/editar.ts'
import { circuitoDe, estadoValido } from '../projeto/esquema.ts'
import { useLoja } from '../projeto/loja.ts'
import { formatarOhms, nomeDoTerminal } from '../projeto/textos.ts'
import { TINTA } from './cores.ts'
import { useOhmimetro, type Ponta } from './ohmimetro.ts'

export const COR_DA_PONTA: Record<Ponta, string> = { vermelha: TINTA.vermelho, preta: TINTA.preto }

/** Mede entre dois pinos, com as chaves e os botões onde estão. Na lateral, para não cobrir as peças. */
export function PainelOhmimetro() {
  const { pontas, vez, escolher, desligar } = useOhmimetro()
  const { pecas, fios, estado } = useLoja((s) => s.projeto)
  const terminais = useMemo(() => new Set(pecas.flatMap(terminaisDe)), [pecas])
  const valida = (t: string | null) => (t !== null && terminais.has(t) ? t : null)
  const a = valida(pontas.vermelha)
  const b = valida(pontas.preta)

  const leitura = useMemo(() => {
    if (!a || !b) return undefined
    const agora = estadoValido({ pecas, estado })
    const montada = medirEntre(circuitoDe({ pecas, fios }), agora, a, b)
    const id = pecaDoTerminal(a)
    if (a === b || id !== pecaDoTerminal(b)) return { montada, solta: undefined }
    // Na mesma peça, vale saber também o valor dela sem o resto da guitarra.
    const sua = (t: string) => pecaDoTerminal(t) === id
    const so = { pecas: pecas.filter((p) => p.id === id), fios: fios.filter((f) => sua(f.de) && sua(f.para)) }
    return { montada, solta: medirEntre(circuitoDe(so), estadoValido({ pecas: so.pecas, estado }), a, b) }
  }, [a, b, pecas, fios, estado])

  return (
    <section
      aria-label="Ohmímetro"
      className="border-b border-baquelite/15 px-4 py-4 text-sm"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Ohmímetro</h2>
        <button
          type="button"
          aria-label="Fechar o ohmímetro"
          title="Fechar (tecla O)"
          className="rounded px-2 text-base leading-tight hover:bg-escudo"
          onClick={desligar}
        >
          ×
        </button>
      </div>
      <output className="block text-[40px] leading-tight font-semibold whitespace-nowrap">
        {leitura ? formatarOhms(leitura.montada) : '– –'}
      </output>
      {leitura?.solta !== undefined && (
        <p className="pb-1">
          Com os outros fios soltos: <strong>{formatarOhms(leitura.solta)}</strong>
        </p>
      )}
      <div role="radiogroup" aria-label="Ponta a colocar" className="mt-1 space-y-1">
        {(['vermelha', 'preta'] as const).map((ponta) => {
          const t = ponta === 'vermelha' ? a : b
          return (
            <label
              key={ponta}
              className="flex items-center gap-2 rounded-md border border-transparent px-2 py-1 has-checked:border-baquelite/40 has-checked:bg-escudo has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="ponta"
                className="sr-only"
                aria-label={`Ponta ${ponta}`}
                checked={vez === ponta}
                onChange={() => escolher(ponta)}
              />
              <span className="size-3 shrink-0 rounded-full" style={{ background: COR_DA_PONTA[ponta] }} />
              <span className="min-w-0 truncate">
                {t ? nomeDoTerminal(pecas, t) : vez === ponta ? 'Clique em um pino' : 'Sem contato'}
              </span>
            </label>
          )
        })}
      </div>
      <p className="pt-2 text-xs opacity-80">
        Mede com a guitarra montada, do jeito que a chave e os botões estão. Capacitor aparece como aberto.
      </p>
    </section>
  )
}
