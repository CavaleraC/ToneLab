import { useState, type FormEvent } from 'react'
import type { ControleDePreamp, Preamp, Tensao } from '../motor/tipos.ts'
import { CORES_DE_FIO, lerCorDeFio } from '../projeto/esquema.ts'
import {
  criarPreamp,
  FONTES_DO_PREAMP,
  nomesDosFios,
  PONTAS_DA_CHAVE,
  PONTAS_DO_POT,
  type FonteDoPreamp,
  type PreampProprio,
} from '../projeto/preamps.ts'
import { lerNumero } from '../projeto/textos.ts'
import { BotoesDoCadastro, Campo, JanelaDeCadastro } from './Campo.tsx'
import { Miniatura } from './Desenho.tsx'

interface Props {
  /** Valores de partida. `null` = fechado. */
  inicial: PreampProprio | null
  titulo: string
  aoGuardar: (p: PreampProprio) => void
  aoFechar: () => void
}

export function DialogoPreamp({ inicial, titulo, aoGuardar, aoFechar }: Props) {
  return (
    <JanelaDeCadastro
      aberta={inicial !== null}
      titulo={titulo}
      descricao="Só o nome é obrigatório. O teste confere a ligação com o que você informar aqui."
      aoFechar={aoFechar}
    >
      {inicial && <Formulario key={inicial.id} inicial={inicial} aoGuardar={aoGuardar} />}
    </JanelaDeCadastro>
  )
}

/** Como cada controle se liga: tipo da peça e os fios que saem do preamp. */
const LIGACOES: Record<string, { nome: string; tipo: ControleDePreamp['tipo']; fios: readonly string[] }> = {
  placa: { nome: 'Já vem na placa', tipo: 'placa', fios: [] },
  pot123: { nome: 'Pot, 3 fios', tipo: 'pot', fios: PONTAS_DO_POT['123'] },
  pot12: { nome: 'Pot, 2 fios: 1 e 2', tipo: 'pot', fios: PONTAS_DO_POT['12'] },
  pot23: { nome: 'Pot, 2 fios: 2 e 3', tipo: 'pot', fios: PONTAS_DO_POT['23'] },
  pot13: { nome: 'Pot, 2 fios: 1 e 3', tipo: 'pot', fios: PONTAS_DO_POT['13'] },
  chave2: { nome: 'Chave, 2 fios', tipo: 'chave', fios: PONTAS_DA_CHAVE['2'] },
  chave4: { nome: 'Chave, 4 fios', tipo: 'chave', fios: PONTAS_DA_CHAVE['4'] },
}
const ligacaoDe = (c: ControleDePreamp) =>
  Object.keys(LIGACOES).find((k) => LIGACOES[k]!.tipo === c.tipo && [...LIGACOES[k]!.fios].join() === [...c.fios].sort().join()) ?? 'placa'

interface Linha {
  id: string
  nome: string
  ligacao: string
  /** Em kΩ, como digitado. */
  valor: string
  curva: '' | 'linear' | 'audio10'
  opcional: boolean
}

const ACEITA: Record<NonNullable<Preamp['aceita']>, string> = { passivo: 'Passivo', ativo: 'Ativo', ambos: 'Passivo ou ativo' }

