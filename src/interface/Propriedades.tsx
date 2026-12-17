import { useId, useState, type ReactNode } from 'react'
import { terminaisDe } from '../motor/testar.ts'
import { DIELETRICOS } from '../catalogo/pecas.ts'
import type { Capacitor, Captador, Chave, Dieletrico, Origem, Peca, Preamp, Valor } from '../motor/tipos.ts'
import { excluir, tirarAnel, tirarPushPull } from './avisar.ts'
import { juntarPushPull, ligar, mudarJack, mudarPushPull, pintarFio, podeLigar, remover, trocarPeca } from '../projeto/editar.ts'
import { pushPull } from '../modelos/chaves.ts'
import { CORES_DE_CAPACITOR, CORES_DE_FIO } from '../projeto/esquema.ts'
import { useLoja } from '../projeto/loja.ts'
import { descreverControle } from '../projeto/preamps.ts'
import { comCordas, cordasDe, cordasPossiveis } from '../projeto/formatos.ts'
import { capacitanciaDoPiezo, lerNumero, nomeDoTerminal, resistenciaTotal, uniaoDe, UNIOES } from '../projeto/textos.ts'
import type { Selecao } from './Bancada.tsx'
import { amostraDoFio, CAPACITOR, corDoCapacitor, TINTA } from './cores.ts'
import { identificar } from './identificar.ts'
import { Opcoes } from './Opcoes.tsx'
import { useTeste } from './teste.tsx'

const seu: Origem = { selo: 'Seu', fonte: 'Digitado por você' }

export function Propriedades({ selecao }: { selecao: Selecao }) {
  const projeto = useLoja((s) => s.projeto)
  const editar = useLoja((s) => s.editar)
  const pecas = projeto.pecas.filter((p) => selecao.pecas.includes(p.id))
  const fios = projeto.fios.filter((f) => selecao.fios.includes(f.id))
  const total = pecas.length + fios.length

  if (total === 0) {
    return (
      <section className="space-y-2 border-t border-baquelite/15 px-4 py-4 text-sm">
        <p>Para ligar um fio, arraste de um terminal a outro, ou clique em um e depois no outro.</p>
        <p>Selecione uma peça ou um fio para editar.</p>
      </section>
    )
  }
  return (
    <section aria-label="Propriedades" className="space-y-3 border-t border-baquelite/15 px-4 py-4 text-sm">
      {total > 1 && <p className="font-semibold">{total} itens selecionados</p>}
      {total === 1 && pecas[0] && <PropriedadesDaPeca key={pecas[0].id} peca={pecas[0]} />}
      {total === 1 && fios[0] && (
        <>
          <h2 className="font-semibold">
            Fio: {nomeDoTerminal(projeto.pecas, fios[0].de)} até {nomeDoTerminal(projeto.pecas, fios[0].para)}
          </h2>
          <fieldset>
            <legend className="pb-1">Cor</legend>
            <div className="flex flex-wrap gap-2">
              {CORES_DE_FIO.map((cor) => (
                <label
                  key={cor}
                  className="relative flex items-center gap-1.5 rounded-md border border-baquelite/25 px-2 py-1 has-checked:border-baquelite has-checked:bg-escudo has-focus-visible:outline-2"
                >
                  <input
                    type="radio"
                    name="cor-do-fio"
                    className="sr-only"
                    checked={fios[0]!.cor === cor}
                    onChange={() => editar((p) => pintarFio(p, fios[0]!.id, cor))}
                  />
                  <span className="size-3.5 rounded-full border border-baquelite" style={{ background: TINTA[cor] }} />
                  {cor}
                </label>
              ))}
            </div>
          </fieldset>
          {fios[0].listra && <p>Com listra {fios[0].listra}, como no fio do preamp. Escolher uma cor tira a listra.</p>}
        </>
      )}
      <button
        type="button"
        className="botao"
        onClick={() => excluir(selecao.pecas, selecao.fios)}
      >
        {total > 1 ? 'Remover itens' : pecas[0] ? `Remover ${pecas[0].nome}` : 'Remover fio'}
      </button>
    </section>
  )
}

