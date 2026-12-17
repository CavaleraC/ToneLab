import { useState, type FormEvent } from 'react'
import { CORES_POR_MARCA } from '../catalogo/pecas.ts'
import { FONTES, type CaptadorProprio, type Fonte } from '../projeto/cadastro.ts'
import { CORES_DE_FIO, type CorDeFio } from '../projeto/esquema.ts'
import {
  ehPiezo,
  FORMATOS,
  instrumentoDoFormato,
  INSTRUMENTOS,
  jaVemUnido,
  nomesDasBobinas,
  temDuasBobinas,
  TODOS_OS_FORMATOS,
  type Instrumento,
} from '../projeto/formatos.ts'
import { lerNumero } from '../projeto/textos.ts'
import { BotoesDoCadastro, Campo, JanelaDeCadastro } from './Campo.tsx'

interface Props {
  /** Valores de partida. `null` = fechado. */
  inicial: CaptadorProprio | null
  titulo: string
  aoGuardar: (c: CaptadorProprio) => void
  aoFechar: () => void
}

export function DialogoCaptador({ inicial, titulo, aoGuardar, aoFechar }: Props) {
  return (
    <JanelaDeCadastro
      aberta={inicial !== null}
      titulo={titulo}
      descricao="Só nome, formato e resistência são obrigatórios. No piezo, a capacitância fica no lugar da resistência. No captador ativo, não há valor obrigatório. Deixe em branco o que não souber."
      aoFechar={aoFechar}
    >
      {inicial && <Formulario key={inicial.id} inicial={inicial} aoGuardar={aoGuardar} />}
    </JanelaDeCadastro>
  )
}

const escrever = (n: number | undefined, fator: number) =>
  n === undefined ? '' : (n * fator).toLocaleString('pt-BR', { maximumFractionDigits: 4, useGrouping: false })

/** `undefined` = em branco; `null` = inválido. */
const ler = (texto: string, fator: number): number | undefined | null => {
  if (texto.trim() === '') return undefined
  const n = lerNumero(texto)
  return n === null ? null : n / fator
}

