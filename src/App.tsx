import { ReactFlowProvider, useNodesInitialized, useReactFlow } from '@xyflow/react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast, Toaster } from 'sonner'
import { acharItem } from './catalogo/pecas.ts'
import { Bancada, type Selecao } from './interface/Bancada.tsx'
import { BarraChave } from './interface/BarraChave.tsx'
import { meusCaptadores, meusPreamps } from './interface/cadastrar.ts'
import { DialogoCaptador } from './interface/DialogoCaptador.tsx'
import { DialogoPreamp } from './interface/DialogoPreamp.tsx'
import { lugarLivre, medidas } from './interface/medidas.ts'
import { useOhmimetro } from './interface/ohmimetro.ts'
import { PainelPecas } from './interface/PainelPecas.tsx'
import { PainelSaida } from './interface/PainelSaida.tsx'
import { ProvedorDeTeste } from './interface/teste.tsx'
import { Topo } from './interface/Topo.tsx'
import { abrirArquivo, baixar, salvarArquivo } from './projeto/arquivo.ts'
import { excluir } from './interface/avisar.ts'
import { acompanhar, comoNoPainel } from './interface/painel.ts'
import { adicionarPeca, pecaDoTerminal } from './projeto/editar.ts'
import { ErroDeArquivo, type Projeto } from './projeto/esquema.ts'
import { useLoja } from './projeto/loja.ts'
import { comandoDe } from './projeto/objetivo.ts'

type Problema = { motivo: string; copia: string } | null

export function App({ problema }: { problema: Problema }) {
  return (
    <ReactFlowProvider>
      <ProvedorDeTeste>
        <Tela problema={problema} />
      </ProvedorDeTeste>
      <Toaster position="top-center" offset={56} />
    </ReactFlowProvider>
  )
}

const { editar, carregar, desfazer, refazer, marcarSalvo, aplicar } = useLoja.getState()

async function salvar() {
  // Um número ainda em digitação só vai para o projeto ao sair do campo.
  const foco = document.activeElement
  if (foco instanceof HTMLInputElement) {
    foco.blur()
    foco.focus()
  }
  const { projeto, documento } = useLoja.getState()
  try {
    const arquivo = await salvarArquivo(projeto, documento)
    if (arquivo === null) return
    marcarSalvo(projeto)
    toast.success(`Salvo em ${arquivo}`)
  } catch {
    toast.error('Não foi possível salvar. Tente de novo e escolha o lugar do arquivo.')
  }
}

