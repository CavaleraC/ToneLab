import { Menu } from '@base-ui/react/menu'
import { Menubar } from '@base-ui/react/menubar'
import { useReactFlow } from '@xyflow/react'
import { useState, type ReactNode } from 'react'
import { useOhmimetro } from './ohmimetro.ts'
import { ehCaptador, ehJack, familiasDe, GRUPOS, itemPreampProprio, itemProprio, itensDa, type ItemCatalogo } from '../catalogo/pecas.ts'
import { MODELOS } from '../modelos/projetos.ts'
import { useCadastro } from '../projeto/cadastro.ts'
import { projetoVazio, type Projeto } from '../projeto/esquema.ts'
import { INSTRUMENTOS, type Instrumento } from '../projeto/formatos.ts'
import { lerAnterior, useLoja } from '../projeto/loja.ts'
import { cadastrarCaptador, cadastrarPreamp, meusCaptadores, meusPreamps } from './cadastrar.ts'
import { DialogoAtalhos } from './DialogoAtalhos.tsx'
import { itemDeMenu, popupDeMenu } from './estilos.ts'
import { usePainel } from './painel.ts'
import { useVista } from './vista.ts'
import { usePreamps } from '../projeto/preamps.ts'

interface Props {
  temSelecao: boolean
  aoTrocar: (p: Projeto, alterado?: boolean) => void
  aoAbrir: () => void
  aoSalvar: () => void
  aoAdicionar: (chave: string) => void
  aoExcluir: () => void
  aoSelecionarTudo: () => void
  aoVerTudo: () => void
}

