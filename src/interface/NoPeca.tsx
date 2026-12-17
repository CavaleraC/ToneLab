import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from '@xyflow/react'
import { useEffect, useMemo } from 'react'
import type { Peca } from '../motor/tipos.ts'
import { useLoja } from '../projeto/loja.ts'
import { nomeDoTerminal, uniaoDe } from '../projeto/textos.ts'
import { Desenho } from './Desenho.tsx'
import { medidas } from './medidas.ts'
import { Solda } from './Solda.tsx'
import { useOhmimetro, type Ponta } from './ohmimetro.ts'
import { COR_DA_PONTA } from './PainelOhmimetro.tsx'
import { useTeste } from './teste.tsx'
import { useVista } from './vista.ts'

export type NoDePeca = Node<{ peca: Peca }, 'peca'>

export function NoPeca({ data: { peca }, selected }: NodeProps<NoDePeca>) {
  const { alvos, brilhos, resultado } = useTeste()
  const pecas = useLoja((s) => s.projeto.pecas)
  const fios = useLoja((s) => s.projeto.fios)
  const posicao = useLoja((s) => s.projeto.estado.chaves[peca.id] ?? 1)
  const giro = useLoja((s) => s.projeto.estado.giros[peca.id] ?? 1)
  const porTras = useVista((s) => s.porTras)
  const { ligado: medindo, pontas, escolhida, escolher, encostar } = useOhmimetro()
  const atualizar = useUpdateNodeInternals()
  const { w, h, lugares } = medidas(peca, porTras)
  const onde = (ponta: Ponta) => lugares.find((l) => l.terminal === pontas[ponta])?.x
  // Em pinos vizinhos, cada ponta sai para o seu lado.
  const trocadas = (onde('vermelha') ?? 0) > (onde('preta') ?? Infinity)
  const paraEsquerda = (ponta: Ponta) => (ponta === 'vermelha') !== trocadas
  const inclinacao = (ponta: Ponta, acima: boolean) => (paraEsquerda(ponta) !== acima ? 28 : -28) + (acima ? 180 : 0)
  const soldados = useMemo(() => {
    const n = new Map<string, number>()
    for (const t of fios.flatMap((f) => [f.de, f.para])) n.set(t, (n.get(t) ?? 0) + 1)
    return n
  }, [fios])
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
        <Desenho peca={peca} porTras={porTras} posicao={posicao} giro={giro} brilhos={brilhos} uniao={uniaoDe(peca, resultado?.unioes ?? {})} />
        {/* A peça fica acima dos fios: a solda cobre a ponta deles. */}
        {lugares.map((l) => (
          <Solda key={l.terminal} lugar={l} fios={soldados.get(l.terminal) ?? 0} />
        ))}
      </svg>
      {lugares.map((l) => (
        <Handle
          key={l.terminal}
          id={l.terminal}
          type="source"
          position={l.acima ? Position.Top : Position.Bottom}
          className="terminal"
          data-alvo={alvos.has(l.terminal)}
          title={nomeDoTerminal(pecas, l.terminal)}
          style={{ left: l.x, top: l.y, width: Math.max(16, l.largura + 8) }}
        />
      ))}
      {/* Com o ohmímetro ligado, o clique no pino encosta a ponta em vez de puxar um fio. */}
      {medindo &&
        lugares.map((l) => (
          <button
            key={l.terminal}
            type="button"
            className="nodrag nopan absolute z-3 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full hover:ring-2 hover:ring-baquelite"
            style={{ left: l.x, top: l.y, width: Math.max(24, l.largura + 12), cursor: 'crosshair' }}
            aria-label={`Medir em ${nomeDoTerminal(pecas, l.terminal)}`}
            title={nomeDoTerminal(pecas, l.terminal)}
            onClick={(e) => {
              e.stopPropagation()
              encostar(l.terminal)
            }}
            onKeyDown={(e) => {
              // Enter e espaço clicam no pino, sem selecionar a peça. O resto, como a tecla O, segue.
              if (e.key === 'Enter' || e.key === ' ') e.stopPropagation()
            }}
          />
        ))}
      {medindo && (
        <svg width={w} height={h} className="pointer-events-none absolute inset-0 z-4 overflow-visible">
          {(['vermelha', 'preta'] as const).map((ponta) => {
            const l = lugares.find((x) => x.terminal === pontas[ponta])
            return (
              l && (
                // A agulha encosta no furo e o cabo sai para fora da peça, longe dos nomes dos pinos.
                <g
                  key={ponta}
                  transform={`translate(${l.x} ${l.y}) rotate(${inclinacao(ponta, !!l.acima)})`}
                  className="nodrag nopan pointer-events-auto cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation()
                    escolher(ponta)
                  }}
                >
                  <title>{`Ponta ${ponta}${escolhida === ponta ? ', escolhida' : ': clique para escolher'}`}</title>
                  {escolhida === ponta && (
                    <rect x={-10} y={11} width={20} height={54} rx={9} fill="none" className="stroke-baquelite" strokeWidth={2} strokeDasharray="4 3" />
                  )}
                  <path d="M0 0V16" className="stroke-baquelite" strokeWidth={4} strokeLinecap="round" />
                  <path d="M0 0V16" className="stroke-metal" strokeWidth={2} strokeLinecap="round" />
                  <rect x={-6} y={15} width={12} height={46} rx={5} fill={COR_DA_PONTA[ponta]} className="stroke-camada" strokeWidth={1.5} />
                  <rect x={-8} y={20} width={16} height={5} rx={2.5} fill={COR_DA_PONTA[ponta]} className="stroke-camada" strokeWidth={1} />
                </g>
              )
            )
          })}
        </svg>
      )}
    </div>
  )
}