function PropriedadesDaPeca({ peca }: { peca: Peca }) {
  const editar = useLoja((s) => s.editar)
  const trocar = (nova: Peca, grupo?: string) => editar((p) => trocarPeca(p, nova), grupo)

  const { tipo, variacao } = identificar(peca)
  const piezo = peca.tipo === 'captador' ? capacitanciaDoPiezo(peca) : null
  const resistencia = peca.tipo === 'captador' ? resistenciaTotal(peca) : null

  return (
    <>
      <header>
        <h2 className="text-base leading-tight font-semibold">{tipo}</h2>
        <p className="pt-0.5">{variacao}</p>
      </header>
      <Campo rotulo="Nome na bancada">
        {(id) => (
          <input
            id={id}
            className="campo"
            value={peca.nome}
            onChange={(e) => trocar({ ...peca, nome: e.target.value }, `nome-${peca.id}`)}
          />
        )}
      </Campo>

      {peca.tipo === 'captador' && piezo !== null && (
        <div>
          <CampoNumero
            rotulo="Capacitância (nF)"
            valor={piezo * 1e9}
            aoMudar={(n) =>
              trocar({ ...peca, bobinas: peca.bobinas.map(({ id, nome }) => ({ id, nome, capacitancia: n / 1e9 })), origem: seu })
            }
            origem={peca.origem}
          />
          <p className="pt-2">O multímetro não lê nada no piezo, e isso é normal.</p>
        </div>
      )}
      {peca.tipo === 'captador' && resistencia !== null && (
        <CampoNumero
          rotulo={peca.bobinas.length > 1 ? `Resistência total, bobinas em ${peca.internas ?? 'série'} (kΩ)` : 'Resistência (kΩ)'}
          valor={resistencia / 1000}
          aoMudar={(n) =>
            trocar({
              ...peca,
              bobinas: peca.bobinas.map(({ id, nome }) => ({
                id,
                nome,
                resistencia: peca.internas ? n * 1000 * peca.bobinas.length : (n * 1000) / peca.bobinas.length,
              })),
              origem: peca.bobinas.length > 1 ? { ...seu, fonte: `${seu.fonte}. Bobinas supostas iguais` } : seu,
            })
          }
          origem={peca.origem}
        />
      )}
      {(peca.tipo === 'captador' || peca.tipo === 'ponto') && cordasPossiveis(peca).length > 0 && (
        <Opcoes
          titulo="Cordas"
          opcoes={cordasPossiveis(peca).map((n) => [n, String(n)])}
          valor={cordasDe(peca)}
          aoMudar={(n) => trocar(comCordas(peca, n))}
        />
      )}
      {peca.tipo === 'captador' && <DadosDoCaptador peca={peca} />}
      {peca.tipo === 'preamp' && <DadosDoPreamp peca={peca} />}
      {peca.tipo === 'bateria' && (
        <Opcoes
          titulo="Tensão"
          opcoes={[[9, '9 V'], [18, '18 V (duas)']]}
          valor={peca.tensao}
          aoMudar={(tensao) => trocar({ ...peca, tensao })}
        />
      )}
      {peca.tipo === 'jack' && (
        <div>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5 accent-baquelite"
              checked={!!peca.estereo}
              onChange={(e) => (e.target.checked ? editar((p) => mudarJack(p, peca.id, true)) : tirarAnel(peca.id))}
            />
            Estéreo: o anel liga a bateria quando o plugue entra
          </label>
          {peca.estereo && <p className="pt-0.5 text-xs opacity-80">Desmarcar solta os fios do anel.</p>}
        </div>
      )}
      {peca.tipo === 'chave' && peca.origem && (
        <p className="text-xs opacity-80">
          {peca.origem.selo}: {peca.origem.fonte}.
        </p>
      )}
      {peca.tipo === 'chave' && peca.formato === 'push-pull' && <JuntarAoPotenciometro chave={peca} />}
      {(peca.tipo === 'potenciometro' || peca.tipo === 'resistor') && (
        <CampoNumero
          rotulo="Resistência (kΩ)"
          valor={peca.resistencia / 1000}
          aoMudar={(n) => trocar({ ...peca, resistencia: n * 1000, origem: seu })}
          origem={peca.origem}
        />
      )}
      {peca.tipo === 'capacitor' && (
        <CampoNumero
          rotulo="Capacitância (nF)"
          valor={peca.capacitancia * 1e9}
          aoMudar={(n) => trocar({ ...peca, capacitancia: n / 1e9, origem: seu })}
          origem={peca.origem}
        />
      )}
      {peca.tipo === 'capacitor' && <DadosDoCapacitor peca={peca} trocar={trocar} />}
      {peca.tipo === 'potenciometro' && (
        <>
          <Campo rotulo="Função">
            {(id) => (
              <select
                id={id}
                className="campo"
                value={peca.funcao}
                onChange={(e) => trocar({ ...peca, funcao: e.target.value as typeof peca.funcao })}
              >
                <option value="volume">Volume</option>
                <option value="tone">Tone</option>
                <option value="outro">Outra (não verificada)</option>
              </select>
            )}
          </Campo>
          <Campo rotulo="Curva" nota={`${peca.origemCurva.selo}: ${peca.origemCurva.fonte}`}>
            {(id) => (
              <select
                id={id}
                className="campo"
                value={peca.curva}
                onChange={(e) =>
                  trocar({ ...peca, curva: e.target.value as typeof peca.curva, origemCurva: seu })
                }
              >
                <option value="audio10">Áudio 10%</option>
                <option value="linear">Linear</option>
              </select>
            )}
          </Campo>
        </>
      )}
      {peca.tipo === 'potenciometro' && (
        <div>
          <label className="flex items-start gap-2">
            <input
              type="checkbox"
              className="mt-0.5 accent-baquelite"
              checked={!!peca.pushPull}
              onChange={(e) => (e.target.checked ? editar((p) => mudarPushPull(p, peca.id, pushPull())) : tirarPushPull(peca.id))}
            />
            Push-pull: puxar o eixo aciona uma chave de 6 pinos
          </label>
          {peca.pushPull && (
            <p className="pt-0.5 text-xs opacity-80">
              {peca.pushPull.origem.selo}: {peca.pushPull.origem.fonte}. Desmarcar solta os fios da chave.
            </p>
          )}
        </div>
      )}
      {peca.tipo === 'ponto' && peca.formato === 'ponte' && (
        <p>Leva as cordas ao terra. Não muda a leitura nem o som no teste.</p>
      )}
      {peca.tipo === 'ponto' && peca.formato !== 'ponte' && (
        <label className="flex items-start gap-2">
          <input
            type="checkbox"
            className="mt-0.5 accent-baquelite"
            checked={peca.aterramento ?? false}
            onChange={(e) => trocar({ ...peca, aterramento: e.target.checked })}
          />
          É aterramento (carcaça, ponte ou blindagem)
        </label>
      )}
      <Ligacoes peca={peca} />
    </>
  )
}

