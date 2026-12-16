import type { KeyboardEvent } from 'react'
import type { Seletor } from '../motor/tipos.ts'
import { useLoja } from '../projeto/loja.ts'

interface Props {
  seletor: Seletor
  posicao: number
  x: number
  y: number
}

/** Puxa e abaixa o eixo. Separado do giro, para um arraste não fazer as duas coisas. */
export function Puxador({ seletor, posicao, x, y }: Props) {
  const posicionar = useLoja((s) => s.posicionar)
  const puxado = posicao > 1
  const trocar = () => posicionar(seletor.id, posicao >= seletor.posicoes.length ? 1 : posicao + 1)
  const aoTeclar = (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    e.stopPropagation()
    trocar()
  }
  return (
    <g
      role="switch"
      tabIndex={0}
      aria-checked={puxado}
      aria-label={`Puxar ${seletor.nome}`}
      className="nodrag nopan group cursor-pointer"
      onClick={trocar}
      onKeyDown={aoTeclar}
    >
      <title>{puxado ? 'Clique para abaixar' : 'Clique para puxar'}</title>
      <rect x={x} y={y} width={82} height={26} rx={5} className="fill-camada stroke-baquelite group-hover:fill-escudo" strokeWidth={1.5} />
      <path
        d={puxado ? `M${x + 8} ${y + 15}L${x + 13} ${y + 9}L${x + 18} ${y + 15}` : `M${x + 8} ${y + 11}L${x + 13} ${y + 17}L${x + 18} ${y + 11}`}
        fill="none"
        className="stroke-baquelite"
        strokeWidth={2.5}
      />
      <text x={x + 23} y={y + 18} className="rotulo fill-baquelite text-[13px]">
        {puxado ? 'puxado' : 'abaixado'}
      </text>
    </g>
  )
}
