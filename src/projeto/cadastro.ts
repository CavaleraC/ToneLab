import { z } from 'zod'
import type { Captador, Origem } from '../motor/tipos.ts'
import { CORES_DE_FIO, dadosDoAtivo } from './esquema.ts'
import { ehPiezo, marcasDoFormato, nomesDasBobinas, pecaDoAtivo, temDuasBobinas, TODOS_OS_FORMATOS } from './formatos.ts'
import { criarLista } from './lista.ts'

/** Captadores cadastrados pela pessoa. Ficam no navegador; o projeto leva uma cópia. */

export const FONTES = {
  multimetro: 'Multímetro',
  embalagem: 'Embalagem',
  site: 'Site do fabricante',
  copia: 'Copiado do catálogo',
} as const
export type Fonte = keyof typeof FONTES

const positivo = z.number().min(1e-18).max(1e12)

const captadorProprio = z
  .object({
    id: z.string().min(1),
    nome: z.string().trim().min(1),
    marca: z.string().optional(),
    formato: z.enum(TODOS_OS_FORMATOS),
    /** Duas bobinas com dois fios: já vêm unidas por dentro e não há split. */
    condutores: z.literal(2).optional(),
    /** Só com dois fios. Ausente: em série. */
    internas: z.literal('paralelo').optional(),
    /** Ohms. Um valor = total. Dois = cada bobina, só para quem tem duas. Vazio no piezo e no ativo. */
    resistencias: z.array(positivo).max(2),
    /** Tem amplificador dentro e precisa de bateria. */
    ativo: dadosDoAtivo.optional(),
    fonte: z.enum(['multimetro', 'embalagem', 'site', 'copia']),
    /** Origem dos valores quando `fonte` é `copia`. */
    copiadoDe: z.string().optional(),
    polaridadeInvertida: z.boolean().optional(),
    /** Henries e farads, do captador inteiro. Ausente = não informado. O piezo exige a capacitância. */
    indutancia: positivo.optional(),
    capacitancia: positivo.optional(),
    cores: z.record(z.string(), z.enum(CORES_DE_FIO)).optional(),
    observacao: z.string().optional(),
  })
  .refine((c) => !c.ativo || (!ehPiezo(c.formato) && c.resistencias.length === 0 && !c.condutores && c.indutancia === undefined && c.capacitancia === undefined), {
    message: 'O captador ativo não tem resistência, indutância nem capacitância.',
  })
  .refine((c) => c.ativo || (ehPiezo(c.formato) ? c.resistencias.length === 0 && c.capacitancia !== undefined : c.resistencias.length > 0), {
    message: 'O piezo pede a capacitância; os outros captadores, a resistência.',
  })
  .refine((c) => c.ativo || temDuasBobinas(c.formato) || ehPiezo(c.formato) || (c.resistencias.length === 1 && !c.condutores), {
    message: 'Este formato tem só uma bobina.',
  })
  .refine((c) => !c.internas || c.condutores === 2, { message: 'Bobinas em paralelo por dentro pedem dois fios.' })
export type CaptadorProprio = z.infer<typeof captadorProprio>

/** Peça completa e independente do cadastro. */
export function criarProprio(c: CaptadorProprio, id: string, nome: string): Captador {
  const daPessoa: Origem = {
    selo: 'Seu',
    fonte: c.fonte === 'copia' && c.copiadoDe ? `${FONTES.copia}: ${c.copiadoDe}` : FONTES[c.fonte],
  }
  const comuns = {
    tipo: 'captador' as const,
    id,
    nome,
    modelo: c.nome,
    ...(c.marca && { marca: c.marca }),
    ...(!c.ativo && marcasDoFormato(c.formato)),
    ...(c.polaridadeInvertida && { polaridadeInvertida: true }),
    ...(c.cores && Object.keys(c.cores).length > 0 && { cores: c.cores }),
    ...(c.observacao && { observacao: c.observacao }),
  }
  if (c.ativo) {
    return { ...comuns, ...pecaDoAtivo(c.formato, c.ativo), origem: { ...daPessoa, fonte: `${c.nome}. ${daPessoa.fonte}` } }
  }
  const nomes = nomesDasBobinas(c.formato)
  if (ehPiezo(c.formato)) {
    return {
      ...comuns,
      bobinas: [{ id: 'a', nome: nomes[0]!, capacitancia: c.capacitancia! }],
      origem: { ...daPessoa, fonte: `${c.nome}. ${daPessoa.fonte}` },
    }
  }
  const [primeira, segunda] = c.resistencias as [number, number?]
  const supostas = nomes.length > 1 && segunda === undefined
  // Em paralelo, o total medido é metade de cada bobina. Em série, o dobro.
  const cada = c.internas === 'paralelo' ? primeira * 2 : primeira / 2
  return {
    ...comuns,
    bobinas: nomes.map((n, i) => ({
      id: 'ab'[i]!,
      nome: n,
      resistencia: supostas ? cada : i === 0 ? primeira : segunda!,
    })),
    origem: { ...daPessoa, fonte: `${c.nome}. ${daPessoa.fonte}${supostas ? '. Bobinas supostas iguais' : ''}` },
    ...(c.condutores && { condutores: c.condutores }),
    ...(c.internas && { internas: c.internas }),
    ...(c.indutancia !== undefined && { indutancia: { valor: c.indutancia, origem: daPessoa } }),
    ...(c.capacitancia !== undefined && { capacitancia: { valor: c.capacitancia, origem: daPessoa } }),
  }
}

const lista = criarLista<CaptadorProprio>('captadores', captadorProprio)
export const useCadastro = lista.usar
export const gravarCadastro = lista.gravar
export const lerCadastro = lista.ler