function DadosDoCapacitor({ peca, trocar }: { peca: Capacitor; trocar: (nova: Peca) => void }) {
  const atual = corDoCapacitor(peca)
  const { tolerancia } = peca
  return (
    <>
      <Campo rotulo="Tipo">
        {(id) => (
          <select
            id={id}
            className="campo"
            value={peca.dieletrico ?? ''}
            onChange={(e) => trocar({ ...peca, dieletrico: e.target.value as Dieletrico })}
          >
            {!peca.dieletrico && (
              <option value="" disabled>
                Não informado
              </option>
            )}
            {(Object.keys(DIELETRICOS) as Dieletrico[]).map((d) => (
              <option key={d} value={d}>
                {DIELETRICOS[d]}
              </option>
            ))}
          </select>
        )}
      </Campo>
      <CampoNumero
        rotulo="Tensão de trabalho (V)"
        valor={peca.tensao?.valor}
        aoMudar={(n) => trocar({ ...peca, tensao: { valor: n, origem: seu } })}
        origem={peca.tensao?.origem}
      />
      <div>
        <div className="grid grid-cols-2 items-start gap-2">
          <CampoNumero
            rotulo="Tolerância − (%)"
            valor={tolerancia?.menos}
            maximo={100}
            aoMudar={(n) => trocar({ ...peca, tolerancia: { menos: n, mais: tolerancia?.mais ?? n, origem: seu } })}
          />
          <CampoNumero
            rotulo="Tolerância + (%)"
            valor={tolerancia?.mais}
            maximo={1000}
            aoMudar={(n) =>
              trocar({ ...peca, tolerancia: { menos: tolerancia?.menos ?? Math.min(n, 100), mais: n, origem: seu } })
            }
          />
        </div>
        <p className="pt-0.5 text-xs opacity-80">
          {tolerancia && `${tolerancia.origem.selo}: ${tolerancia.origem.fonte}. `}
          Tensão e tolerância são só para registro: não mudam o teste.
        </p>
      </div>
      <fieldset>
        <legend className="pb-1">Cor do corpo</legend>
        <div className="flex flex-wrap gap-2">
          {CORES_DE_CAPACITOR.map((cor) => (
            <label
              key={cor}
              className="relative flex items-center gap-1.5 rounded-md border border-baquelite/25 px-2 py-1 has-checked:border-baquelite has-checked:bg-escudo has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="cor-do-capacitor"
                className="sr-only"
                checked={atual === cor}
                onChange={() => trocar({ ...peca, cor })}
              />
              <span className="size-3.5 rounded-full border border-baquelite" style={{ background: CAPACITOR[cor].corpo }} />
              {cor}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  )
}

/** Só em projetos antigos, quando o push-pull era uma peça à parte. */
function JuntarAoPotenciometro({ chave }: { chave: Chave }) {
  const pecas = useLoja((s) => s.projeto.pecas)
  const editar = useLoja((s) => s.editar)
  const livres = pecas.filter((p) => p.tipo === 'potenciometro' && !p.pushPull)
  return (
    <Campo
      rotulo="De qual potenciômetro é este push-pull?"
      nota={
        livres.length > 0
          ? 'A chave e os fios passam para ele. A ligação não muda.'
          : 'Coloque um volume ou tone na bancada primeiro.'
      }
    >
      {(id) => (
        <select
          id={id}
          className="campo"
          value=""
          disabled={livres.length === 0}
          onChange={(e) => editar((p) => juntarPushPull(p, chave.id, e.target.value))}
        >
          <option value="" disabled>
            Escolher…
          </option>
          {livres.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nome}
            </option>
          ))}
        </select>
      )}
    </Campo>
  )
}

