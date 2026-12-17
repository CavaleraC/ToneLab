import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Chave } from '../motor/tipos.ts'
import { useLoja } from '../projeto/loja.ts'

interface Props {
  peca: Chave
  formato: NonNullable<Chave['formato']>
  posicao: number
  porTras: boolean
  w: number
}

/** Passo entre posições, em unidades do desenho. */
const PASSO = { lamina: 34, super: 34, toggle: 26, mini: 40, 'push-pull': 22 }

/**
 * A alavanca segue o ponteiro e encaixa na posição mais próxima ao soltar.
 * Lâmina e toggle correm de lado; o push-pull sobe e desce.
 */
export function Alavanca({ peca, formato, posicao, porTras, w }: Props) {
  const posicionar = useLoja((s) => s.posicionar)
  const total = peca.posicoes.length
  const lamina = formato === 'lamina' || formato === 'super'
  const toggle = formato === 'toggle' || formato === 'mini'
  const passo = lamina ? Math.min(PASSO.lamina, (w - 110) / Math.max(1, total - 1)) : PASSO[formato]
  const vertical = formato === 'push-pull'
  /** Só duas posições: um clique basta. */
  const alterna = vertical || formato === 'mini'
  // Curso contínuo, de 0 (posição 1) a total - 1.
  const [solta, setSolta] = useState<number | null>(null)
  const pega = useRef<{ ponteiro: number; curso: number; moveu: boolean } | null>(null)
  const curso = solta ?? posicao - 1
  const sentido = porTras && !vertical ? -1 : 1
  const desvio = (curso - (total - 1) / 2) * passo * sentido

  const naPeca = (e: PointerEvent<SVGGElement>) => {
    const tela = e.currentTarget.ownerSVGElement!.getScreenCTM()!
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(tela.inverse())
    return vertical ? -p.y : p.x * sentido
  }
  const mudar = (n: number) => {
    const valida = Math.min(total, Math.max(1, n))
    if (valida !== posicao) posicionar(peca.id, valida)
  }
  const aoMover = (e: PointerEvent<SVGGElement>) => {
    const p = pega.current
    if (!p) return
    const agora = naPeca(e)
    if (Math.abs(agora - p.ponteiro) > 2) p.moveu = true
    if (!p.moveu) return
    const novo = Math.min(total - 1, Math.max(0, p.curso + (agora - p.ponteiro) / passo))
    setSolta(novo)
    mudar(Math.round(novo) + 1)
  }
  const aoSoltar = () => {
    // Um clique, sem arrastar, puxa ou abaixa o push-pull e vira o mini toggle.
    if (pega.current && !pega.current.moveu && alterna) mudar(posicao === total ? 1 : posicao + 1)
    pega.current = null
    setSolta(null)
  }
  const aoTeclar = (e: KeyboardEvent) => {
    const passos: Record<string, number> = {
      ArrowRight: sentido,
      ArrowLeft: -sentido,
      ArrowUp: vertical ? 1 : sentido,
      ArrowDown: vertical ? -1 : -sentido,
    }
    let alvo: number | null = null
    if (e.key === 'Home') alvo = 1
    else if (e.key === 'End') alvo = total
    else if (e.key in passos) alvo = posicao + passos[e.key]!
    else if (alterna && (e.key === 'Enter' || e.key === ' ')) alvo = posicao === total ? 1 : posicao + 1
    if (alvo === null) return
    e.preventDefault()
    // Na bancada, as setas também moveriam a peça.
    e.stopPropagation()
    mudar(alvo)
  }

  return (
    <g transform={formato === 'super' ? 'translate(0 75)' : undefined}>
      {lamina && (
        <rect
          x={w / 2 - ((total - 1) / 2) * passo - 12}
          y={40}
          width={(total - 1) * passo + 24}
          height={10}
          rx={5}
          className="fill-baquelite"
        />
      )}
      {toggle && (
        <>
          <rect x={w / 2 - 34} y={56} width={68} height={14} rx={2} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          <ellipse cx={w / 2} cy={56} rx={22} ry={8} className="fill-chapa stroke-baquelite" strokeWidth={1.5} />
        </>
      )}
      <g
        role="slider"
        tabIndex={0}
        aria-label={`Posição de ${peca.nome}`}
        aria-valuemin={1}
        aria-valuemax={total}
        aria-valuenow={posicao}
        aria-valuetext={vertical ? (posicao === 1 ? 'Abaixado' : 'Puxado') : `Posição ${posicao} de ${total}`}
        className={`nodrag nopan touch-none ${vertical ? 'cursor-ns-resize' : 'cursor-ew-resize'}`}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pega.current = { ponteiro: naPeca(e), curso: posicao - 1, moveu: false }
        }}
        onPointerMove={aoMover}
        onLostPointerCapture={aoSoltar}
        onKeyDown={aoTeclar}
      >
        {lamina && (
          <g transform={`translate(${w / 2 + desvio} 0)`}>
            <rect x={-18} y={20} width={36} height={50} fill="transparent" />
            <rect x={-12} y={25} width={24} height={40} rx={8} className="fill-marfim stroke-baquelite" strokeWidth={2} />
            <path d="M-5 35V55M0 35V55M5 35V55" className="stroke-baquelite" />
          </g>
        )}
        {toggle && (
          <g transform={`rotate(${desvio} ${w / 2} 58)`}>
            <rect x={w / 2 - 16} y={16} width={32} height={42} fill="transparent" />
            <path
              d={`M${w / 2 - 3.5} 58L${w / 2 - 5} 32H${w / 2 + 5}L${w / 2 + 3.5} 58Z`}
              className="fill-metal stroke-baquelite"
              strokeWidth={1.5}
            />
            {formato === 'toggle' ? (
              <rect x={w / 2 - 8} y={20} width={16} height={22} rx={7} className="fill-marfim stroke-baquelite" strokeWidth={2} />
            ) : (
              // Bastão de metal, sem capa.
              <rect x={w / 2 - 5.5} y={21} width={11} height={22} rx={5.5} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
            )}
          </g>
        )}
        {formato === 'push-pull' && (
          <>
            <rect x={w / 2 - 34} y={18} width={68} height={50} fill="transparent" />
            <g transform={`translate(0 ${-curso * 14})`}>
              <rect x={w / 2 - 5} y={48} width={10} height={26} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
              <rect x={w / 2 - 27} y={35} width={54} height={17} rx={4} className="fill-baquelite" />
              <path
                d={Array.from({ length: 7 }, (_, i) => `M${w / 2 - 21 + i * 7} 38V49`).join('')}
                className="stroke-solda"
              />
            </g>
            <rect x={w / 2 - 40} y={62} width={80} height={10} rx={2} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          </>
        )}
      </g>
      {vertical && (
        <text x={w / 2 + 36} y={50} className="rotulo fill-baquelite text-[12px]">
          {posicao === 1 ? 'abaixado' : 'puxado'}
        </text>
      )}
    </g>
  )
}
