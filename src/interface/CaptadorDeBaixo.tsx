import type { ReactNode } from 'react'
import type { Captador, Uniao } from '../motor/tipos.ts'

/** Centros de `n` polos, do primeiro ao último. */
export const entre = (de: number, ate: number, n: number) =>
  Array.from({ length: n }, (_, i) => de + (i * (ate - de)) / (n - 1))

/** Dois polos por corda, dentro de uma faixa. */
const pares = (de: number, w: number, cordas: number) =>
  Array.from({ length: cordas }, (_, i) => de + ((i + 0.5) * w) / cordas).flatMap((x) => [
    x - (0.2 * w) / cordas,
    x + (0.2 * w) / cordas,
  ])

export const Polos = ({ xs, y, r }: { xs: number[]; y: number; r: number }) =>
  xs.map((x) => <circle key={x} cx={x} cy={y} r={r} className="fill-metal stroke-baquelite" />)

/** A cor de bobina que soa, por cima da apagada: some aos poucos quando o volume desce. */
export const Luz = ({ brilho, ...lugar }: { brilho: number; x: number; y: number; width: number; height: number; rx: number }) =>
  brilho > 0 && <rect {...lugar} opacity={brilho} strokeWidth={2.5} className="fill-viva stroke-baquelite" />

/** Fios entre as bobinas: um lado só em série, os dois em paralelo. `de` e `ate` são as pontas delas. */
export function Emendas({ uniao, de, ate, alturas: [a, b], folga, className }: {
  uniao: Uniao | undefined
  de: number
  ate: number
  alturas: [number, number]
  folga: number
  className: string
}) {
  if (!uniao) return null
  return (
    <path
      d={`M${ate} ${a}h${folga}V${b}h${-folga}${uniao === 'paralelo' ? `M${de} ${a}h${-folga}V${b}h${folga}` : ''}`}
      fill="none"
      strokeWidth={3}
      strokeLinejoin="round"
      className={className}
    />
  )
}

interface Props {
  peca: Captador
  brilhos: Map<string, number>
  uniao: Uniao | undefined
  cordas: number
}

const CAPA = 'fill-baquelite stroke-baquelite'

/** Corpos de 210 × 120, com a corda grave à esquerda. Desenho próprio, sem medida de fabricante. */
export function CaptadorDeBaixo({ peca, brilhos, uniao, cordas }: Props) {
  const bobina = (i: number, x: number, y: number, w: number, h: number, polos?: ReactNode) => {
    const b = peca.bobinas[i]
    if (!b) return null
    const brilho = brilhos.get(`${peca.id}.${b.id}`) ?? 0
    const ativa = brilho > 0
    // Sem polos, o contorno é só o lugar da bobina sob a capa lisa.
    const escondida = !polos
    return (
      <g key={i} role="img" aria-label={`${peca.nome}, ${b.nome}: ${ativa ? 'ativa' : 'apagada'}`} data-ativa={ativa}>
        <rect
          x={x}
          y={y}
          width={w}
          height={h}
          rx={7}
          strokeWidth={1.5}
          strokeDasharray={escondida ? '5 4' : undefined}
          className={`${escondida ? 'stroke-metal/50' : 'stroke-baquelite'} ${escondida ? 'fill-transparent' : 'fill-bobina'}`}
        />
        <Luz brilho={brilho} x={x} y={y} width={w} height={h} rx={7} />
        {polos}
      </g>
    )
  }
  const base = (y: number) => (
    <rect x={48} y={y} width={114} height={120 - y} rx={5} className="fill-fenolite stroke-baquelite" strokeWidth={1.5} />
  )
  switch (peca.formato) {
    case 'precision': {
      const graves = Math.ceil(cordas / 2)
      const raio = (n: number) => (n > 2 ? 4.5 : 5.5)
      return (
        <>
          {base(94)}
          <rect x={6} y={22} width={104} height={42} rx={9} className={CAPA} />
          <rect x={100} y={58} width={104} height={42} rx={9} className={CAPA} />
          {bobina(0, 13, 27, 90, 32, <Polos xs={pares(13, 90, graves)} y={43} r={raio(graves)} />)}
          {bobina(1, 107, 63, 90, 32, <Polos xs={pares(107, 90, cordas - graves)} y={79} r={raio(cordas - graves)} />)}
        </>
      )
    }
    case 'jazz':
      return (
        <>
          {base(80)}
          {[58, 152].map((x) => (
            <g key={x}>
              <rect x={x - 11} y={34} width={22} height={62} rx={9} className={CAPA} />
              <circle cx={x} cy={41} r={3} className="fill-metal" />
              <circle cx={x} cy={89} r={3} className="fill-metal" />
            </g>
          ))}
          <rect x={3} y={47} width={204} height={36} rx={7} className={CAPA} />
          {bobina(0, 10, 52, 190, 26, <Polos xs={pares(10, 190, cordas)} y={65} r={cordas > 4 ? 4.5 : 5.5} />)}
        </>
      )
    case 'musicman': {
      const polos = entre(19 + 86 / cordas, 191 - 86 / cordas, cordas)
      return (
        <>
          {([[1, 50], [187, 32], [187, 70]] as const).map(([x, y]) => (
            <g key={`${x} ${y}`}>
              <rect x={x} y={y} width={22} height={32} rx={11} className={CAPA} />
              <circle cx={x === 1 ? 7 : 203} cy={y + 16} r={3} className="fill-metal" />
            </g>
          ))}
          <rect x={12} y={22} width={186} height={98} rx={9} className={CAPA} />
          {[0, 1].map((i) =>
            bobina(i, 19, 26 + i * 37, 172, 33, <Polos xs={polos} y={42.5 + i * 37} r={cordas > 5 ? 9 : 11} />),
          )}
          <Emendas uniao={uniao} de={19} ate={191} alturas={[42.5, 79.5]} folga={3.5} className="stroke-marfim" />
        </>
      )
    }
    default:
      return (
        <>
          <rect x={2} y={22} width={206} height={98} rx={12} className={CAPA} />
          {([[13, 33], [197, 33], [13, 109], [197, 109]] as const).map(([x, y]) => (
            <circle key={`${x} ${y}`} cx={x} cy={y} r={3.5} className="fill-metal" />
          ))}
          {peca.ativo?.barras === 'uma' ? (
            bobina(0, 28, 47, 154, 30)
          ) : peca.ativo?.barras === 'divididas' ? (
            <>
              {bobina(0, 28, 29, 82, 30)}
              {bobina(1, 100, 65, 82, 30)}
            </>
          ) : (
            <>
              {bobina(0, 28, 29, 154, 30)}
              {bobina(1, 28, 65, 154, 30)}
            </>
          )}
          <Emendas uniao={uniao} de={28} ate={182} alturas={[44, 80]} folga={9} className="stroke-marfim" />
        </>
      )
  }
}