export function Topo(props: Props) {
  const { temSelecao, aoTrocar, aoAbrir, aoSalvar, aoAdicionar, aoExcluir, aoSelecionarTudo, aoVerTudo } = props
  const nome = useLoja((s) => s.projeto.nome)
  const vazio = useLoja((s) => s.projeto.pecas.length === 0)
  const instrumento = usePainel((s) => s.instrumento)
  const temJack = useLoja((s) => s.projeto.pecas.some((p) => p.tipo === 'jack'))
  const alterado = useLoja((s) => s.alterado)
  const podeDesfazer = useLoja((s) => s.passado.length > 0)
  const podeRefazer = useLoja((s) => s.futuro.length > 0)
  const proprios = useCadastro((s) => s.itens)
  const preamps = usePreamps((s) => s.itens)
  const { porTras, virar } = useVista()
  const { ligado: medindo, alternar: alternarOhmimetro } = useOhmimetro()
  const { zoomIn, zoomOut } = useReactFlow()
  const [atalhos, setAtalhos] = useState(false)
  const { editar, desfazer, refazer } = useLoja.getState()

  return (
    <header className="col-span-3 flex items-center gap-3 border-b border-baquelite/20 bg-camada px-4 py-1.5">
      <h1 className="rotulo shrink-0 text-lg">Tone Lab</h1>
      <Menubar modal={false} className="flex shrink-0" aria-label="Menu principal">
        <Aba nome="Arquivo">
          <Item onClick={() => aoTrocar(projetoVazio())}>Novo em branco</Item>
          <Sub nome="Novo a partir de um modelo">
            {(Object.keys(INSTRUMENTOS) as Instrumento[]).map((i) => (
              <Sub key={i} nome={INSTRUMENTOS[i].nome}>
                {MODELOS.filter((m) => m.instrumento === i).map((m) => (
                  <Item key={m.nome} onClick={() => aoTrocar(m.criar())}>
                    <span>
                      <span className="block">{m.nome}</span>
                      <span className="block text-[13px] opacity-75">{m.detalhe}</span>
                    </span>
                  </Item>
                ))}
              </Sub>
            ))}
          </Sub>
          <Risco />
          <Item nota="Ctrl+O" onClick={aoAbrir}>
            Abrir…
          </Item>
          <Item nota="Ctrl+S" onClick={aoSalvar}>
            Salvar
          </Item>
          <ItemAnterior aoTrocar={aoTrocar} />
        </Aba>

        <Aba nome="Editar">
          <Item nota="Ctrl+Z" disabled={!podeDesfazer} onClick={desfazer}>
            Desfazer
          </Item>
          <Item nota="Ctrl+Y" disabled={!podeRefazer} onClick={refazer}>
            Refazer
          </Item>
          <Risco />
          <Item nota="Ctrl+A" disabled={vazio} onClick={aoSelecionarTudo}>
            Selecionar tudo
          </Item>
          <Item nota="Delete" disabled={!temSelecao} onClick={aoExcluir}>
            Excluir seleção
          </Item>
        </Aba>

        <Aba nome="Inserir">
          {GRUPOS.map((g, i) => (
            <Menu.Group key={g}>
              {i > 0 && <Risco />}
              <Menu.GroupLabel className="px-3 pt-1 pb-0.5 text-[13px] opacity-75">{g}</Menu.GroupLabel>
              {familiasDe(g, instrumento).map((f) => {
                const meus: ItemCatalogo[] =
                  f.id === 'preamp' ? preamps.map(itemPreampProprio) : proprios.filter((c) => c.formato === f.id).map(itemProprio)
                const itens = [...itensDa(f), ...meus]
                return itens.length === 1 && !ehCaptador(f) ? (
                  <Item key={f.id} disabled={ehJack(f) && temJack} onClick={() => aoAdicionar(itens[0]!.chave)}>
                    {f.nome}
                  </Item>
                ) : (
                  <Sub key={f.id} nome={f.nome}>
                    {itens.map((x) => (
                      <Item key={x.chave} nota={x.detalhe} onClick={() => aoAdicionar(x.chave)}>
                        {x.rotulo}
                      </Item>
                    ))}
                  </Sub>
                )
              })}
            </Menu.Group>
          ))}
        </Aba>

        <Aba nome="Captadores">
          <Item onClick={() => cadastrarCaptador()}>Cadastrar captador…</Item>
          <Sub nome="Editar um dos meus" disabled={proprios.length === 0}>
            {proprios.map((c) => (
              <Item key={c.id} nota={itemProprio(c).detalhe} onClick={() => meusCaptadores.editar(c)}>
                {c.nome}
              </Item>
            ))}
          </Sub>
          <Risco />
          <Item onClick={() => void meusCaptadores.importar()}>Importar lista…</Item>
          <Item disabled={proprios.length === 0} onClick={meusCaptadores.exportar}>
            Exportar lista
          </Item>
        </Aba>

        <Aba nome="Preamps">
          <Item onClick={cadastrarPreamp}>Cadastrar preamp…</Item>
          <Sub nome="Editar um dos meus" disabled={preamps.length === 0}>
            {preamps.map((p) => (
              <Item key={p.id} nota={itemPreampProprio(p).detalhe} onClick={() => meusPreamps.editar(p)}>
                {p.nome}
              </Item>
            ))}
          </Sub>
          <Risco />
          <Item onClick={() => void meusPreamps.importar()}>Importar lista…</Item>
          <Item disabled={preamps.length === 0} onClick={meusPreamps.exportar}>
            Exportar lista
          </Item>
        </Aba>

        <Aba nome="Ver">
          <Menu.CheckboxItem className={itemDeMenu} checked={porTras} onCheckedChange={virar} closeOnClick>
            Ver por trás
            <Menu.CheckboxItemIndicator>✓</Menu.CheckboxItemIndicator>
          </Menu.CheckboxItem>
          <Menu.CheckboxItem className={itemDeMenu} checked={medindo} onCheckedChange={alternarOhmimetro} closeOnClick>
            Ohmímetro
            <span className="text-[13px] opacity-75">{medindo ? '✓' : 'O'}</span>
          </Menu.CheckboxItem>
          <Risco />
          <Item onClick={() => void zoomIn()}>Aproximar</Item>
          <Item onClick={() => void zoomOut()}>Afastar</Item>
          <Item onClick={aoVerTudo}>Ver tudo</Item>
        </Aba>

        <Aba nome="Ajuda">
          <Item onClick={() => setAtalhos(true)}>Como usar e atalhos</Item>
        </Aba>
      </Menubar>

      <input
        aria-label="Nome do projeto"
        className="campo ml-2 max-w-56 min-w-28 font-semibold"
        value={nome}
        onChange={(e) => editar((p) => ({ ...p, nome: e.target.value }), 'nome')}
      />
      <span className="truncate text-[13px] opacity-75">{alterado ? 'Ainda não salvo em arquivo' : ''}</span>

      <div className="ml-auto flex shrink-0 gap-2">
        <button
          type="button"
          className="botao aria-pressed:bg-baquelite! aria-pressed:text-camada"
          aria-pressed={medindo}
          onClick={alternarOhmimetro}
          title="Mede entre dois pinos quaisquer (tecla O)"
        >
          Ohmímetro
        </button>
        <button
          type="button"
          className="botao aria-pressed:bg-baquelite! aria-pressed:text-camada"
          aria-pressed={porTras}
          onClick={virar}
          title="Espelha as peças, como quem solda as vê. A ligação não muda."
        >
          Ver por trás
        </button>
        <Icone
          nome="Desfazer"
          tecla="Ctrl+Z"
          disabled={!podeDesfazer}
          onClick={desfazer}
          d="M7 4L3 8L7 12M3 8H12A4.5 4.5 0 0 1 12 17H8"
        />
        <Icone
          nome="Refazer"
          tecla="Ctrl+Y"
          disabled={!podeRefazer}
          onClick={refazer}
          d="M13 4L17 8L13 12M17 8H8A4.5 4.5 0 0 0 8 17H12"
        />
        <button type="button" className="botao" onClick={aoSalvar} title="Ctrl+S">
          Salvar
        </button>
      </div>
      <DialogoAtalhos aberto={atalhos} aoFechar={() => setAtalhos(false)} />
    </header>
  )
}

