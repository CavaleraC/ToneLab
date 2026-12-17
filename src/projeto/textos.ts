import type { BobinaTestada, Captador, Peca, ResultadoTeste, Uniao } from '../motor/tipos.ts'
import type { Projeto } from './esquema.ts'
import { nomesDosFios } from './preamps.ts'

const decimal = (n: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

export function formatarOhms(ohms: number | null): string {
  if (ohms === null) return 'Aberto'
  if (ohms < 999.5) return `${Math.round(ohms)} Ω`
  return ohms < 999_995 ? `${decimal(ohms / 1000)} kΩ` : `${decimal(ohms / 1e6)} MΩ`
}

/** A leitura no jack. Com a saída de um preamp nele, não há o que ler. */
export const formatarLeitura = (r: Pick<ResultadoTeste, 'leitura' | 'ativo'>): string =>
  r.ativo && r.leitura === null ? 'Ativo' : formatarOhms(r.leitura)

const curto = (n: number) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 })
export const formatarCapacitancia = (f: number) => (f < 1e-9 ? `${curto(f * 1e12)} pF` : `${curto(f * 1e9)} nF`)
/** Valor nominal de uma peça, sem casas sobrando. */
export const formatarResistencia = (ohms: number) =>
  ohms < 1000 ? `${curto(ohms)} Ω` : ohms < 1e6 ? `${curto(ohms / 1000)} kΩ` : `${curto(ohms / 1e6)} MΩ`

/** O que o multímetro lê no captador inteiro, com as bobinas em série ou já em paralelo por dentro. `null` no piezo. */
export function resistenciaTotal(c: Pick<Captador, 'bobinas' | 'internas'>): number | null {
  const rs = c.bobinas.flatMap((b) => (b.resistencia === undefined ? [] : [b.resistencia]))
  if (rs.length < c.bobinas.length) return null
  return c.internas === 'paralelo' ? 1 / rs.reduce((s, r) => s + 1 / r, 0) : rs.reduce((s, r) => s + r, 0)
}

/** A capacitância do piezo, em farads. `null` nos captadores magnéticos. */
export const capacitanciaDoPiezo = (c: Pick<Captador, 'bobinas'>): number | null => c.bobinas[0]?.capacitancia ?? null

/** O valor que identifica o captador: resistência ou, no piezo, capacitância. O ativo não tem nenhum dos dois. */
export function valorDoCaptador(c: Pick<Captador, 'bobinas' | 'internas' | 'ativo'>): string {
  if (c.ativo) return 'Ativo'
  const piezo = capacitanciaDoPiezo(c)
  return piezo !== null ? formatarCapacitancia(piezo) : formatarResistencia(resistenciaTotal(c) ?? 0)
}

/** Bobinas ativas por captador, na ordem das peças. */
export function contarAtivas(bobinas: BobinaTestada[]): Map<string, number> {
  const n = new Map<string, number>()
  for (const b of bobinas) if (b.situacao === 'ativa') n.set(b.captador, (n.get(b.captador) ?? 0) + 1)
  return n
}

export const UNIOES: Record<Uniao, string> = { serie: 'série', paralelo: 'paralelo' }

/** A união das bobinas, se a ligação puder mudá-la. Com 2 fios, ela é fixa por dentro. */
export const uniaoDe = (p: Peca | undefined, unioes: ResultadoTeste['unioes']): Uniao | undefined =>
  p?.tipo === 'captador' && p.condutores !== 2 ? unioes[p.id] : undefined

/** Com `unioes`, diz também se as bobinas estão em série ou em paralelo. */
export function descreverAtivas(pecas: Peca[], bobinas: BobinaTestada[], unioes: ResultadoTeste['unioes'] = {}): string {
  const partes = [...contarAtivas(bobinas)].map(([id, n]) => {
    const c = pecas.find((p) => p.id === id)
    const total = c?.tipo === 'captador' ? c.bobinas.length : n
    const uniao = uniaoDe(c, unioes)
    return `${c?.nome ?? id}${n < total ? ' (uma bobina)' : uniao ? ` (${UNIOES[uniao]})` : ''}`
  })
  if (partes.length > 0) return partes.join(' + ')
  const captadores = pecas.filter((p) => p.tipo === 'captador')
  return captadores.length > 0 && captadores.every((c) => capacitanciaDoPiezo(c) !== null) ? 'Nenhum sinal' : 'Nenhuma bobina'
}

export function nomeDoTerminal(pecas: Peca[], terminal: string): string {
  const partes = terminal.split('.')
  const p = pecas.find((x) => x.id === partes[0])
  if (!p) return terminal
  if (p.tipo === 'ponto') return p.nome
  const fim = partes.at(-1)!
  if (p.tipo === 'preamp') {
    const fio = terminal.slice(p.id.length + 1)
    const nome = nomesDosFios(p).get(fio) ?? fio
    return fio.includes('.') ? `${p.nome}, ${nome}` : `${p.nome} ${nome.toLowerCase()}`
  }
  if (p.tipo === 'bateria') return `${p.nome} ${fim === 'mais' ? '+' : '−'}`
  if (p.tipo !== 'captador' || p.ativo) return `${p.nome} ${fim === 'mais' ? '+' : fim}`
  if (fim === 'shield') return `${p.nome}, Shield`
  const bobina = p.bobinas.length > 1 && p.condutores !== 2 ? `, ${p.bobinas.find((b) => b.id === partes[1])?.nome}` : ''
  return `${p.nome}${bobina} ${fim === 'mais' ? '+' : '−'}`
}

/** Aceita vírgula ou ponto decimal. `null` se não for um número de 0,000001 a 1.000.000. */
export function lerNumero(texto: string): number | null {
  const t = texto.trim().replace(',', '.')
  if (!/^\d*\.?\d+$/.test(t)) return null
  const n = Number(t)
  return n >= 1e-6 && n <= 1e6 ? n : null
}

const quantosFios = (n: number) => (n === 1 ? '1 fio' : `${n} fios`)

/** `null` se só fios saíram: isso já se vê na bancada. */
export function resumirExclusao(antes: Projeto, depois: Projeto): string | null {
  const pecas = antes.pecas.filter((x) => !depois.pecas.includes(x))
  if (pecas.length === 0) return null
  const fios = antes.fios.length - depois.fios.length
  const nome = pecas.length === 1 ? `Excluído: ${pecas[0]!.nome}` : `Excluídas: ${pecas.length} peças`
  return fios > 0 ? `${nome}, com ${quantosFios(fios)}` : nome
}

/** `null` se a troca não soltou nenhum fio. */
export function resumirFiosSoltos(antes: Projeto, depois: Projeto, oque = 'Push-pull'): string | null {
  const fios = antes.fios.length - depois.fios.length
  return fios > 0 ? `${oque} retirado, com ${quantosFios(fios)}` : null
}
