import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { useLoja } from '../projeto/loja.ts'

/** Curso mecânico de 300°, como no datasheet da CTS. */
const CURSO = 300
/** Pixels de arraste vertical para ir do 0 ao 10. */
const ARRASTE = 160

const PASSOS: Record<string, number> = {
  ArrowUp: 0.05,
  ArrowRight: 0.05,
  ArrowDown: -0.05,
  ArrowLeft: -0.05,
  PageUp: 0.2,
  PageDown: -0.2,
}

interface Props {
  id: string
  nome: string
  giro: number
  /** Visto por trás, o sentido do giro aparece trocado. */
  porTras?: boolean
  /** Eixo do push-pull para fora: o botão aparece mais alto. */
  puxado?: boolean
  cx: number
  cy: number
}

/** Knob em SVG: a mesma peça serve para a bancada e para a barra de baixo. */
export function Giro({ id, nome, giro, porTras = false, puxado = false, cx, cy }: Props) {
  const girar = useLoja((s) => s.girar)
  const inicio = useRef<{ y: number; giro: number } | null>(null)

  const aoTeclar = (e: KeyboardEvent) => {
    const novo =
      e.key === 'Home' ? 0 : e.key === 'End' ? 1 : e.key in PASSOS ? Math.round((giro + PASSOS[e.key]!) * 100) / 100 : null
    if (novo === null) return
    e.preventDefault()
    // Na bancada, as setas também moveriam a peça.
    e.stopPropagation()
    girar(id, novo)
  }
  const aoPressionar = (e: PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return
    inicio.current = { y: e.clientY, giro }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const aoMover = (e: PointerEvent) => {
    if (inicio.current) girar(id, inicio.current.giro + (inicio.current.y - e.clientY) / ARRASTE)
  }

  const angulo = (g: number) => (g - 0.5) * CURSO * (porTras ? -1 : 1)

  return (
    <g
      role="slider"
      tabIndex={0}
      aria-label={nome}
      aria-valuemin={0}
      aria-valuemax={10}
      aria-valuenow={Math.round(giro * 100) / 10}
      className="nodrag nopan cursor-ns-resize touch-none"
      transform={`translate(${cx} ${cy})`}
      onKeyDown={aoTeclar}
      onPointerDown={aoPressionar}
      onPointerMove={aoMover}
      onLostPointerCapture={() => (inicio.current = null)}
      onDoubleClick={() => girar(id, 1)}
    >
      <title>Arraste para cima ou para baixo. Dois cliques: 10</title>
      {Array.from({ length: 11 }, (_, i) => (
        <path
          key={i}
          d="M0 -40V-35"
          transform={`rotate(${angulo(i / 10)})`}
          className="stroke-baquelite"
          strokeWidth={i % 5 === 0 ? 2.5 : 1}
        />
      ))}
      {puxado && <path d="M-32 -10V2A32 32 0 0 0 32 2V-10Z" className="fill-solda stroke-baquelite" strokeWidth={1.5} />}
      <g transform={puxado ? 'translate(0 -10)' : undefined}>
        <circle r={32} className="fill-baquelite" />
        <circle r={22} className="fill-none stroke-solda" />
        <path
          d="M0 -29V-12"
          strokeWidth={4}
          strokeLinecap="round"
          className="stroke-marfim"
          transform={`rotate(${angulo(giro)})`}
        />
      </g>
    </g>
  )
}
