import { Menu } from '@base-ui/react/menu'
import { Popover } from '@base-ui/react/popover'
import { useState, type DragEvent } from 'react'
import {
  ehCaptador,
  ehJack,
  familiasDe,
  GRUPOS,
  itemPreampProprio,
  itemProprio,
  itensDa,
  type Familia,
  type ItemCatalogo,
} from '../catalogo/pecas.ts'
import { useCadastro } from '../projeto/cadastro.ts'
import { INSTRUMENTOS, type Instrumento } from '../projeto/formatos.ts'
import { useLoja } from '../projeto/loja.ts'
import { usePreamps } from '../projeto/preamps.ts'
import { TIPO_ARRASTE } from './Bancada.tsx'
import { cadastrarCaptador, cadastrarPreamp, meusCaptadores, meusPreamps } from './cadastrar.ts'
import { Miniatura } from './Desenho.tsx'
import { itemDeMenu, popupDeMenu } from './estilos.ts'
import { Opcoes } from './Opcoes.tsx'
import { cordasDoPainel, escolherCordas, escolherInstrumento, usePainel } from './painel.ts'

interface Props {
  aoAdicionar: (chave: string) => void
}

interface Acao {
  rotulo: string
  fazer: () => void
  /** A escolha continua aberta depois. */
  fica?: boolean
}

const arrastar = (chave: string) => (e: DragEvent) => {
  e.dataTransfer.setData(TIPO_ARRASTE, chave)
  e.dataTransfer.effectAllowed = 'copy'
}

const quadro =
  'flex w-full flex-col items-center justify-end gap-1.5 rounded-md border border-transparent px-0.5 pt-1.5 pb-1 hover:bg-escudo data-popup-open:border-baquelite/40 data-popup-open:bg-escudo disabled:opacity-45 disabled:hover:bg-transparent'