const ACEITA = { passivo: 'passivo', ativo: 'ativo', ambos: 'passivo ou ativo' }

/** Só leitura: os dados vêm do catálogo ou do cadastro. */
function DadosDoPreamp({ peca }: { peca: Preamp }) {
  const linhas: [string, string][] = [
    ['Entradas', String(peca.entradas)],
    ['Alimentação', peca.tensoes.length > 0 ? `${peca.tensoes.join(' ou ')} V` : 'não informado'],
    ['Captador que aceita', peca.aceita ? ACEITA[peca.aceita] : 'não informado'],
  ]
  return (
    <>
      <dl className="space-y-1">
        {linhas.map(([rotulo, texto]) => (
          <div key={rotulo} className="flex justify-between gap-3">
            <dt>{rotulo}</dt>
            <dd className="text-right">{texto}</dd>
          </div>
        ))}
      </dl>
      {peca.controles.length > 0 && (
        <div>
          <h3 className="pb-1 font-semibold">Controles</h3>
          <ul className="space-y-1">
            {peca.controles.map((c) => (
              <li key={c.id}>
                {c.nome}: {descreverControle(c)}
                {c.opcional && ', pode ficar solto'}
              </li>
            ))}
          </ul>
        </div>
      )}
      {peca.observacao && <p>{peca.observacao}</p>}
      <p className="text-xs opacity-80">
        {peca.origem.selo}: {peca.origem.fonte}.
      </p>
      <p>O circuito de dentro não é simulado. O teste confere só os fios.</p>
    </>
  )
}

