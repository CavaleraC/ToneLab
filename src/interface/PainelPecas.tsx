import { Menu } from '@base-ui/react/menu'
import { useState } from 'react'
import { toast } from 'sonner'
import { catalogo, copiarDoCatalogo, GRUPOS, itemProprio, type ItemCatalogo } from '../catalogo/pecas.ts'
import { baixar, escolherTexto } from '../projeto/arquivo.ts'
import { gravarCadastro, lerCadastro, novoId, useCadastro, type CaptadorProprio } from '../projeto/cadastro.ts'
import { ErroDeArquivo } from '../projeto/esquema.ts'
import { useLoja } from '../projeto/loja.ts'
import { TIPO_ARRASTE } from './Bancada.tsx'
import { DialogoCaptador } from './DialogoCaptador.tsx'

const emBranco = (): CaptadorProprio => ({
  id: novoId(),
  nome: '',
  formato: 'humbucker',
  resistencias: [],
  fonte: 'multimetro',
})

interface Acao {
  rotulo: string
  fazer: () => void
}

export function PainelPecas({ aoAdicionar }: { aoAdicionar: (chave: string) => void }) {
  const temJack = useLoja((s) => s.projeto.pecas.some((p) => p.tipo === 'jack'))
  const proprios = useCadastro((s) => s.captadores)
  const { guardar, excluir, importar } = useCadastro.getState()
  const [edicao, setEdicao] = useState<{ titulo: string; inicial: CaptadorProprio } | null>(null)

  const avisarSeFalhou = () => {
    if (useCadastro.getState().falhou) {
      toast.error('O navegador não guardou o cadastro. Use Exportar para não perder a lista.')
    }
  }
  const aoExcluir = (c: CaptadorProprio) => {
    excluir(c.id)
    avisarSeFalhou()
    toast(`Excluído: ${c.nome}. Os projetos já montados não mudam.`, {
      action: { label: 'Desfazer', onClick: () => guardar(c) },
    })
  }
  const aoImportar = async () => {
    try {
      const texto = await escolherTexto('.json')
      if (texto === null) return
      const n = importar(lerCadastro(texto))
      avisarSeFalhou()
      toast.success(n === 0 ? 'Todos os captadores do arquivo já estavam na lista.' : `Captadores importados: ${n}`)
    } catch (e) {
      toast.error(e instanceof ErroDeArquivo ? e.message : 'Não foi possível ler o arquivo.')
    }
  }

  const item = (i: ItemCatalogo, acoes: Acao[]) => (
    <Item key={i.chave} item={i} indisponivel={i.chave === 'jack' && temJack} aoAdicionar={aoAdicionar} acoes={acoes} />
  )

  return (
    <aside aria-label="Peças" className="overflow-y-auto border-r border-baquelite/20 bg-camada px-3 py-3">
      <p className="pb-2 text-[13px] opacity-80">Clique ou arraste para a bancada.</p>

      <section className="pb-3">
        <h2 className="pb-1 text-sm font-semibold">Meus captadores</h2>
        <ul>
          {proprios.map((c) =>
            item(itemProprio(c), [
              { rotulo: 'Editar', fazer: () => setEdicao({ titulo: 'Editar captador', inicial: c }) },
              {
                rotulo: 'Duplicar',
                fazer: () =>
                  setEdicao({ titulo: 'Duplicar captador', inicial: { ...c, id: novoId(), nome: `${c.nome} (cópia)` } }),
              },
              { rotulo: 'Excluir', fazer: () => aoExcluir(c) },
            ]),
          )}
        </ul>
        <button
          type="button"
          className="botao mt-1 w-full"
          onClick={() => setEdicao({ titulo: 'Cadastrar captador', inicial: emBranco() })}
        >
          Cadastrar captador
        </button>
        <div className="mt-1.5 flex gap-1.5">
          <button type="button" className="botao flex-1 px-1! text-[13px]!" onClick={() => void aoImportar()}>
            Importar
          </button>
          <button
            type="button"
            className="botao flex-1 px-1! text-[13px]!"
            disabled={proprios.length === 0}
            onClick={() => baixar(gravarCadastro(proprios), 'meus-captadores.json')}
          >
            Exportar
          </button>
        </div>
      </section>

      {GRUPOS.map((g) => (
        <section key={g} className="pb-3">
          <h2 className="pb-1 text-sm font-semibold">{g}</h2>
          <ul>
            {catalogo
              .filter((i) => i.grupo === g)
              .map((i) => {
                const copia = copiarDoCatalogo(i.chave)
                return item(
                  i,
                  copia
                    ? [
                        {
                          rotulo: 'Duplicar e ajustar',
                          fazer: () => setEdicao({ titulo: 'Duplicar captador', inicial: { ...copia, id: novoId() } }),
                        },
                      ]
                    : [],
                )
              })}
          </ul>
        </section>
      ))}

      <DialogoCaptador
        inicial={edicao?.inicial ?? null}
        titulo={edicao?.titulo ?? ''}
        aoFechar={() => setEdicao(null)}
        aoGuardar={(c) => {
          guardar(c)
          avisarSeFalhou()
          setEdicao(null)
          toast.success(`Guardado: ${c.nome}`)
        }}
      />
    </aside>
  )
}

interface PropsDoItem {
  item: ItemCatalogo
  indisponivel: boolean
  aoAdicionar: (chave: string) => void
  acoes: Acao[]
}

function Item({ item: i, indisponivel, aoAdicionar, acoes }: PropsDoItem) {
  return (
    <li className="flex items-start rounded-md hover:bg-escudo has-disabled:hover:bg-transparent">
      <button
        type="button"
        disabled={indisponivel}
        draggable={!indisponivel}
        onDragStart={(e) => {
          e.dataTransfer.setData(TIPO_ARRASTE, i.chave)
          e.dataTransfer.effectAllowed = 'copy'
        }}
        onClick={() => aoAdicionar(i.chave)}
        className="min-w-0 flex-1 rounded-md px-2 py-1 text-left wrap-anywhere disabled:opacity-45"
      >
        <span className="block text-sm leading-tight">{i.rotulo}</span>
        <span className="block text-xs opacity-75">{i.detalhe}</span>
      </button>
      {acoes.length > 0 && (
        <Menu.Root>
          <Menu.Trigger aria-label={`Opções de ${i.rotulo}`} className="rounded-md px-2 py-1 leading-none hover:bg-camada">
            ⋯
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner sideOffset={4} align="start">
              <Menu.Popup className="surge rounded-lg border border-baquelite/20 bg-camada p-1 shadow-lg outline-none">
                {acoes.map((a) => (
                  <Menu.Item
                    key={a.rotulo}
                    className="cursor-pointer rounded px-3 py-1.5 text-sm outline-none data-highlighted:bg-escudo"
                    onClick={a.fazer}
                  >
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