/** Um desenho por família. Quem tem mais de um modelo abre a escolha ao lado. */
export function PainelPecas({ aoAdicionar }: Props) {
  const instrumento = usePainel((s) => s.instrumento)
  return (
    <aside aria-label="Peças" className="overflow-y-auto border-r border-baquelite/20 bg-camada px-2 py-2.5">
      <EscolhaDoInstrumento />
      {GRUPOS.map((g) => (
        <section key={g} className="pb-2">
          <h2 className="px-1 pb-1 text-sm font-semibold">{g}</h2>
          <ul className="grid grid-cols-2 gap-1">
            {familiasDe(g, instrumento).map((f) => (
              <li key={f.id}>
                {ehCaptador(f) || itensDa(f).length > 1 ? (
                  <Escolha familia={f} aoAdicionar={aoAdicionar} />
                ) : (
                  <Direto familia={f} aoAdicionar={aoAdicionar} />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <p className="px-1 text-[13px] opacity-80">Clique para pôr na bancada ou arraste até o lugar.</p>
    </aside>
  )
}

/** O instrumento filtra os captadores. Nada aqui mexe nas peças da bancada. */
function EscolhaDoInstrumento() {
  const instrumento = usePainel((s) => s.instrumento)
  const cordas = usePainel(cordasDoPainel)
  return (
    <div className="space-y-2 px-1 pb-3 text-sm">
      <Opcoes
        titulo="Instrumento"
        opcoes={(Object.keys(INSTRUMENTOS) as Instrumento[]).map((i) => [i, INSTRUMENTOS[i].nome])}
        valor={instrumento}
        aoMudar={escolherInstrumento}
      />
      <Opcoes
        titulo="Cordas da próxima peça"
        opcoes={INSTRUMENTOS[instrumento].cordas.map((n) => [n, String(n)])}
        valor={cordas}
        aoMudar={escolherCordas}
      />
    </div>
  )
}

function Direto({ familia, aoAdicionar }: Props & { familia: Familia }) {
  const item = itensDa(familia)[0]!
  const temJack = useLoja((s) => s.projeto.pecas.some((p) => p.tipo === 'jack'))
  const indisponivel = ehJack(familia) && temJack
  return (
    <button
      type="button"
      className={quadro}
      disabled={indisponivel}
      title={indisponivel ? 'O projeto já tem um jack.' : item.detalhe}
      draggable={!indisponivel}
      onDragStart={arrastar(item.chave)}
      onClick={() => aoAdicionar(item.chave)}
    >
      <Miniatura peca={item.criar('x', '')} altura={48} />
      <span className="text-[13px] leading-tight">{familia.nome}</span>
    </button>
  )
}

function Escolha({ familia: f, aoAdicionar }: Props & { familia: Familia }) {
  const [aberta, setAberta] = useState(false)
  const [arrastando, setArrastando] = useState(false)
  const captadores = useCadastro((s) => s.itens)
  const preamps = usePreamps((s) => s.itens)
  const itens = itensDa(f)
  const acoesDe = <T,>(c: T, a: { editar: (c: T) => void; duplicar: (c: T) => void; excluir: (c: T) => void }): Acao[] => [
    { rotulo: 'Editar', fazer: () => a.editar(c) },
    { rotulo: 'Duplicar', fazer: () => a.duplicar(c) },
    { rotulo: 'Excluir', fazer: () => a.excluir(c), fica: true },
  ]
  /** Famílias que a pessoa pode aumentar. */
  const cadastro = ehCaptador(f)
    ? {
        titulo: 'Meus captadores',
        copiar: meusCaptadores.duplicarDoCatalogo,
        cadastrar: () => cadastrarCaptador(f.id),
        meus: captadores.filter((c) => c.formato === f.id).map((c) => ({ item: itemProprio(c), acoes: acoesDe(c, meusCaptadores) })),
      }
    : f.id === 'preamp'
      ? {
          titulo: 'Meus preamps',
          copiar: meusPreamps.duplicarDoCatalogo,
          cadastrar: cadastrarPreamp,
          meus: preamps.map((p) => ({ item: itemPreampProprio(p), acoes: acoesDe(p, meusPreamps) })),
        }
      : null

  const opcao = (i: ItemCatalogo, acoes: Acao[]) => (
    <Opcao
      key={i.chave}
      item={i}
      // Nas outras famílias, todos os itens têm o mesmo desenho.
      comDesenho={f.id === 'seletora'}
      acoes={acoes.map((a) => ({
        ...a,
        fazer: () => {
          if (!a.fica) setAberta(false)
          a.fazer()
        },
      }))}
      aoEscolher={() => {
        setAberta(false)
        aoAdicionar(i.chave)
      }}
      // Some durante o arraste, para não cobrir a bancada. Desmontar agora cancelaria o arraste.
      aoArrastar={() => setTimeout(() => setArrastando(true))}
      aoLargar={() => setAberta(false)}
    />
  )

  return (
    <Popover.Root
      open={aberta}
      onOpenChange={(a) => {
        setAberta(a)
        // Só ao abrir: se voltasse ao largar, a escolha piscaria antes de fechar.
        if (a) setArrastando(false)
      }}
    >
      <Popover.Trigger className={quadro}>
        <Miniatura peca={itens[0]!.criar('x', '')} altura={48} />
        <span className="flex items-center gap-1 text-[13px] leading-tight">
          {f.nome}
          <svg width="5" height="8" viewBox="0 0 5 8" aria-hidden className="shrink-0">
            <path d="M0 0L5 4L0 8Z" fill="currentColor" />
          </svg>
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="right" align="start" sideOffset={10} collisionPadding={8}>
          <Popover.Popup
            className={`${popupDeMenu} max-h-(--available-height) w-72 overflow-y-auto p-2! ${
              arrastando ? 'pointer-events-none opacity-0!' : ''
            }`}
          >
            <Popover.Title className="px-2 pt-1 pb-1.5 text-sm font-semibold">{f.nome}</Popover.Title>
            <ul>
              {itens.map((i) =>
                opcao(i, cadastro ? [{ rotulo: 'Duplicar e ajustar', fazer: () => cadastro.copiar(i.chave) }] : []),
              )}
            </ul>
            {cadastro && (
              <div className="mt-1.5 border-t border-baquelite/20 pt-2">
                <h3 className="px-2 pb-1 text-sm font-semibold">{cadastro.titulo}</h3>
                <ul>{cadastro.meus.map((m) => opcao(m.item, m.acoes))}</ul>
                <button
                  type="button"
                  className="botao mt-1 w-full"
                  onClick={() => {
                    setAberta(false)
                    cadastro.cadastrar()
                  }}
                >
                  Cadastrar {f.nome}
                </button>
              </div>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  )
}

interface PropsDaOpcao {
  item: ItemCatalogo
  comDesenho: boolean
  acoes: Acao[]
  aoEscolher: () => void
  aoArrastar: () => void
  aoLargar: () => void
}

function Opcao({ item: i, comDesenho, acoes, aoEscolher, aoArrastar, aoLargar }: PropsDaOpcao) {
  return (
    <li className="flex items-center rounded-md hover:bg-escudo">
      <button
        type="button"
        draggable
        onDragStart={(e) => {
          arrastar(i.chave)(e)
          aoArrastar()
        }}
        onDragEnd={aoLargar}
        onClick={aoEscolher}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-md px-2 py-1.5 text-left wrap-anywhere"
      >
        {comDesenho && (
          <span className="w-20 shrink-0">
            <Miniatura peca={i.criar('x', '')} altura={44} />
          </span>
        )}
        <span>
          <span className="block text-sm leading-tight">{i.rotulo}</span>
          <span className="block text-[13px] opacity-75">{i.detalhe}</span>
        </span>
      </button>
      {acoes.length > 0 && (
        <Menu.Root>
          <Menu.Trigger
            aria-label={`Opções de ${i.rotulo}`}
            className="rounded-md px-2 py-2 leading-none hover:bg-camada"
          >
            ⋯
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={4} align="start">
              <Menu.Popup className={popupDeMenu}>
                {acoes.map((a) => (
                  <Menu.Item key={a.rotulo} className={itemDeMenu} onClick={a.fazer}>
                    {a.rotulo}
                  </Menu.Item>
                ))}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      )}
    </li>
  )
}