const popupQueRola = `${popupDeMenu} max-h-(--available-height) min-w-52 overflow-y-auto`

function Aba({ nome, children }: { nome: string; children: ReactNode }) {
  return (
    <Menu.Root>
      <Menu.Trigger className="rounded-md px-2.5 py-1.5 text-sm hover:bg-escudo data-popup-open:bg-baquelite data-popup-open:text-camada">
        {nome}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={4} align="start" collisionPadding={8}>
          <Menu.Popup className={popupQueRola}>{children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

function Sub({ nome, disabled = false, children }: { nome: string; disabled?: boolean; children: ReactNode }) {
  return (
    <Menu.SubmenuRoot disabled={disabled}>
      <Menu.SubmenuTrigger className={itemDeMenu}>
        {nome}
        <svg width="5" height="8" viewBox="0 0 5 8" aria-hidden>
          <path d="M0 0L5 4L0 8Z" fill="currentColor" />
        </svg>
      </Menu.SubmenuTrigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={2} alignOffset={-4} collisionPadding={8}>
          <Menu.Popup className={popupQueRola}>{children}</Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.SubmenuRoot>
  )
}

interface PropsDoItem {
  children: ReactNode
  onClick: () => void
  disabled?: boolean
  /** Atalho ou valor, à direita. */
  nota?: string
}

function Item({ children, onClick, disabled = false, nota }: PropsDoItem) {
  return (
    <Menu.Item className={itemDeMenu} disabled={disabled} onClick={onClick}>
      {children}
      {nota && <span className="text-[13px] whitespace-nowrap opacity-75">{nota}</span>}
    </Menu.Item>
  )
}

const Risco = () => <Menu.Separator className="mx-2 my-1 h-px bg-baquelite/15" />

interface PropsDoIcone {
  nome: string
  tecla: string
  disabled: boolean
  onClick: () => void
  d: string
}

function Icone({ nome, tecla, disabled, onClick, d }: PropsDoIcone) {
  return (
    <button
      type="button"
      className="botao px-2!"
      aria-label={nome}
      title={`${nome} (${tecla})`}
      disabled={disabled}
      onClick={onClick}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={d} />
      </svg>
    </button>
  )
}

/** Montado a cada abertura do menu, por isso sempre lê o que está guardado agora. */
function ItemAnterior({ aoTrocar }: Pick<Props, 'aoTrocar'>) {
  const [anterior] = useState(lerAnterior)
  if (!anterior) return null
  return (
    <>
      <Risco />
      <Item onClick={() => aoTrocar(anterior, true)}>Recuperar não salvo: {anterior.nome}</Item>
    </>
  )
}
