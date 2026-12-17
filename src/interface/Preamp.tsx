import type { Bateria, Jack, Preamp } from '../motor/tipos.ts'
import type { Medidas } from './medidas.ts'

/** Caixa fechada: o circuito de dentro não é simulado. Os pinos vêm de `Desenho`. */
export function CaixaDoPreamp({ peca, m }: { peca: Preamp; m: Medidas }) {
  const placa = peca.controles.filter((c) => c.tipo === 'placa')
  const passo = (m.w - 20) / Math.max(placa.length, 1)
  return (
    <>
      <rect x={2} y={24} width={m.w - 4} height={m.base - 24} rx={8} className="fill-baquelite stroke-baquelite" strokeWidth={1.5} />
      <rect x={7} y={29} width={m.w - 14} height={m.base - 34} rx={5} fill="none" className="stroke-marfim" opacity={0.3} />
      {placa.map((c, i) => {
        const x = 10 + passo * (i + 0.5)
        return (
          <g key={c.id}>
            <circle cx={x} cy={54} r={18} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
            <circle cx={x} cy={54} r={12} className="fill-fenolite" />
            <path d={`M${x} 54V44`} className="stroke-marfim" strokeWidth={2.5} strokeLinecap="round" />
            <text x={x} y={88} textAnchor="middle" className="rotulo fill-marfim text-[12px]">
              {caber(c.nome, passo)}
            </text>
          </g>
        )
      })}
      {peca.controles.map((c) => {
        const xs = m.lugares.filter((l) => l.terminal.startsWith(`${peca.id}.${c.id}.`)).map((l) => l.x)
        if (xs.length === 0) return null
        const [a, b] = [Math.min(...xs) - 11, Math.max(...xs) + 11]
        return (
          <g key={c.id}>
            <path d={`M${a} ${m.base - 23}V${m.base - 28}H${b}V${m.base - 23}`} fill="none" className="stroke-marfim" strokeWidth={1.5} />
            <text x={(a + b) / 2} y={m.base - 34} textAnchor="middle" className="rotulo fill-marfim text-[12px]">
              {caber(c.nome, b - a + 14)}
            </text>
          </g>
        )
      })}
    </>
  )
}

const caber = (nome: string, w: number) => {
  const n = Math.max(3, Math.floor(w / 6.4))
  return nome.length > n ? `${nome.slice(0, n - 1)}…` : nome
}

/** Uma caixa de 9 V, ou duas lado a lado quando a peça vale 18 V. */
export function CorpoDaBateria({ peca, m }: { peca: Bateria; m: Medidas }) {
  const n = peca.tensao === 18 ? 2 : 1
  const w = (m.w - 8) / n
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <g key={i} transform={`translate(${4 + i * w} 0)`}>
          <rect x={0} y={26} width={w} height={m.base - 26} rx={5} className="fill-chapa stroke-baquelite" strokeWidth={1.5} />
          <rect x={0} y={44} width={w} height={26} className="fill-baquelite" />
          <text x={w / 2} y={62} textAnchor="middle" className="rotulo fill-marfim text-[14px]">
            9 V
          </text>
        </g>
      ))}
    </>
  )
}

/** Três contatos: o anel é o que liga a bateria. */
export function CorpoDoJack({ peca, m }: { peca: Jack; m: Medidas }) {
  const meio = m.w / 2
  const canto = (i: number) => `${meio + 24 * Math.cos((i * Math.PI) / 3)} ${54 + 24 * Math.sin((i * Math.PI) / 3)}`
  return (
    <>
      <rect x={8} y={84} width={m.w - 16} height={24} rx={3} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
      <circle cx={meio} cy={54} r={32} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
      <path d={`M${Array.from({ length: 6 }, (_, i) => canto(i)).join('L')}Z`} className="fill-chapa stroke-baquelite" strokeWidth={1.5} />
      <circle cx={meio} cy={54} r={15} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
      {peca.estereo && <circle cx={meio} cy={54} r={12.2} fill="none" className="stroke-baquelite" strokeWidth={1.2} />}
      <circle cx={meio} cy={54} r={9.5} className="fill-baquelite" />
    </>
  )
}
