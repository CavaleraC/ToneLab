import {
  BaseEdge,
  getBezierPath,
  type ConnectionLineComponentProps,
  type Edge,
  type EdgeProps,
} from '@xyflow/react'
import { createContext, useContext } from 'react'
import type { CorDeFio } from '../projeto/esquema.ts'
import { TINTA } from './cores.ts'
import { tracar, type Ponto } from './rotas.ts'

/** Caminho de cada fio, calculado pela bancada para todos de uma vez. */
export const Rotas = createContext<Map<string, Ponto[]>>(new Map())

export type ArestaFio = Edge<{ cor: CorDeFio; listra?: CorDeFio | undefined }, 'fio'>

export function Fio(p: EdgeProps<ArestaFio>) {
  const rota = useContext(Rotas).get(p.id)
  const caminho = rota ? tracar(rota) : getBezierPath({ ...p, curvature: 0.35 })[0]
  const cor = p.data?.cor ?? 'preto'
  return (
    <>
      <path d={caminho} fill="none" className="fio-realce stroke-baquelite opacity-0" strokeWidth={13} strokeLinecap="round" />
      <path d={caminho} fill="none" stroke={cor === 'preto' ? '#f8faf7' : '#1f2b27'} strokeWidth={5} />
      <BaseEdge path={caminho} interactionWidth={16} style={{ stroke: TINTA[cor], strokeWidth: 3 }} />
      {p.data?.listra && (
        <path d={caminho} fill="none" stroke={TINTA[p.data.listra]} strokeWidth={3} strokeDasharray="8 8" className="pointer-events-none" />
      )}
    </>
  )
}

export function FioSolto({ fromX, fromY, toX, toY, fromPosition, toPosition }: ConnectionLineComponentProps) {
  const [caminho] = getBezierPath({
    sourceX: fromX,
    sourceY: fromY,
    sourcePosition: fromPosition,
    targetX: toX,
    targetY: toY,
    targetPosition: toPosition,
    curvature: 0.35,
  })
  return <path d={caminho} fill="none" className="stroke-baquelite" strokeWidth={3} strokeDasharray="7 5" />
}
