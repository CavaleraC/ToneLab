import { Menu } from '@base-ui/react/menu'
import { useState } from 'react'
import { MODELOS } from '../modelos/projetos.ts'
import { projetoVazio, type Projeto } from '../projeto/esquema.ts'
import { lerAnterior, useLoja } from '../projeto/loja.ts'
import { useVista } from './vista.ts'

interface Props {
  aoTrocar: (p: Projeto, alterado?: boolean) => void
  aoAbrir: () => void
  aoSalvar: () => void
}

const itemDeMenu = 'cursor-pointer rounded px-3 py-1.5 text-sm outline-none data-highlighted:bg-escudo'

export function Topo({ aoTrocar, aoAbrir, aoSalvar }: Props) {
  const nome = useLoja((s) => s.projeto.nome)
  const alterado = useLoja((s) => s.alterado)
  const podeDesfazer = useLoja((s) => s.passado.length > 0)
  const podeRefazer = useLoja((s) => s.futuro.length > 0)
  const { porTras, virar } = useVista()
  const { editar, desfazer, refazer } = useLoja.getState()

  return (
    <header className="col-span-3 flex items-center gap-2 border-b border-baquelite/20 bg-camada px-4 py-2">
      <h1 className="rotulo pr-2 text-lg">Tone Lab</h1>
      <input
        aria-label="Nome do projeto"
        className="campo max-w-64 font-semibold"
        value={nome}
        onChange={(e) => editar((p) => ({ ...p, nome: e.target.value }), 'nome')}
      />
      <button
        type="button"
        className="botao shrink-0 aria-pressed:bg-baquelite! aria-pressed:text-camada"
        aria-pressed={porTras}
        onClick={virar}
        title="Espelha as peças, como quem solda as vê. A ligação não muda."
      >
        Ver por trás
      </button>
      <span className="text-[13px] opacity-75">{alterado ? 'Ainda não salvo em arquivo' : ''}</span>
      <div className="ml-auto flex gap-2">
        <button type="button" className="botao" disabled={!podeDesfazer} onClick={desfazer} title="Ctrl+Z">
          Desfazer
        </button>
        <button type="button" className="botao" disabled={!podeRefazer} onClick={refazer} title="Ctrl+Y">
          Refazer
        </button>
        <Menu.Root>
          <Menu.Trigger className="botao ml-3">Novo</Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={6} align="start">
              <Menu.Popup className="surge rounded-lg border border-baquelite/20 bg-camada p-1 shadow-lg outline-none">
                <Menu.Item className={itemDeMenu} onClick={() => aoTrocar(projetoVazio())}>
                  Em branco
                </Menu.Item>
                <Menu.Group>
                  <Menu.GroupLabel className="px-3 pt-2 pb-1 text-xs opacity-75">Modelos</Menu.GroupLabel>
                  {MODELOS.map((m) => (
                    <Menu.Item key={m.nome} className={itemDeMenu} onClick={() => aoTrocar(m.criar())}>
                      <span className="block">{m.nome}</span>
                      <span className="block text-xs opacity-75">{m.detalhe}</span>
                    </Menu.Item>
                  ))}
                </Menu.Group>
                <ItemAnterior aoTrocar={aoTrocar} />
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
        <button type="button" className="botao" onClick={aoAbrir} title="Ctrl+O">
          Abrir
        </button>
        <button type="button" className="botao" onClick={aoSalvar} title="Ctrl+S">
          Salvar
        </button>
      </div>
    </header>
  )
}

/** Montado a cada abertura do menu, por isso sempre lê o que está guardado agora. */
function ItemAnterior({ aoTrocar }: Pick<Props, 'aoTrocar'>) {
  const [anterior] = useState(lerAnterior)
  if (!anterior) return null
  return (
    <Menu.Item className={itemDeMenu} onClick={() => aoTrocar(anterior, true)}>
      Recuperar não salvo: {anterior.nome}
    </Menu.Item>
  )
}
