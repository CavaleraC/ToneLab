import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react'
import { useEffect } from 'react'
import type { Peca } from '../motor/tipos.ts'
import { useLoja } from '../projeto/loja.ts'
import { nomeDoTerminal } from '../projeto/textos.ts'
import { Desenho } from './Desenho.tsx'
import { medidas } from './medidas.ts'
import { useTeste } from './teste.tsx'
import { useVista } from './vista.ts'

export type NoDePeca = Node<{ peca: Peca }, 'peca'>

export function NoPeca({ data: { peca }, selected }: NodeProps<NoDePeca>) {
  const { alvos, ativas } = useTeste()
  const pecas = useLoja((s) => s.projeto.pecas)
  const posicao = useLoja((s) => s.projeto.estado.chaves[peca.id] ?? 1)
  const giro = useLoja((s) => s.projeto.estado.giros[peca.id] ?? 1)
  const porTras = useVista((s) => s.porTras)
  const atualizar = useUpdateNodeInternals()
  const { w, h, lugares } = medidas(peca, porTras)
  const comProblema = alvos.has(peca.id)

  // Os pinos mudam de lugar sem a peça mudar de tamanho: o React Flow não percebe sozinho.
  const pinos = lugares.map((l) => `${l.terminal}@${l.x}`).join()
  useEffect(() => atualizar(peca.id), [atualizar, peca.id, pinos])

  return (
    <div className="relative" style={{ width: w, height: h }}>
      {(selected || comProblema) && (
        <div
          className={`pointer-events-none absolute -inset-2 rounded-lg border-2 ${
            comProblema ? 'border-orange-drop' : 'border-baquelite'
          } ${selected ? '' : 'border-dashed'}`}
        />
      )}
      <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="block overflow-visible select-none">
        <Desenho peca={peca} porTras={porTras} posicao={posicao} giro={giro} ativas={ativas} />
      </svg>
      {lugares.map((l) => (
        <Handle
          key={l.terminal}
          id={l.terminal}
          type="source"
          position={Position.Bottom}
          className="terminal"
          data-alvo={alvos.has(l.terminal)}
          title={nomeDoTerminal(pecas, l.terminal)}
          style={{ left: l.x, top: l.y, width: Math.max(16, l.largura + 8) }}
        />
      ))}
    </div>
  )
}
