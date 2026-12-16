import { useLoja } from '../projeto/loja.ts'
import { descreverAtivas, formatarOhms } from '../projeto/textos.ts'
import { DialogoObjetivo } from './DialogoObjetivo.tsx'
import { Giro } from './Giro.tsx'
import { useTeste } from './teste.tsx'

/** Resultado de cada posição. Clicar em uma muda a chave; a alavanca fica na peça. */
export function BarraChave() {
  const { linhas, principal } = useTeste()
  const pecas = useLoja((s) => s.projeto.pecas)
  const atual = useLoja((s) => (principal ? (s.projeto.estado.chaves[principal.id] ?? 1) : 1))
  const posicionar = useLoja((s) => s.posicionar)
  const total = principal?.posicoes.length ?? 1
  const temPushPull = pecas.some((p) => p.tipo === 'chave' && p.formato === 'push-pull' && p.id !== principal?.id)
  const pots = pecas.filter((p) => p.tipo === 'potenciometro')

  return (
    <footer className="flex min-h-40 border-t border-baquelite/20 bg-camada">
      <section aria-label="Posições da chave" className="min-w-0 flex-1 px-4 pt-3 pb-3">
        <div
          role="radiogroup"
          aria-label={principal ? `Posição de ${principal.nome}` : 'Resultado'}
          className="grid"
          style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
        >
          {linhas.map((l) => (
            <label
              key={l.numero}
              className="m-0.5 flex min-w-0 flex-col items-center gap-0.5 rounded-md px-1.5 py-1.5 text-center has-checked:bg-escudo has-focus-visible:outline-2 has-focus-visible:outline-baquelite"
            >
              {principal && (
                <input
                  type="radio"
                  name="posicao"
                  className="sr-only"
                  checked={atual === l.numero}
                  onChange={() => posicionar(principal.id, l.numero)}
                />
              )}
              <span className="text-sm">
                {principal && <strong className="mr-1.5 text-base">{l.numero}</strong>}
                {formatarOhms(l.resultado.leitura)}
              </span>
              <span className="text-[13px] leading-tight text-balance">
                {descreverAtivas(pecas, l.resultado.bobinas)}
              </span>
              {l.faltas && <Objetivo faltas={l.faltas} />}
            </label>
          ))}
        </div>
        {linhas.length === 0 && <p className="text-sm">O resultado de cada posição aparece aqui quando houver um jack e fios ligados.</p>}
        {principal && linhas.length > 0 && (
          <div className="flex items-center justify-between gap-4 pt-1 text-[13px]">
            <span className="opacity-75">Teste com volume e tone no 10. Teclas 1 a {total} mudam a posição.
              {temPushPull && ' Os push-pulls valem como estão; o objetivo é com eles abaixados.'}</span>
            <DialogoObjetivo chave={principal} />
          </div>
        )}
      </section>
      {pots.length > 0 && (
        <section
          aria-label="Botões"
          className="flex max-w-[38%] shrink-0 items-center gap-5 overflow-x-auto border-l border-baquelite/15 px-5"
        >
          {pots.map((p) => (
            <BotaoComValor key={p.id} id={p.id} nome={p.nome} />
          ))}
        </section>
      )}
    </footer>
  )
}

function Objetivo({ faltas }: { faltas: string[] }) {
  if (faltas.length === 0) return <span className="text-[13px] font-semibold">✔ Como pedido</span>
  return (
    <span className="text-[13px] leading-tight font-semibold text-balance">
      <span className="text-orange-drop">✘</span> {faltas.join('. ')}
    </span>
  )
}

function BotaoComValor({ id, nome }: { id: string; nome: string }) {
  const giro = useLoja((s) => s.projeto.estado.giros[id] ?? 1)
  return (
    <div className="flex flex-col items-center">
      <span className="rotulo text-sm whitespace-nowrap">{nome}</span>
      <svg viewBox="-41 -41 82 82" width={76} height={76} className="select-none">
        <Giro id={id} nome={nome} giro={giro} cx={0} cy={0} />
      </svg>
      <span className="text-sm">{(giro * 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span>
    </div>
  )
}
