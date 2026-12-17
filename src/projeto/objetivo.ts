import { seletorDe, testar } from '../motor/testar.ts'
import type { Peca, ResultadoTeste, Seletor } from '../motor/tipos.ts'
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

export interface LinhaPosicao {
  numero: number
  resultado: ResultadoTeste
  /** `null` se não há objetivo para a posição. Lista vazia = bateu. */
  faltas: string[] | null
}

/** Testa cada posição com volume e tone no 10. Botões `outro` ficam onde estão. */
export function testarPosicoes(p: Projeto): LinhaPosicao[] {
  const principal = chavePrincipal(p)
  const circuito = circuitoDe(p)
  const { chaves: outras, giros: todos } = estadoValido(p)
  const giros = Object.fromEntries(
    p.pecas.flatMap((x) =>
      x.tipo === 'potenciometro' && x.funcao === 'outro' && todos[x.id] !== undefined ? [[x.id, todos[x.id]!]] : [],
    ),
  )
  // O objetivo descreve a guitarra com os push-pulls abaixados e os mini toggles na posição 1.
  const puxado = p.pecas.some((x) => ehAuxiliar(x) && x.id !== principal?.id && (outras[x.id] ?? 1) !== 1)
  return Array.from({ length: principal?.posicoes.length ?? 1 }, (_, i) => {
    const resultado = testar(circuito, { chaves: principal ? { ...outras, [principal.id]: i + 1 } : {}, giros })
    const desejado = principal && !puxado && p.objetivo?.chave === principal.id ? p.objetivo.linhas[i] : undefined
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
