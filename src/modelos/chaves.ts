import type { Chave, Origem } from '../motor/tipos.ts'

/**
 * Convenção dos terminais: letra do polo + número. O 0 é o comum do polo.
 * Sem datasheet para nenhuma delas (docs/fontes.md, Lacunas): a origem diz de
 * onde os contatos foram tirados.
 */
function chaveDeContatos(
  base: Pick<Chave, 'id' | 'nome' | 'formato' | 'origem'>,
  polos: string[],
  vias: number,
  fechados: number[][],
  nomes?: string[],
): Chave {
  return {
    tipo: 'chave',
    ...base,
    terminais: polos.flatMap((polo) => Array.from({ length: vias + 1 }, (_, n) => `${polo}${n}`)),
    posicoes: fechados.map((alvos, i) => ({
      nome: nomes?.[i] ?? String(i + 1),
      contatos: polos.flatMap((polo) => alvos.map((n): [string, string] => [`${polo}0`, `${polo}${n}`])),
    })),
  }
}

const dimarzio: Origem = {
  selo: 'Aproximado',
  fonte: 'Contatos deduzidos do diagrama HSH da DiMarzio. Confira a ordem dos pinos na sua chave',
}
const usoComum: Origem = {
  selo: 'Aproximado',
  fonte: 'Contatos pelo uso comum, sem datasheet. Confira na sua chave com o multímetro',
}

/** Posição 1 = ponte. */
export const blade5 = (id: string, nome = 'Chave') =>
  chaveDeContatos({ id, nome, formato: 'lamina', origem: dimarzio }, ['A', 'B'], 3, [[1], [1, 2], [2], [2, 3], [3]])

export const blade3 = (id: string, nome = 'Chave') =>
  chaveDeContatos({ id, nome, formato: 'lamina', origem: usoComum }, ['A', 'B'], 3, [[1], [2], [3]])

export const toggle3 = (id: string, nome = 'Toggle') =>
  chaveDeContatos({ id, nome, formato: 'toggle', origem: usoComum }, ['A'], 2, [[1], [1, 2], [2]])

/** Dois polos, duas posições. 1 = abaixado, 2 = puxado. O potenciômetro é uma peça à parte. */
export const pushPull = (id: string, nome = 'Push-pull') =>
  chaveDeContatos({ id, nome, formato: 'push-pull', origem: usoComum }, ['A', 'B'], 2, [[1], [2]], ['Abaixado', 'Puxado'])
