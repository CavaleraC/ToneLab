import { useEffect, useMemo, useRef } from 'react'
import { medirEntre, terminaisDe } from '../motor/testar.ts'
import { pecaDoTerminal } from '../projeto/editar.ts'
import { circuitoDe, estadoValido } from '../projeto/esquema.ts'
import { useLoja } from '../projeto/loja.ts'
import { capacitanciaDoPiezo, formatarOhms, nomeDoTerminal } from '../projeto/textos.ts'
import { TINTA } from './cores.ts'
import { useOhmimetro, type Ponta } from './ohmimetro.ts'

export const COR_DA_PONTA: Record<Ponta, string> = { vermelha: TINTA.vermelho, preta: TINTA.preto }

/** Mede entre dois pinos, com as chaves e os botões onde estão. Na lateral, para não cobrir as peças. */
export function PainelOhmimetro() {
  const { pontas, escolhida, escolher, soltar, desligar } = useOhmimetro()
  const { pecas, fios, estado } = useLoja((s) => s.projeto)
  const terminais = useMemo(() => new Set(pecas.flatMap(terminaisDe)), [pecas])
  const valida = (t: string | null) => (t !== null && terminais.has(t) ? t : null)
  const a = valida(pontas.vermelha)
  const b = valida(pontas.preta)
  // A lateral pode estar rolada: ao ligar, o visor precisa aparecer.
  const secao = useRef<HTMLElement>(null)
  useEffect(() => {
    secao.current?.scrollIntoView({ block: 'start' })
  }, [])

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

  // `solta` só existe com as duas pontas na mesma peça.
  const peca = a && leitura?.solta === null ? pecas.find((p) => p.id === pecaDoTerminal(a)) : undefined
  const piezoAberto = peca?.tipo === 'captador' && capacitanciaDoPiezo(peca) !== null

  return (
    <section
      ref={secao}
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
      {peca?.tipo === 'captador' && peca.ativo && <p className="pb-1">Captador ativo: o multímetro não mostra as bobinas, e isso é normal.</p>}
      {piezoAberto && <p className="pb-1">Piezo: o multímetro não lê nada, e isso é normal.</p>}
      <div role="radiogroup" aria-label="Ponta que o clique move" className="mt-1 space-y-1">
        {(['vermelha', 'preta'] as const).map((ponta) => {
          const t = ponta === 'vermelha' ? a : b
          return (
            <div key={ponta} className="flex items-center gap-1">
            <label
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-md border border-transparent px-2 py-1 has-checked:border-baquelite/40 has-checked:bg-escudo has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="ponta"
                className="sr-only"
                aria-label={`Ponta ${ponta}`}
                checked={escolhida === ponta}
                onChange={() => escolher(ponta)}
              />
              <span className="size-3 shrink-0 rounded-full" style={{ background: COR_DA_PONTA[ponta] }} />
              <span className="min-w-0 truncate">
                {t ? nomeDoTerminal(pecas, t) : escolhida === ponta ? 'Clique em um pino' : 'Sem contato'}
              </span>
            </label>
              {t && (
                <button
                  type="button"
                  aria-label={`Soltar a ponta ${ponta}`}
                  title="Soltar do pino"
                  className="rounded px-2 leading-tight hover:bg-escudo"
                  onClick={() => soltar(ponta)}
                >
                  ×
                </button>
              )}
            </div>
          )
        })}
      </div>
      <p className="pt-2 text-xs opacity-80">
        Escolha uma ponta aqui ou na bancada. O clique em um pino move só ela.
      </p>
      <p className="pt-1 text-xs opacity-80">
        Mede com a guitarra montada, do jeito que a chave e os botões estão. Capacitor e piezo aparecem como abertos.
      </p>
      {pecas.some((p) => p.tipo === 'bateria') && (
        <p className="pt-1 text-xs opacity-80">Na guitarra de verdade, tire a bateria antes de medir. Preamp e captador ativo aparecem como abertos por dentro.</p>
      )}
    </section>
  )
}
