import type { Captador } from '../motor/tipos.ts'
import { entre, Luz, Polos } from './CaptadorDeBaixo.tsx'

interface Props {
  peca: Captador
  brilhos: Map<string, number>
  cordas: number
}

const TRACO = 'stroke-baquelite'

/** Um disco de latão com a cerâmica no meio, que acende. */
function Disco({ x, y, r, brilho }: { x: number; y: number; r: number; brilho: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} strokeWidth={1.5} className={`fill-latao ${TRACO}`} />
      <circle cx={x} cy={y} r={r * 0.7} strokeWidth={1.5} className={`fill-marfim ${TRACO}`} />
      {brilho > 0 && <circle cx={x} cy={y} r={r * 0.7} opacity={brilho} strokeWidth={2.5} className={`fill-viva ${TRACO}`} />}
      <circle cx={x} cy={y - r * 0.42} r={3} className={`fill-metal ${TRACO}`} />
      <circle cx={x} cy={y + r * 0.85} r={3} className={`fill-metal ${TRACO}`} />
    </>
  )
}

const Cabo = ({ d }: { d: string }) => (
  <>
    <path d={d} fill="none" strokeWidth={5} className={TRACO} />
    <path d={d} fill="none" strokeWidth={2.4} className="stroke-marfim" />
  </>
)

/** Corpos de 210 × 120, com a corda grave à esquerda. Desenho próprio, do esboço aprovado. */
export function CaptadorDeViolao({ peca, brilhos, cordas }: Props) {
  const brilhoDe = (i: number) => brilhos.get(`${peca.id}.${peca.bobinas[i]?.id}`) ?? 0
  const grupo = (i: number) => ({
    role: 'img',
    'aria-label': `${peca.nome}, ${peca.bobinas[i]?.nome}: ${brilhoDe(i) > 0 ? 'ativa' : 'apagada'}`,
    'data-ativa': brilhoDe(i) > 0,
  })
  const base = (y: number, w = 114) => (
    <rect x={105 - w / 2} y={y} width={w} height={120 - y} rx={5} className={`fill-fenolite ${TRACO}`} strokeWidth={1.5} />
  )

  switch (peca.formato) {
    case 'rastilho': {
      const xs = entre(9 + 96 / cordas, 201 - 96 / cordas, cordas)
      const w = 156 / cordas
      return (
        <>
          {base(84)}
          <path d="M8 54V36Q105 10 202 36V54Z" strokeWidth={1.5} className={`fill-marfim ${TRACO}`} />
          {xs.map((x) => (
            <path key={x} d={`M${x} ${24 + 13 * ((x - 105) / 97) ** 2}v6`} strokeWidth={2} className={TRACO} />
          ))}
          <rect x={3} y={58} width={204} height={26} rx={6} className={`fill-baquelite ${TRACO}`} />
          <g {...grupo(0)}>
            {xs.map((x) => (
              <g key={x}>
                <rect x={x - w / 2} y={63} width={w} height={16} rx={3} strokeWidth={1.5} className={`fill-bobina ${TRACO}`} />
                <Luz brilho={brilhoDe(0)} x={x - w / 2} y={63} width={w} height={16} rx={3} />
              </g>
            ))}
          </g>
        </>
      )
    }
    case 'contato':
      return (
        <>
          {base(94)}
          <Cabo d="M105 84V100" />
          <g {...grupo(0)}>
            <Disco x={105} y={56} r={34} brilho={brilhoDe(0)} />
          </g>
        </>
      )
    case 'contato3':
      return (
        <>
          {base(92)}
          <Cabo d="M36 76Q40 100 72 100" />
          <Cabo d="M105 76V100" />
          <Cabo d="M174 76Q170 100 138 100" />
          <g {...grupo(0)}>
            {[36, 105, 174].map((x) => (
              <Disco key={x} x={x} y={52} r={30} brilho={brilhoDe(0)} />
            ))}
          </g>
        </>
      )
    default: {
      // O humbucker é mais baixo por bobina, para a boca aparecer por cima.
      const alturas = peca.bobinas.length > 1 ? [49, 75] : [60]
      const [y, h, alto] = alturas.length > 1 ? [33, 58, 22] : [38, 44, 26]
      return (
        <>
          {/* A boca do violão, atrás do captador. */}
          <circle cx={105} cy={68} r={46} strokeWidth={1.5} className={`fill-tampo ${TRACO}`} />
          <circle cx={105} cy={68} r={42} fill="none" strokeWidth={3} className="stroke-fenolite" />
          <circle cx={105} cy={68} r={37} strokeWidth={1.5} className={`fill-baquelite ${TRACO}`} />
          {base(98, 96)}
          {[8, 202].map((x) => (
            <g key={x}>
              <rect x={x - 7} y={45} width={14} height={34} rx={5} strokeWidth={1.5} className={`fill-metal ${TRACO}`} />
              <circle cx={x} cy={62} r={3} className="fill-baquelite" />
            </g>
          ))}
          <rect x={16} y={y} width={178} height={h} rx={16} strokeWidth={1.5} className={`fill-madeira ${TRACO}`} />
          {alturas.map((centro, i) => (
            <g key={centro} {...grupo(i)}>
              <rect x={26} y={centro - alto / 2} width={158} height={alto} rx={9} strokeWidth={1.5} className={`fill-bobina ${TRACO}`} />
              <Luz brilho={brilhoDe(i)} x={26} y={centro - alto / 2} width={158} height={alto} rx={9} />
              <Polos xs={entre(40, 170, cordas)} y={centro} r={5.5} />
            </g>
          ))}
        </>
      )
    }
  }
}