/** O que não foi informado aparece assim, nunca com um valor suposto. */
function DadosDoCaptador({ peca }: { peca: Captador }) {
  const uniao = uniaoDe(peca, useTeste().resultado?.unioes ?? {})
  const editar = useLoja((s) => s.editar)
  const numero = (v: Valor | undefined, fator: number, unidade: string) =>
    v ? `${(v.valor * fator).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${unidade}` : 'não informado'
  const magnetico: [string, string, string?][] = [
    ['Indutância', numero(peca.indutancia, 1, 'H'), peca.indutancia && `${peca.indutancia.origem.selo}: ${peca.indutancia.origem.fonte}`],
    ['Capacitância', numero(peca.capacitancia, 1e12, 'pF'), peca.capacitancia && `${peca.capacitancia.origem.selo}: ${peca.capacitancia.origem.fonte}`],
  ]
  const a = peca.ativo
  const simples = (n: number | undefined, fator: number, unidade: string) =>
    n === undefined ? 'não informado' : `${(n * fator).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ${unidade}`
  const doAtivo: [string, string][] = [
    ['Impedância de saída', simples(a?.saida, 1e-3, 'kΩ')],
    ['Tensão máxima', simples(a?.tensaoMaxima, 1, 'V')],
    ['Consumo', simples(a?.consumo, 1e6, 'µA')],
    ['Volume e tone que pede', simples(a?.potenciometro, 1e-3, 'kΩ')],
  ]
  const linhas: [string, string, string?][] = [
    ...(uniao ? [['Bobinas agora', `em ${UNIOES[uniao]}`] as [string, string]] : []),
    ['Marca', peca.marca ?? 'não informado'],
    // No piezo, a capacitância já está no campo de cima, e não há indutância.
    ...(a ? doAtivo : capacitanciaDoPiezo(peca) !== null ? [] : magnetico),
  ]
  return (
    <>
      <dl className="space-y-1">
        {linhas.map(([rotulo, texto, nota]) => (
          <div key={rotulo}>
            <div className="flex justify-between gap-3">
              <dt>{rotulo}</dt>
              <dd className="text-right">{texto}</dd>
            </div>
            {nota && <p className="text-xs opacity-80">{nota}</p>}
          </div>
        ))}
      </dl>
      {a && (
        <>
          <p className="text-xs opacity-80">
            {peca.origem.selo}: {peca.origem.fonte}.
          </p>
          {a.cordasSoltas && <p>O manual manda não ligar as cordas ao terra.</p>}
          <p>O multímetro não mostra as bobinas: há um amplificador dentro.</p>
        </>
      )}
      {!a && peca.condutores === 2 && <p>Só 2 fios: as bobinas estão em {peca.internas ?? 'série'} por dentro e não dá para fazer split.</p>}
      {peca.observacao && <p>{peca.observacao}</p>}
      <label className="flex items-start gap-2">
        <input
          type="checkbox"
          className="mt-0.5 accent-baquelite"
          checked={peca.polaridadeInvertida ?? false}
          onChange={(e) => {
            const { polaridadeInvertida: _, ...resto } = peca
            editar((p) => trocarPeca(p, e.target.checked ? { ...resto, polaridadeInvertida: true } : resto))
          }}
        />
        Polaridade invertida
      </label>
    </>
  )
}