function Formulario({ inicial, aoGuardar }: { inicial: PreampProprio; aoGuardar: (p: PreampProprio) => void }) {
  const [nome, setNome] = useState(inicial.nome)
  const [marca, setMarca] = useState(inicial.marca ?? '')
  const [fonte, setFonte] = useState<FonteDoPreamp>(inicial.fonte)
  const [entradas, setEntradas] = useState(inicial.entradas)
  const [tensoes, setTensoes] = useState([...inicial.tensoes].sort((a, b) => a - b).join())
  const [aceita, setAceita] = useState<Preamp['aceita'] | ''>(inicial.aceita ?? '')
  const [cores, setCores] = useState(inicial.cores ?? {})
  const [observacao, setObservacao] = useState(inicial.observacao ?? '')
  const [tentou, setTentou] = useState(false)
  const [linhas, setLinhas] = useState<Linha[]>(() =>
    inicial.controles.map((c) => ({
      id: c.id,
      nome: c.nome,
      ligacao: ligacaoDe(c),
      valor: c.resistencia === undefined ? '' : (c.resistencia / 1000).toLocaleString('pt-BR', { useGrouping: false }),
      curva: c.curva ?? '',
      opcional: c.opcional ?? false,
    })),
  )
  const mudar = (id: string, parte: Partial<Linha>) => setLinhas((l) => l.map((x) => (x.id === id ? { ...x, ...parte } : x)))

  const ehPot = (l: Linha) => LIGACOES[l.ligacao]!.tipo === 'pot'
  const valorRuim = (l: Linha) => ehPot(l) && l.valor.trim() !== '' && lerNumero(l.valor) === null

  const montar = (): PreampProprio => {
    const controles = linhas.map((l): ControleDePreamp => {
      const { tipo, fios } = LIGACOES[l.ligacao]!
      const kohms = ehPot(l) ? lerNumero(l.valor) : null
      return {
        id: l.id,
        nome: l.nome.trim() || 'Controle',
        tipo,
        fios: [...fios],
        ...(kohms !== null && { resistencia: kohms * 1000 }),
        ...(ehPot(l) && l.curva && { curva: l.curva }),
        ...(tipo !== 'placa' && l.opcional && { opcional: true as const }),
      }
    })
    const existem = nomesDosFios({ entradas, controles })
    const usadas = Object.fromEntries(Object.entries(cores).filter(([f]) => existem.has(f)))
    // Vem do catálogo: só vale enquanto os dois fios existirem.
    const iguais = inicial.iguais?.filter((par) => par.every((f) => existem.has(f)))
    return {
      id: inicial.id,
      nome: nome.trim(),
      entradas,
      tensoes: tensoes.split(',').filter(Boolean).map(Number) as Tensao[],
      controles,
      fonte,
      ...(fonte === 'copia' && inicial.copiadoDe && { copiadoDe: inicial.copiadoDe }),
      ...(marca.trim() && { marca: marca.trim() }),
      ...(aceita && { aceita }),
      ...(iguais?.length && { iguais }),
      ...(Object.keys(usadas).length > 0 && { cores: usadas }),
      ...(observacao.trim() && { observacao: observacao.trim() }),
    }
  }
  const atual = montar()

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setTentou(true)
    const ruim = nome.trim() === '' ? 'nome' : linhas.flatMap((l) => (l.nome.trim() === '' ? [`nome-${l.id}`] : valorRuim(l) ? [`valor-${l.id}`] : []))[0]
    if (ruim) {
      e.currentTarget.querySelector<HTMLInputElement>(`[name="${ruim}"]`)?.focus()
      return
    }
    aoGuardar(atual)
  }

  const adicionar = () =>
    setLinhas((l) => {
      let n = l.length + 1
      while (l.some((x) => x.id === `controle${n}`)) n++
      return [...l, { id: `controle${n}`, nome: `Controle ${l.length + 1}`, ligacao: 'pot123', valor: '', curva: '', opcional: false }]
    })

  const pintar = (fio: string, cor: string, listra: string) =>
    setCores(({ [fio]: _, ...resto }) => (cor ? { ...resto, [fio]: listra && listra !== cor ? `${cor}/${listra}` : cor } : resto))

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      <div className="rounded-md bg-escudo py-3">
        <Miniatura peca={criarPreamp(atual, 'x', '')} altura={110} />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Nome" erro={tentou && nome.trim() === '' ? 'Dê um nome ao preamp.' : ''}>
          {(p) => <input {...p} name="nome" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />}
        </Campo>
        <Campo rotulo="Marca (opcional)">
          {(p) => <input {...p} value={marca} onChange={(e) => setMarca(e.target.value)} />}
        </Campo>
        <Campo rotulo="Entradas">
          {(p) => (
            <select {...p} value={entradas} onChange={(e) => setEntradas(e.target.value === '2' ? 2 : 1)}>
              <option value={1}>1</option>
              <option value={2}>2</option>
            </select>
          )}
        </Campo>
        <Campo rotulo="Alimentação">
          {(p) => (
            <select {...p} value={tensoes} onChange={(e) => setTensoes(e.target.value)}>
              <option value="">Não sei</option>
              <option value="9">9 V</option>
              <option value="18">18 V</option>
              <option value="9,18">9 ou 18 V</option>
            </select>
          )}
        </Campo>
        <Campo rotulo="Captador que a entrada aceita">
          {(p) => (
            <select {...p} value={aceita} onChange={(e) => setAceita(e.target.value as typeof aceita)}>
              <option value="">Não sei</option>
              {Object.entries(ACEITA).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          )}
        </Campo>
        <Campo rotulo="De onde vieram os dados" nota={fonte === 'copia' ? inicial.copiadoDe : undefined}>
          {(p) => (
            <select {...p} value={fonte} onChange={(e) => setFonte(e.target.value as FonteDoPreamp)}>
              {(Object.keys(FONTES_DO_PREAMP) as FonteDoPreamp[])
                .filter((f) => f !== 'copia' || inicial.copiadoDe)
                .map((f) => (
                  <option key={f} value={f}>
                    {FONTES_DO_PREAMP[f]}
                  </option>
                ))}
            </select>
          )}
        </Campo>
      </div>

      <fieldset>
        <legend className="pb-1 font-semibold">Controles</legend>
        <p className="pb-2 opacity-80">Diga se o botão já vem na placa ou se você solda os fios dele. Os números são os terminais do potenciômetro.</p>
        <ul className="space-y-2">
          {linhas.map((l, i) => (
            <li key={l.id} className="rounded-md border border-baquelite/20 p-2">
              <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
                <Campo rotulo="Nome" erro={tentou && l.nome.trim() === '' ? 'Dê um nome ao controle.' : ''}>
                  {(p) => <input {...p} name={`nome-${l.id}`} value={l.nome} onChange={(e) => mudar(l.id, { nome: e.target.value })} />}
                </Campo>
                <Campo rotulo="Ligação">
                  {(p) => (
                    <select {...p} value={l.ligacao} onChange={(e) => mudar(l.id, { ligacao: e.target.value })}>
                      {Object.entries(LIGACOES).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v.nome}
                        </option>
                      ))}
                    </select>
                  )}
                </Campo>
                <button
                  type="button"
                  className="botao"
                  aria-label={`Remover ${l.nome || `controle ${i + 1}`}`}
                  onClick={() => setLinhas((x) => x.filter((y) => y.id !== l.id))}
                >
                  ×
                </button>
              </div>
              {ehPot(l) && (
                <div className="mt-2 grid grid-cols-2 items-start gap-2">
                  <Campo rotulo="Valor do pot (kΩ)" erro={tentou && valorRuim(l) ? 'Digite um número ou deixe em branco.' : ''}>
                    {(p) => (
                      <input
                        {...p}
                        name={`valor-${l.id}`}
                        inputMode="decimal"
                        placeholder="Não informado"
                        value={l.valor}
                        onChange={(e) => mudar(l.id, { valor: e.target.value })}
                      />
                    )}
                  </Campo>
                  <Campo rotulo="Curva">
                    {(p) => (
                      <select {...p} value={l.curva} onChange={(e) => mudar(l.id, { curva: e.target.value as Linha['curva'] })}>
                        <option value="">Não sei</option>
                        <option value="linear">Linear</option>
                        <option value="audio10">Áudio</option>
                      </select>
                    )}
                  </Campo>
                </div>
              )}
              {l.ligacao !== 'placa' && (
                <label className="mt-2 flex items-center gap-2">
                  <input type="checkbox" className="accent-baquelite" checked={l.opcional} onChange={(e) => mudar(l.id, { opcional: e.target.checked })} />
                  Pode ficar com os fios soltos
                </label>
              )}
            </li>
          ))}
        </ul>
        <button type="button" className="botao mt-2" onClick={adicionar}>
          Adicionar controle
        </button>
      </fieldset>

      <details>
        <summary className="cursor-pointer font-semibold">Cor de cada fio (opcional)</summary>
        <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
          {[...nomesDosFios(atual)].map(([fio, rotulo]) => {
            const { cor = '', listra = '' } = lerCorDeFio(cores[fio] ?? '') ?? {}
            return (
              <li key={fio}>
                <span className="block pb-0.5">{rotulo}</span>
                <span className="flex gap-1">
                  <select className="campo min-w-0" aria-label={`Cor de ${rotulo}`} value={cor} onChange={(e) => pintar(fio, e.target.value, listra)}>
                    <option value="">Não sei</option>
                    {CORES_DE_FIO.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <select
                    className="campo min-w-0"
                    aria-label={`Listra de ${rotulo}`}
                    disabled={!cor}
                    value={listra}
                    onChange={(e) => pintar(fio, cor, e.target.value)}
                  >
                    <option value="">sem listra</option>
                    {CORES_DE_FIO.filter((c) => c !== cor).map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </span>
              </li>
            )
          })}
        </ul>
      </details>

      <Campo rotulo="Observação (opcional)">
        {(p) => <textarea {...p} rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} />}
      </Campo>

      <BotoesDoCadastro guardar="Guardar preamp" />
    </form>
  )
}
