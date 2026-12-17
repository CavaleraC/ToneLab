import {
  Background,
  ConnectionMode,
  Controls,
  ReactFlow,
  reconnectEdge,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type OnSelectionChangeParams,
} from '@xyflow/react'
import { useCallback, useEffect, useMemo, useRef, type DragEvent } from 'react'
import { acharItem } from '../catalogo/pecas.ts'
import { excluir } from './avisar.ts'
import { ligar, moverPecas, pecaDoTerminal, podeLigar, religar } from '../projeto/editar.ts'
import { useLoja } from '../projeto/loja.ts'
import { Fio, FioSolto, Rotas, type ArestaFio } from './Fio.tsx'
import { rotasDe } from './medidas.ts'
import { NoPeca, type NoDePeca } from './NoPeca.tsx'
import { useVista } from './vista.ts'

const tiposDeNo = { peca: NoPeca }
const tiposDeAresta = { fio: Fio }
export const TIPO_ARRASTE = 'application/x-tonelab-peca'

const textosDeAcesso = {
  'controls.ariaLabel': 'Zoom da bancada',
  'controls.zoomIn.ariaLabel': 'Aproximar',
  'controls.zoomOut.ariaLabel': 'Afastar',
  'controls.fitView.ariaLabel': 'Ver tudo',
  'node.a11yDescription.default': 'Enter seleciona a peça. As setas movem e Delete remove.',
  'node.a11yDescription.keyboardDisabled': 'Enter seleciona a peça. Delete remove.',
  'edge.a11yDescription.default': 'Enter seleciona o fio. Delete remove.',
}

export interface Selecao {
  pecas: string[]
  fios: string[]
}

interface Props {
  aoSelecionar: (s: Selecao) => void
  aoSoltarPeca: (chave: string, posicao: { x: number; y: number }) => void
  /** Peça recém-criada, que deve aparecer selecionada. */
  nova: { id: string } | null
}