/** Onde cada terminal está ligado. Também liga sem precisar arrastar. */
function Ligacoes({ peca }: { peca: Peca }) {
  const projeto = useLoja((s) => s.projeto)
  const editar = useLoja((s) => s.editar)
  const nome = (t: string) => nomeDoTerminal(projeto.pecas, t)
  return (
    <div>
      <h3 className="pb-1 font-semibold">Ligações</h3>
      <ul className="divide-y divide-baquelite/15">
        {terminaisDe(peca).map((t) => {
          const fios = projeto.fios.filter((f) => f.de === t || f.para === t)
          return (
            <li key={t} className="py-1.5">
              <p className="font-medium">{nome(t)}</p>
              {fios.map((f) => {
                const outro = nome(f.de === t ? f.para : f.de)
                return (
                  <p key={f.id} className="flex items-center gap-1.5">
                    <span
                      className="size-2.5 shrink-0 rounded-full border border-baquelite"
                      style={{ background: amostraDoFio(f) }}
                    />
                    <span className="min-w-0 flex-1">{outro}</span>
                    <button
                      type="button"
                      aria-label={`Soltar o fio até ${outro}`}
                      title="Soltar o fio"
                      className="rounded px-1.5 hover:bg-escudo"
                      onClick={() => editar((p) => remover(p, [], [f.id]))}
                    >
                      ×
                    </button>
                  </p>
                )
              })}
              <select
                className="campo mt-1"
                aria-label={`Ligar ${nome(t)} a`}
                value=""
                onChange={(e) => editar((p) => ligar(p, t, e.target.value))}
              >
                <option value="" disabled>
                  Ligar a…
                </option>
                {projeto.pecas.map((p) => {
                  const livres = terminaisDe(p).filter((x) => podeLigar(projeto, t, x))
                  return (
                    livres.length > 0 && (
                      <optgroup key={p.id} label={p.nome}>
                        {livres.map((x) => (
                          <option key={x} value={x}>
                            {nome(x)}
                          </option>
                        ))}
                      </optgroup>
                    )
                  )
                })}
              </select>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Campo({ rotulo, nota, children }: { rotulo: string; nota?: string | undefined; children: (id: string) => ReactNode }) {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="block pb-0.5">
        {rotulo}
      </label>
      {children(id)}
      {nota && <p className="pt-0.5 text-xs opacity-80">{nota}</p>}
    </div>
  )
}

interface CampoNumeroProps {
  rotulo: string
  /** `undefined` = não informado. */
  valor: number | undefined
  aoMudar: (n: number) => void
  /** Ausente: a nota fica por conta de quem usa. */
  origem?: Origem | undefined
  maximo?: number
}

/** Só grava ao sair do campo ou com Enter, e só se for um número válido. */
function CampoNumero({ rotulo, valor, aoMudar, origem, maximo = 1e6 }: CampoNumeroProps) {
  const escrito = valor?.toLocaleString('pt-BR', { maximumFractionDigits: 4, useGrouping: false }) ?? ''
  const ler = (t: string) => {
    const n = lerNumero(t)
    return n !== null && n <= maximo ? n : null
  }
  const [rascunho, setRascunho] = useState<string | null>(null)
  const texto = rascunho ?? escrito
  const invalido = rascunho !== null && rascunho !== escrito && ler(rascunho) === null

  const gravar = () => {
    if (rascunho === escrito) return setRascunho(null)
    const n = rascunho === null ? null : ler(rascunho)
    if (n !== null) {
      aoMudar(n)
      setRascunho(null)
    }
  }
  return (
    <Campo
      rotulo={rotulo}
      nota={
        invalido
          ? `Digite um número de 0,000001 a ${maximo.toLocaleString('pt-BR')}.`
          : origem && `${origem.selo}: ${origem.fonte}`
      }
    >
      {(id) => (
        <input
          id={id}
          className="campo"
          inputMode="decimal"
          value={texto}
          placeholder="Não informado"
          aria-invalid={invalido}
          onChange={(e) => setRascunho(e.target.value)}
          onBlur={gravar}
          onKeyDown={(e) => {
            if (e.key === 'Enter') gravar()
            if (e.key === 'Escape') setRascunho(null)
          }}
        />
      )}
    </Campo>
  )
}
