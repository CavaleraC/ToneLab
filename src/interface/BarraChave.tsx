import type { ResultadoTeste } from '../motor/tipos.ts'
import { useLoja } from '../projeto/loja.ts'
import { ehAuxiliar, ehPushPull } from '../projeto/objetivo.ts'
import { descreverAtivas, formatarOhms } from '../projeto/textos.ts'
import { DialogoObjetivo } from './DialogoObjetivo.tsx'
import { Giro } from './Giro.tsx'
import { useTeste } from './teste.tsx'

/** Resultado de cada posição. Clicar em uma muda a chave ou, sem chave, os volumes. */
export function BarraChave() {
  const { linhas, comando } = useTeste()
  const pecas = useLoja((s) => s.projeto.pecas)
  // Volumes em posição intermediária não são nenhuma das linhas: nada fica marcado.
  const atual = useLoja(
    ({ projeto: { estado } }) =>
      1 +
      comando.linhas.findIndex(
        (l) =>
          Object.entries(l.chaves).every(([id, n]) => (estado.chaves[id] ?? 1) === n) &&
          Object.entries(l.giros).every(([id, g]) => (estado.giros[id] ?? 1) === g),
      ),
  )
  const aplicar = useLoja((s) => s.aplicar)
  const total = comando.linhas.length
  const porChave = comando.por === 'chave'
  const auxiliares = pecas.filter((p) => ehAuxiliar(p) && p.id !== comando.id)
  const temPushPull = auxiliares.some(ehPushPull)
  const minis = auxiliares.filter((p) => !ehPushPull(p))
  // Série é o comum: só aparece nos captadores que ficam em paralelo em alguma posição.
  const emParalelo = new Set(
    linhas.flatMap((l) => Object.keys(l.resultado.unioes).filter((id) => l.resultado.unioes[id] === 'paralelo')),
  )
  const soOsQueMudam = (unioes: ResultadoTeste['unioes']) =>
    Object.fromEntries(Object.entries(unioes).filter(([id]) => emParalelo.has(id)))
  const pots = pecas.filter((p) => p.tipo === 'potenciometro')

  return (
    <footer className="flex min-h-40 border-t border-baquelite/20 bg-camada">
      <section aria-label={porChave ? 'Posições da chave' : 'Resultado'} className="min-w-0 flex-1 px-4 pt-3 pb-3">
        <div
          role="radiogroup"
          aria-label={porChave ? 'Posição da chave' : 'Resultado'}
          className="grid"
          style={{ gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))` }}
        >
          {linhas.map((l) => (
            <label
              key={l.numero}
              className="m-0.5 flex min-w-0 flex-col items-center gap-0.5 rounded-md px-1.5 py-1.5 text-center has-checked:bg-escudo has-focus-visible:outline-2 has-focus-visible:outline-baquelite"
            >
              {total > 1 && (
                <input
                  type="radio"
                  name="posicao"
                  className="sr-only"
                  checked={atual === l.numero}
                  onChange={() => aplicar(comando.linhas[l.numero - 1]!)}
                />
              )}
              {comando.por === 'volumes' && <strong className="text-[13px] leading-tight">{comando.linhas[l.numero - 1]?.rotulo}</strong>}
              <span className="text-sm">
                {porChave && <strong className="mr-1.5 text-base">{l.numero}</strong>}
                {formatarOhms(l.resultado.leitura)}
              </span>
              <span className="text-[13px] leading-tight text-balance">
                {descreverAtivas(pecas, l.resultado.bobinas, soOsQueMudam(l.resultado.unioes))}
              </span>
              {l.faltas && <Objetivo faltas={l.faltas} />}
            </label>
          ))}
        </div>
        {linhas.length === 0 && <p className="text-sm">O resultado de cada posição aparece aqui quando houver um jack e fios ligados.</p>}
        {linhas.length > 0 && (
          <div className="flex items-center justify-between gap-4 pt-1 text-[13px]">
            <span className="opacity-75">
              {comando.por === 'volumes' ? 'Cada volume no 10 ou no zero, com o tone no 10.' : 'Teste com volume e tone no 10.'}
              {total > 1 && ` Teclas 1 a ${total} mudam ${porChave ? 'a posição' : 'os volumes'}.`}
              {temPushPull && ' Os push-pulls valem como estão; o objetivo é com eles abaixados.'}
              {minis.length > 0 && ' O mini toggle vale como está; o objetivo é com ele na posição 1.'}</span>
            <DialogoObjetivo comando={comando} />
          </div>
        )}
      </section>
      {pots.length + minis.length > 0 && (
        <section
          aria-label="Botões"
          className="flex max-w-[38%] shrink-0 items-center gap-5 overflow-x-auto border-l border-baquelite/15 px-5"
        >
          {pots.map((p) => (
            <BotaoComValor key={p.id} id={p.id} nome={p.nome} puxa={!!p.pushPull} />
          ))}
          {minis.map((p) => (
            <BotaoDoMini key={p.id} id={p.id} nome={p.nome} />
          ))}
        </section>
      )}
    </footer>
  )
}

/** Check verde se a posição faz o que o objetivo pede; senão, o que falta. */
function Objetivo({ faltas }: { faltas: string[] }) {
  if (faltas.length === 0) {
    return (
      <svg viewBox="0 0 18 18" width={18} height={18} role="img" aria-label="Tudo certo" className="mt-0.5">
        <circle cx={9} cy={9} r={9} className="fill-viva" />
        <path d="M5 9.3L7.9 12.2L13 6.4" fill="none" className="stroke-camada" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    )
  }
  return (
    <span className="text-[13px] leading-tight font-semibold text-balance">
      <span className="text-orange-drop">✘</span> {faltas.join('. ')}
    </span>
  )
}

function BotaoDoMini({ id, nome }: { id: string; nome: string }) {
  const posicao = useLoja((s) => s.projeto.estado.chaves[id] ?? 1)
  const posicionar = useLoja((s) => s.posicionar)
  return (
    <div role="group" aria-label={nome} className="flex flex-col items-center gap-2">
      <span className="rotulo text-sm whitespace-nowrap">{nome}</span>
      <div className="flex gap-1">
        {[1, 2].map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={posicao === n}
            aria-label={`${nome}, posição ${n}`}
            className="rounded border border-baquelite/25 px-3 py-1 text-sm hover:bg-escudo aria-pressed:border-baquelite aria-pressed:bg-baquelite aria-pressed:text-camada"
            onClick={() => posicionar(id, n)}
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  )
}

function BotaoComValor({ id, nome, puxa }: { id: string; nome: string; puxa: boolean }) {
  const puxado = useLoja((s) => puxa && (s.projeto.estado.chaves[id] ?? 1) > 1)
  const posicionar = useLoja((s) => s.posicionar)
  const giro = useLoja((s) => s.projeto.estado.giros[id] ?? 1)
  return (
    <div className="flex flex-col items-center">
      <span className="rotulo text-sm whitespace-nowrap">{nome}</span>
      <svg viewBox="-41 -41 82 82" width={76} height={76} className="select-none">
        <Giro id={id} nome={nome} giro={giro} cx={0} cy={0} puxado={puxado} />
      </svg>
      <span className="flex items-center gap-2 text-sm">{(giro * 10).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
        {puxa && (
          <button
            type="button"
            aria-pressed={puxado}
            className="rounded border border-baquelite/25 px-1.5 text-[13px] hover:bg-escudo aria-pressed:border-baquelite aria-pressed:bg-baquelite aria-pressed:text-camada"
            onClick={() => posicionar(id, puxado ? 1 : 2)}
          >
            {puxado ? 'Abaixar' : 'Puxar'}
          </button>
        )}
      </span>
    </div>
  )
}
