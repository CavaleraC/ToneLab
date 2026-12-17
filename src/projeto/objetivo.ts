import { seletorDe, testar } from '../motor/testar.ts'
import type { Peca, Potenciometro, ResultadoTeste, Seletor } from '../motor/tipos.ts'
import { circuitoDe, estadoValido, type Projeto } from './esquema.ts'
import { contarAtivas } from './textos.ts'

export const ehPushPull = (x: Peca): boolean =>
  x.tipo === 'potenciometro' ? !!x.pushPull : x.tipo === 'chave' && x.formato === 'push-pull'

/** Push-pull ou mini toggle: muda a ligação, mas não escolhe os captadores. */
export const ehAuxiliar = (x: Peca): boolean => ehPushPull(x) || (x.tipo === 'chave' && x.formato === 'mini')

/** A primeira chave que não seja auxiliar comanda a barra de posições e o objetivo. Sem ela, a primeira auxiliar. */
export function chavePrincipal(p: Pick<Projeto, 'pecas'>): Seletor | undefined {
  const peca = p.pecas.find((x) => x.tipo === 'chave' && !ehAuxiliar(x)) ?? p.pecas.find(ehAuxiliar)
  return peca && seletorDe(peca)
}

/** O que a barra de baixo compara: as posições da chave ou, sem chave, os volumes. */
export interface Comando {
  /** A quem o objetivo pertence: o id da chave, ou um nome que nenhuma peça pode ter. */
  id: string
  linhas: { rotulo: string; chaves: Record<string, number>; giros: Record<string, number> }[]
  /** Quem muda as linhas. Sem chave e sem dois volumes, há uma linha só e nada a mudar. */
  por: 'chave' | 'volumes' | 'nada'
}

export function comandoDe(p: Pick<Projeto, 'pecas'>): Comando {
  const chave = chavePrincipal(p)
  if (chave) {
    return {
      id: chave.id,
      por: 'chave',
      linhas: chave.posicoes.map((_, i) => ({ rotulo: `${i + 1}`, chaves: { [chave.id]: i + 1 }, giros: {} })),
    }
  }
  const volumes = p.pecas.filter((x): x is Potenciometro => x.tipo === 'potenciometro' && x.funcao === 'volume')
  if (volumes.length < 2) return { id: ':unica', por: 'nada', linhas: [{ rotulo: '', chaves: {}, giros: {} }] }
  const abertos = (quais: Potenciometro[]) => Object.fromEntries(volumes.map((v) => [v.id, quais.includes(v) ? 1 : 0]))
  return {
    // Com os ids: se um volume entra ou sai, as linhas mudam e o objetivo antigo deixa de valer.
    id: `:volumes ${volumes.map((v) => v.id).join(' ')}`,
    por: 'volumes',
    linhas: [
      { rotulo: volumes.length === 2 ? 'Os dois volumes' : 'Todos os volumes', chaves: {}, giros: abertos(volumes) },
      ...volumes.map((v) => ({ rotulo: `Só ${v.nome}`, chaves: {}, giros: abertos([v]) })),
    ],
  }
}

export interface LinhaPosicao {
  numero: number
  resultado: ResultadoTeste
  /** `null` se não há objetivo para a posição. Lista vazia = bateu. */
  faltas: string[] | null
}

/** Testa cada linha do comando com volume e tone no 10, salvo os volumes que a linha fecha. Botões `outro` ficam onde estão. */
export function testarPosicoes(p: Projeto): LinhaPosicao[] {
  const comando = comandoDe(p)
  const circuito = circuitoDe(p)
  const { chaves: outras, giros: todos } = estadoValido(p)
  const giros = Object.fromEntries(
    p.pecas.flatMap((x) =>
      x.tipo === 'potenciometro' && x.funcao === 'outro' && todos[x.id] !== undefined ? [[x.id, todos[x.id]!]] : [],
    ),
  )
  // O objetivo descreve a guitarra com os push-pulls abaixados e os mini toggles na posição 1.
  const puxado = p.pecas.some((x) => ehAuxiliar(x) && x.id !== comando.id && (outras[x.id] ?? 1) !== 1)
  return comando.linhas.map((l, i) => {
    const resultado = testar(circuito, { chaves: { ...outras, ...l.chaves }, giros: { ...giros, ...l.giros } })
    const desejado = !puxado && p.objetivo?.chave === comando.id ? p.objetivo.linhas[i] : undefined
    return { numero: i + 1, resultado, faltas: desejado ? comparar(p, resultado, desejado) : null }
  })
}

/** A ligação faz tudo o que o objetivo pede, sem nenhum aviso? `null` se não há objetivo para comparar. */
export function tudoCerto(linhas: LinhaPosicao[]): boolean | null {
  const pedidas = linhas.filter((l) => l.faltas)
  if (pedidas.length === 0) return null
  return (
    pedidas.every((l) => l.faltas!.length === 0) &&
    linhas.every((l) => l.resultado.diagnosticos.every((d) => d.gravidade === 'info'))
  )
}

function comparar(p: Projeto, r: ResultadoTeste, desejado: Record<string, number>): string[] | null {
  const tem = contarAtivas(r.bobinas)
  const faltas: string[] = []
  let querAlgo = false
  for (const c of p.pecas) {
    if (c.tipo !== 'captador') continue
    const quer = desejado[c.id] ?? 0
    const ha = tem.get(c.id) ?? 0
    if (quer > 0) querAlgo = true
    if (quer === ha) continue
    if (quer === 0) faltas.push(`${c.nome} não deveria soar`)
    else if (ha === 0) faltas.push(`${c.nome} não chega`)
    else faltas.push(ha < quer ? `${c.nome} só com uma bobina` : `${c.nome} com as duas bobinas`)
  }
  // Linha toda muda não é um pedido: ainda não foi preenchida, ou o captador saiu.
  if (!querAlgo) return null
  if (r.diagnosticos.some((d) => d.codigo === 'fora-de-fase')) faltas.push('Fora de fase')
  if (faltas.length === 0 && r.diagnosticos.some((d) => d.gravidade === 'erro')) {
    faltas.push('Há um erro na ligação')
  }
  return faltas
}