function Tela({ problema }: { problema: Problema }) {
  const [selecao, setSelecao] = useState<Selecao>({ pecas: [], fios: [] })
  const [nova, setNova] = useState<{ id: string } | null>(null)
  const area = useRef<HTMLDivElement>(null)
  const { fitView, screenToFlowPosition, setNodes } = useReactFlow()
  const edicao = meusCaptadores.useEdicao((s) => s.edicao)
  const preamp = meusPreamps.useEdicao((s) => s.edicao)
  const pecasMedidas = useNodesInitialized()
  const documento = useLoja((s) => s.documento)
  const jaEnquadrou = useRef(false)

  useEffect(() => {
    if (!problema) return
    toast.error(`${problema.motivo} Abrimos o modelo HSH.`, {
      id: 'inicio',
      duration: Infinity,
      closeButton: true,
      action: { label: 'Baixar cópia', onClick: () => baixar(problema.copia, 'tonelab-com-defeito.json') },
    })
  }, [problema])

  useEffect(() => acompanhar(useLoja.getState().projeto), [documento])

  const verTudo = useCallback(
    // Espera a bancada receber e medir as peças novas.
    () => setTimeout(() => void fitView({ padding: '7%', maxZoom: 1.1 }), 60),
    [fitView],
  )

  useEffect(() => {
    if (!pecasMedidas || jaEnquadrou.current) return
    jaEnquadrou.current = true
    verTudo()
  }, [pecasMedidas, verTudo])

  const trocar = useCallback(
    (p: Projeto, alterado = false) => {
      const documento = carregar(p, alterado)
      verTudo()
      toast(`Aberto: ${p.nome}`, {
        action: {
          label: 'Desfazer',
          onClick: () => {
            // Volta ao projeto de antes, mesmo que este já tenha sido editado.
            while (useLoja.getState().documento === documento && useLoja.getState().passado.length > 0) desfazer()
            verTudo()
          },
        },
      })
    },
    [verTudo],
  )

  const abrir = useCallback(async () => {
    try {
      const p = await abrirArquivo(carregar)
      if (!p) return
      verTudo()
      toast.success(`Aberto: ${p.nome}`)
    } catch (e) {
      toast.error(e instanceof ErroDeArquivo ? e.message : 'Não foi possível abrir o arquivo.')
    }
  }, [verTudo])

  const adicionar = (chave: string, centro?: { x: number; y: number }) => {
    const achado = acharItem(chave)
    if (!achado) return
    const item = { ...achado, criar: (id: string, nome: string) => comoNoPainel(achado.criar(id, nome)) }
    const { projeto } = useLoja.getState()
    const { w, h } = medidas(item.criar('x', ''))
    const posicao = centro ? { x: centro.x - w / 2, y: centro.y - h / 2 } : lugarLivre(projeto, item.criar('x', ''))
    const r = adicionarPeca(projeto, item, posicao)
    if (!r) {
      toast.error('O projeto já tem um jack.')
      return
    }
    editar(() => r.projeto)
    setNova({ id: r.id })
    if (centro) return
    // Só mexe na vista se a peça caiu fora dela.
    const tela = area.current!.getBoundingClientRect()
    const a = screenToFlowPosition({ x: tela.left, y: tela.top })
    const b = screenToFlowPosition({ x: tela.right, y: tela.bottom })
    if (posicao.x < a.x || posicao.y < a.y || posicao.x + w > b.x || posicao.y + h > b.y) verTudo()
  }

  const mostrar = (alvos: string[]) => {
    const ids = [...new Set(alvos.map(pecaDoTerminal))]
    void fitView({ nodes: ids.map((id) => ({ id })), padding: '30%', maxZoom: 1.2, duration: 200 })
  }

  const selecionarTudo = useCallback(() => setNodes((nos) => nos.map((n) => ({ ...n, selected: true }))), [setNodes])

  useEffect(() => {
    const aoTeclar = (e: KeyboardEvent) => {
      const ctrl = e.ctrlKey || e.metaKey
      const tecla = e.key.toLowerCase()
      if (ctrl && tecla === 's') {
        e.preventDefault()
        if (!e.repeat) void salvar()
        return
      }
      if (ctrl && tecla === 'o') {
        e.preventDefault()
        if (!e.repeat) void abrir()
        return
      }
      const alvo = e.target as HTMLElement
      if (alvo.closest('input:not([type=radio], [type=checkbox]), select, textarea, [role=dialog], [role=menu]')) return
      if (ctrl && tecla === 'z') {
        e.preventDefault()
        if (e.shiftKey) refazer()
        else desfazer()
      } else if (ctrl && tecla === 'a') {
        e.preventDefault()
        selecionarTudo()
      } else if (ctrl && tecla === 'y') {
        e.preventDefault()
        refazer()
      } else if (!ctrl && !e.altKey && !e.repeat && tecla === 'o') {
        useOhmimetro.getState().alternar()
      } else if (!ctrl && !e.altKey && /^[1-9]$/.test(e.key)) {
        const linha = comandoDe(useLoja.getState().projeto).linhas[Number(e.key) - 1]
        if (linha) aplicar(linha)
      }
    }
    addEventListener('keydown', aoTeclar)
    return () => removeEventListener('keydown', aoTeclar)
  }, [abrir, selecionarTudo])

  return (
    <div className="grid h-dvh min-w-[1000px] grid-cols-[240px_minmax(0,1fr)_300px] grid-rows-[auto_minmax(0,1fr)_auto]">
      <Topo
        temSelecao={selecao.pecas.length + selecao.fios.length > 0}
        aoTrocar={trocar}
        aoAbrir={() => void abrir()}
        aoSalvar={() => void salvar()}
        aoAdicionar={(chave) => adicionar(chave)}
        aoExcluir={() => excluir(selecao.pecas, selecao.fios)}
        aoSelecionarTudo={selecionarTudo}
        aoVerTudo={verTudo}
      />
      <PainelPecas aoAdicionar={(chave) => adicionar(chave)} />
      <main ref={area} className="relative isolate min-h-0 bg-escudo">
        <Bancada aoSelecionar={setSelecao} aoSoltarPeca={adicionar} nova={nova} />
      </main>
      <PainelSaida selecao={selecao} aoMostrar={mostrar} />
      <div className="col-span-3">
        <BarraChave />
      </div>
      <DialogoCaptador
        inicial={edicao?.inicial ?? null}
        titulo={edicao?.titulo ?? ''}
        aoFechar={meusCaptadores.fechar}
        aoGuardar={meusCaptadores.guardar}
      />
      <DialogoPreamp
        inicial={preamp?.inicial ?? null}
        titulo={preamp?.titulo ?? ''}
        aoFechar={meusPreamps.fechar}
        aoGuardar={meusPreamps.guardar}
      />
    </div>
  )
}
