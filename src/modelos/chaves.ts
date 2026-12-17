import type { Chave, Origem, Potenciometro } from '../motor/tipos.ts'

/**
 * Convenção dos terminais: letra do polo + número. O 0 é o comum do polo.
 * Só o push-pull tem datasheet (docs/fontes.md): nas outras, a origem diz de onde
 * os contatos foram deduzidos.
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

const superSwitch: Origem = {
  selo: 'Aproximado',
  fonte: 'Contatos e ordem dos pinos pelo diagrama do Guitar Wiring Blog. Confira na sua chave com o multímetro',
}

/** 4 polos. Cada posição une o comum a um só terminal: somar captadores depende dos fios. */
export const superSwitch5 = (id: string, nome = 'Chave') =>
  chaveDeContatos({ id, nome, formato: 'super', origem: superSwitch }, ['A', 'B', 'C', 'D'], 5, [[1], [2], [3], [4], [5]])

const ck: Origem = {
  selo: 'Aproximado',
  fonte: 'Tabela da C&K 7201, por resumo de busca: comum no meio, em cada polo. Confira na sua peça qual lado fecha em cada posição',
}

/** DPDT on-on: dois polos, sempre ligados a um lado ou ao outro. */
export const miniToggle = (id: string, nome = 'Mini toggle') =>
  chaveDeContatos({ id, nome, formato: 'mini', origem: ck }, ['A', 'B'], 2, [[1], [2]])

const bourns: Origem = {
  selo: 'Fabricante',
  fonte: 'Datasheet Bourns PDB183-GTR: comum no meio, em cada polo. Confira na sua peça qual lado fecha abaixado',
}

/** Parte push-pull de um potenciômetro: dois polos. 1 = abaixado, 2 = puxado. */
export function pushPull(): NonNullable<Potenciometro['pushPull']> {
  const { terminais, posicoes } = chaveDeContatos({ id: '', nome: '' }, ['A', 'B'], 2, [[1], [2]], ['Abaixado', 'Puxado'])
  return { terminais, posicoes, origem: bourns }
}