function Formulario({ inicial, aoGuardar }: { inicial: CaptadorProprio; aoGuardar: (c: CaptadorProprio) => void }) {
  const [nome, setNome] = useState(inicial.nome)
  const [marca, setMarca] = useState(inicial.marca ?? '')
  const [formato, setFormato] = useState(inicial.formato)
  const [marcouDoisFios, setDoisFios] = useState(inicial.condutores === 2)
  const [paralelo, setParalelo] = useState(inicial.internas === 'paralelo')
  const [porBobina, setPorBobina] = useState(inicial.resistencias.length === 2)
  const [r1, setR1] = useState(escrever(inicial.resistencias[0], 1e-3))
  const [r2, setR2] = useState(escrever(inicial.resistencias[1], 1e-3))
  const [fonte, setFonte] = useState<Fonte>(inicial.fonte)
  const [l, setL] = useState(escrever(inicial.indutancia, 1))
  // O piezo se mede em nF; a capacitância própria de uma bobina, em pF.
  const jaEraPiezo = ehPiezo(inicial.formato)
  const [c, setC] = useState(jaEraPiezo ? '' : escrever(inicial.capacitancia, 1e12))
  const [cp, setCp] = useState(jaEraPiezo ? escrever(inicial.capacitancia, 1e9) : '')
  const [invertida, setInvertida] = useState(inicial.polaridadeInvertida ?? false)
  const [cores, setCores] = useState<Record<string, CorDeFio>>(inicial.cores ?? {})
  const [observacao, setObservacao] = useState(inicial.observacao ?? '')
  const [marcouAtivo, setMarcouAtivo] = useState(inicial.ativo !== undefined)
  const [saida, setSaida] = useState(escrever(inicial.ativo?.saida, 1e-3))
  const [maxima, setMaxima] = useState(escrever(inicial.ativo?.tensaoMaxima, 1))
  const [consumo, setConsumo] = useState(escrever(inicial.ativo?.consumo, 1e6))
  const [pot, setPot] = useState(escrever(inicial.ativo?.potenciometro, 1e-3))
  const [cordasSoltas, setCordasSoltas] = useState(inicial.ativo?.cordasSoltas ?? false)
  const [tentou, setTentou] = useState(false)

  const piezo = ehPiezo(formato)
  const ativo = marcouAtivo && !piezo
  const unido = !ativo && jaVemUnido(formato)
  const bobinas = !ativo && temDuasBobinas(formato)
  // Quem já vem unido sai em dois fios: só o total se mede.
  const escolheFios = bobinas && !unido
  const doisFios = unido || (escolheFios && marcouDoisFios)
  const emParalelo = escolheFios && doisFios && paralelo
  const duas = escolheFios && porBobina
  const [primeira, segunda] = nomesDasBobinas(formato)
  const pinos: [string, string][] = ativo
    ? [['sinal', 'Sinal'], ['terra', 'Terra'], ['mais', '+']]
    : !bobinas
    ? [['a.mais', '+'], ['a.menos', '−']]
    : doisFios
      ? [['a.mais', '+'], ['b.menos', '−']]
      : [['a.mais', 'North Coil +'], ['a.menos', 'North Coil −'], ['b.mais', 'South Coil +'], ['b.menos', 'South Coil −']]

  const valores = { r1: ler(r1, 1e-3), r2: ler(r2, 1e-3), l: ler(l, 1), c: ler(c, 1e12), cp: ler(cp, 1e9),
    saida: ler(saida, 1e-3), maxima: ler(maxima, 1), consumo: ler(consumo, 1e6), pot: ler(pot, 1e-3) }
  const erros = {
    nome: nome.trim() === '' ? 'Dê um nome ao captador.' : '',
    cp: piezo && valores.cp == null ? 'Digite a capacitância em nF. Exemplo: 10.' : '',
    r1: !piezo && !ativo && valores.r1 == null ? 'Digite a resistência em kΩ. Exemplo: 8,2.' : '',
    r2: duas && valores.r2 == null ? 'Digite a resistência em kΩ. Exemplo: 4,1.' : '',
    l: !piezo && !ativo && valores.l === null ? 'Digite um número em henries ou deixe em branco.' : '',
    c: !piezo && !ativo && valores.c === null ? 'Digite um número em picofarads ou deixe em branco.' : '',
    saida: ativo && valores.saida === null ? 'Digite um número em kΩ ou deixe em branco.' : '',
    maxima: ativo && valores.maxima === null ? 'Digite um número em volts ou deixe em branco.' : '',
    consumo: ativo && valores.consumo === null ? 'Digite um número em µA ou deixe em branco.' : '',
    pot: ativo && valores.pot === null ? 'Digite um número em kΩ ou deixe em branco.' : '',
  }
  const erro = (campo: keyof typeof erros) => (tentou ? erros[campo] : '')

  const enviar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setTentou(true)
    const ruim = (Object.keys(erros) as (keyof typeof erros)[]).find((k) => erros[k] !== '')
    if (ruim) {
      e.currentTarget.querySelector<HTMLInputElement>(`[name=${ruim}]`)?.focus()
      return
    }
    const usadas = Object.fromEntries(Object.entries(cores).filter(([t]) => pinos.some(([p]) => p === t)))
    aoGuardar({
      id: inicial.id,
      nome: nome.trim(),
      formato,
      resistencias: piezo || ativo ? [] : duas ? [valores.r1!, valores.r2!] : [valores.r1!],
      ...(ativo && {
        ativo: {
          ...(valores.saida != null && { saida: valores.saida }),
          ...(valores.maxima != null && { tensaoMaxima: valores.maxima }),
          ...(valores.consumo != null && { consumo: valores.consumo }),
          ...(valores.pot != null && { potenciometro: valores.pot }),
          ...(cordasSoltas && { cordasSoltas: true as const }),
          // Só vem de uma cópia do catálogo, e vale para o formato dela.
          ...(formato === inicial.formato && inicial.ativo?.barras && { barras: inicial.ativo.barras }),
        },
      }),
      fonte,
      ...(fonte === 'copia' && inicial.copiadoDe && { copiadoDe: inicial.copiadoDe }),
      ...(marca.trim() && { marca: marca.trim() }),
      ...(escolheFios && doisFios && { condutores: 2 as const }),
      ...(emParalelo && { internas: 'paralelo' as const }),
      ...(invertida && { polaridadeInvertida: true }),
      ...(!piezo && !ativo && valores.l != null && { indutancia: valores.l }),
      ...(piezo ? { capacitancia: valores.cp! } : !ativo && valores.c != null && { capacitancia: valores.c }),
      ...(Object.keys(usadas).length > 0 && { cores: usadas }),
      ...(observacao.trim() && { observacao: observacao.trim() }),
    })
  }

  return (
    <form onSubmit={enviar} noValidate className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3">
        <Campo rotulo="Nome" erro={erro('nome')}>
          {(p) => <input {...p} name="nome" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />}
        </Campo>
        <Campo rotulo="Marca (opcional)">
          {(p) => <input {...p} name="marca" value={marca} onChange={(e) => setMarca(e.target.value)} />}
        </Campo>
      </div>

      <fieldset>
        <legend className="pb-1 font-semibold">Formato</legend>
        {(Object.keys(INSTRUMENTOS) as Instrumento[]).map((i) => (
          <div key={i} className="flex gap-4 py-0.5">
            <span className="w-16 shrink-0 opacity-80">{INSTRUMENTOS[i].nome}</span>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {TODOS_OS_FORMATOS.filter((f) => instrumentoDoFormato(f) === i).map((f) => (
                <label key={f} className="flex items-center gap-1.5">
                  <input type="radio" name="formato" className="accent-baquelite" checked={formato === f} onChange={() => setFormato(f)} />
                  {FORMATOS[f]}
                </label>
              ))}
            </div>
          </div>
        ))}
        {!piezo && (
          <label className="mt-2 flex items-center gap-2">
            <input type="checkbox" className="accent-baquelite" checked={marcouAtivo} onChange={(e) => setMarcouAtivo(e.target.checked)} />
            Captador ativo: tem fio para a bateria
          </label>
        )}
        {unido && (
          <p className="mt-2">As duas {formato === 'precision' ? 'metades' : 'bobinas'} já vêm em série, com dois fios e sem shield.</p>
        )}
        {piezo && <p className="mt-2">O multímetro não lê resistência no piezo, e isso é normal.</p>}
        {escolheFios && (
          <label className="mt-2 flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 accent-baquelite" checked={doisFios} onChange={(e) => setDoisFios(e.target.checked)} />
            Tem só + e −, além do shield. As bobinas já vêm ligadas por dentro, e não dá para fazer split.
          </label>
        )}
        {escolheFios && doisFios && (
          <label className="mt-2 flex items-center gap-2">
            Por dentro, as bobinas estão em
            <select className="campo w-auto!" value={paralelo ? 'paralelo' : 'serie'} onChange={(e) => setParalelo(e.target.value === 'paralelo')}>
              <option value="serie">série</option>
              <option value="paralelo">paralelo</option>
            </select>
          </label>
        )}
      </fieldset>

      <fieldset>
        <legend className="pb-1 font-semibold">{ativo ? 'Dados do captador ativo (opcional)' : piezo ? 'Capacitância' : 'Resistência'}</legend>
        {escolheFios && (
          <label className="mb-2 flex items-center gap-2">
            <input type="checkbox" className="accent-baquelite" checked={porBobina} onChange={(e) => setPorBobina(e.target.checked)} />
            Sei o valor de cada bobina
          </label>
        )}
        <div className="grid grid-cols-2 items-start gap-3">
          {ativo ? (
            (
              [
                ['saida', 'Impedância de saída (kΩ)', saida, setSaida],
                ['maxima', 'Tensão máxima (V)', maxima, setMaxima],
                ['consumo', 'Consumo (µA)', consumo, setConsumo],
                ['pot', 'Volume e tone que pede (kΩ)', pot, setPot],
              ] as const
            ).map(([campo, rotulo, valor, mudar]) => (
              <Campo key={campo} rotulo={rotulo} erro={erro(campo)}>
                {(p) => (
                  <input {...p} name={campo} inputMode="decimal" placeholder="Não informado" value={valor} onChange={(e) => mudar(e.target.value)} />
                )}
              </Campo>
            ))
          ) : piezo ? (
            <Campo rotulo="Total (nF)" erro={erro('cp')} nota={formato === 'contato3' ? 'Dos três discos juntos.' : undefined}>
              {(p) => <input {...p} name="cp" inputMode="decimal" value={cp} onChange={(e) => setCp(e.target.value)} />}
            </Campo>
          ) : (
            <Campo
              rotulo={duas ? `${primeira} (kΩ)` : bobinas ? `Total, em ${emParalelo ? 'paralelo' : 'série'} (kΩ)` : 'Total (kΩ)'}
              erro={erro('r1')}
              nota={bobinas && !duas ? `Cada bobina fica com ${emParalelo ? 'o dobro' : 'a metade'}.` : undefined}
            >
              {(p) => <input {...p} name="r1" inputMode="decimal" value={r1} onChange={(e) => setR1(e.target.value)} />}
            </Campo>
          )}
          {duas && (
            <Campo rotulo={`${segunda} (kΩ)`} erro={erro('r2')}>
              {(p) => <input {...p} name="r2" inputMode="decimal" value={r2} onChange={(e) => setR2(e.target.value)} />}
            </Campo>
          )}
          <Campo rotulo="De onde veio o valor" nota={fonte === 'copia' ? inicial.copiadoDe : undefined}>
            {(p) => (
              <select {...p} value={fonte} onChange={(e) => setFonte(e.target.value as Fonte)}>
                {(Object.keys(FONTES) as Fonte[])
                  .filter((f) => f !== 'copia' || inicial.copiadoDe)
                  .map((f) => (
                    <option key={f} value={f}>
                      {FONTES[f]}
                    </option>
                  ))}
              </select>
            )}
          </Campo>
        </div>
        {ativo && (
          <label className="mt-2 flex items-start gap-2">
            <input type="checkbox" className="mt-0.5 accent-baquelite" checked={cordasSoltas} onChange={(e) => setCordasSoltas(e.target.checked)} />
            O manual manda não ligar as cordas ao terra
          </label>
        )}
      </fieldset>

      <fieldset hidden={piezo || ativo}>
        <legend className="pb-1 font-semibold">Para a curva de timbre (opcional)</legend>
        <div className="grid grid-cols-2 items-start gap-3">
          <Campo rotulo="Indutância (H)" erro={erro('l')}>
            {(p) => <input {...p} name="l" inputMode="decimal" placeholder="Não informado" value={l} onChange={(e) => setL(e.target.value)} />}
          </Campo>
          <Campo rotulo="Capacitância (pF)" erro={erro('c')}>
            {(p) => <input {...p} name="c" inputMode="decimal" placeholder="Não informado" value={c} onChange={(e) => setC(e.target.value)} />}
          </Campo>
        </div>
      </fieldset>

      <fieldset>
        <legend className="pb-1 font-semibold">Cor de cada fio (opcional)</legend>
        <div className="grid grid-cols-4 gap-3">
          {pinos.map(([pino, rotulo]) => (
            <Campo key={pino} rotulo={rotulo.length > 1 ? rotulo : `Pino ${rotulo}`}>
              {(p) => (
                <select
                  {...p}
                  value={cores[pino] ?? ''}
                  onChange={(e) =>
                    setCores(({ [pino]: _, ...resto }) =>
                      e.target.value ? { ...resto, [pino]: e.target.value as CorDeFio } : resto,
                    )
                  }
                >
                  <option value="">Não sei</option>
                  {CORES_DE_FIO.map((cor) => (
                    <option key={cor} value={cor}>
                      {cor}
                    </option>
                  ))}
                </select>
              )}
            </Campo>
          ))}
        </div>
        {escolheFios && <p className="pt-1 text-xs opacity-80">O shield é a malha do cabo, sem cor. Ele já vem na peça.</p>}
        {formato === 'humbucker' && !ativo && !doisFios && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {CORES_POR_MARCA.map((m) => (
              <button key={m.marca} type="button" className="botao" title={`${m.selo}: ${m.fonte}`} onClick={() => setCores(m.cores)}>
                Cores da {m.marca}
              </button>
            ))}
          </div>
        )}
      </fieldset>

      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-0.5 accent-baquelite" checked={invertida} onChange={(e) => setInvertida(e.target.checked)} />
        <span>
          Polaridade invertida
          <span className="block text-xs opacity-80">
            Ligado do jeito normal, soa fora de fase com os outros. Um captador do meio RWRP não é esse caso.
          </span>
        </span>
      </label>

      <Campo rotulo="Observação (opcional)">
        {(p) => <textarea {...p} rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} />}
      </Campo>

      <BotoesDoCadastro guardar="Guardar captador" />
    </form>
  )
}