export function Bancada({ aoSelecionar, aoSoltarPeca, nova }: Props) {
  const { pecas, posicoes, fios } = useLoja((s) => s.projeto)
  const editar = useLoja((s) => s.editar)
  const [nos, setNos, aoMudarNos] = useNodesState<NoDePeca>([])
  const [arestas, setArestas, aoMudarArestas] = useEdgesState<ArestaFio>([])
  const { screenToFlowPosition } = useReactFlow()
  const porTras = useVista((s) => s.porTras)
  const jaSelecionada = useRef<{ id: string } | null>(null)

  // A loja é a fonte. O React Flow guarda só seleção, medidas e o arraste em curso.
  useEffect(() => {
    const destacar = nova !== null && nova !== jaSelecionada.current && pecas.some((p) => p.id === nova.id)
    if (destacar) jaSelecionada.current = nova
    setNos((antes) => {
      const por = new Map(antes.map((n) => [n.id, n]))
      return pecas.map((peca) => {
        const anterior = por.get(peca.id)
        return {
          ...anterior,
          id: peca.id,
          type: 'peca' as const,
          position: posicoes[peca.id] ?? { x: 0, y: 0 },
          data: { peca },
          ariaLabel: peca.nome,
          selected: destacar ? peca.id === nova.id : (anterior?.selected ?? false),
        }
      })
    })
    if (destacar) setArestas((antes) => antes.map((a) => ({ ...a, selected: false })))
  }, [pecas, posicoes, nova, setNos, setArestas])

  useEffect(() => {
    setArestas((antes) => {
      const marcadas = new Set(antes.filter((a) => a.selected).map((a) => a.id))
      return fios.map((f) => ({
        id: f.id,
        type: 'fio' as const,
        source: pecaDoTerminal(f.de),
        sourceHandle: f.de,
        target: pecaDoTerminal(f.para),
        targetHandle: f.para,
        data: { cor: f.cor, listra: f.listra },
        selected: marcadas.has(f.id),
      }))
    })
  }, [fios, setArestas])

  // Segue o arraste em curso. Só a posição conta: seleção e medidas não refazem as rotas.
  const onde = nos.map((n) => `${n.id}@${n.position.x},${n.position.y}`).join()
  const rotas = useMemo(
    () => rotasDe({ pecas, fios }, { ...posicoes, ...Object.fromEntries(nos.map((n) => [n.id, n.position])) }, porTras),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pecas, fios, posicoes, onde, porTras],
  )

  // Precisa ser estável: o React Flow chama de novo a cada função nova.
  const aoMudarSelecao = useCallback(
    ({ nodes, edges }: OnSelectionChangeParams) =>
      aoSelecionar({ pecas: nodes.map((n) => n.id), fios: edges.map((a) => a.id) }),
    [aoSelecionar],
  )

  const gravarPosicoes = (quais: NoDePeca[], grupo?: string) =>
    editar((p) => moverPecas(p, Object.fromEntries(quais.map((n) => [n.id, n.position]))), grupo)

  const aoLigar = (c: Connection) => {
    if (c.sourceHandle && c.targetHandle) editar((p) => ligar(p, c.sourceHandle!, c.targetHandle!))
  }
  const valido = (c: Connection | Edge) =>
    !!c.sourceHandle && !!c.targetHandle && podeLigar(useLoja.getState().projeto, c.sourceHandle, c.targetHandle)

  const aoSoltar = (e: DragEvent) => {
    const chave = e.dataTransfer.getData(TIPO_ARRASTE)
    if (!acharItem(chave)) return
    e.preventDefault()
    aoSoltarPeca(chave, screenToFlowPosition({ x: e.clientX, y: e.clientY }))
  }

  return (
    <Rotas.Provider value={rotas}>
    <ReactFlow<NoDePeca, ArestaFio>
      aria-label="Bancada"
      nodes={nos}
      edges={arestas}
      nodeTypes={tiposDeNo}
      edgeTypes={tiposDeAresta}
      onNodesChange={aoMudarNos}
      onEdgesChange={aoMudarArestas}
      onNodeDragStop={(_, __, arrastados) => gravarPosicoes(arrastados)}
      onSelectionDragStop={(_, arrastados) => gravarPosicoes(arrastados)}
      onKeyUp={(e) => {
        if (!e.key.startsWith('Arrow')) return
        const movidas = nos.filter((n) => n.selected)
        gravarPosicoes(movidas, `setas-${movidas.map((n) => n.id).join()}`)
      }}
      onSelectionChange={aoMudarSelecao}
      onConnect={aoLigar}
      isValidConnection={valido}
      onReconnect={(antiga, c) => {
        if (!c.sourceHandle || !c.targetHandle) return
        setArestas((a) => reconnectEdge(antiga, c, a, { shouldReplaceId: false }))
        editar((p) => religar(p, antiga.id, c.sourceHandle!, c.targetHandle!))
      }}
      // Quem apaga é a loja, para poder desfazer.
      onBeforeDelete={async ({ nodes, edges }) => {
        excluir(nodes.map((n) => n.id), edges.map((a) => a.id))
        return false
      }}
      onDragOver={(e) => {
        if (e.dataTransfer.types.includes(TIPO_ARRASTE)) e.preventDefault()
      }}
      onDrop={aoSoltar}
      connectionMode={ConnectionMode.Loose}
      connectionLineComponent={FioSolto}
      connectionRadius={22}
      deleteKeyCode={['Delete', 'Backspace']}
      minZoom={0.3}
      maxZoom={2}
      ariaLabelConfig={textosDeAcesso}
    >
      <Background gap={28} size={1.5} color="#b4c4b8" />
      <Controls
        showInteractive={false}
        className="overflow-hidden rounded-md border border-baquelite/25 bg-camada [&_button]:flex [&_button]:size-8 [&_button]:items-center [&_button]:justify-center [&_button:hover]:bg-escudo [&_svg]:size-3.5"
      />
    </ReactFlow>
    </Rotas.Provider>
  )
}
