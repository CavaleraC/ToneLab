import { z } from 'zod'
import { terminaisDe } from '../motor/nos.ts'
import { validarPreamp } from '../motor/preamp.ts'
import { ErroDeCircuito, type ControleDePreamp, type Origem, type Preamp } from '../motor/tipos.ts'
import { camposDoPreamp } from './esquema.ts'
import { criarLista } from './lista.ts'

/** Preamps cadastrados pela pessoa. */

export const FONTES_DO_PREAMP = {
  manual: 'Manual',
  site: 'Site do fabricante',
  conferido: 'Conferido na peça',
  copia: 'Copiado do catálogo',
} as const
export type FonteDoPreamp = keyof typeof FONTES_DO_PREAMP

const preampProprio = z
  .object({
    id: z.string().min(1),
    nome: z.string().trim().min(1),
    ...camposDoPreamp,
    fonte: z.enum(['manual', 'site', 'conferido', 'copia']),
    /** Origem dos dados quando `fonte` é `copia`. */
    copiadoDe: z.string().optional(),
  })
  .refine(
    (p) => {
      try {
        validarPreamp(criarPreamp(p as PreampProprio, 'x', p.nome))
        return true
      } catch (e) {
        if (e instanceof ErroDeCircuito) return false
        throw e
      }
    },
    { message: 'Há um controle com fios inválidos.' },
  )
export type PreampProprio = Omit<Preamp, 'tipo' | 'modelo' | 'origem'> & { fonte: FonteDoPreamp; copiadoDe?: string }

/** Peça completa e independente do cadastro. */
export function criarPreamp({ fonte, copiadoDe, nome: modelo, ...p }: PreampProprio, id: string, nome: string): Preamp {
  const origem: Origem = {
    selo: 'Seu',
    fonte: `${modelo}. ${fonte === 'copia' && copiadoDe ? `${FONTES_DO_PREAMP.copia}: ${copiadoDe}` : FONTES_DO_PREAMP[fonte]}`,
  }
  return { tipo: 'preamp', ...p, id, nome, modelo, origem }
}

const lista = criarLista<PreampProprio>('preamps', preampProprio as unknown as z.ZodType<PreampProprio>)
export const usePreamps = lista.usar
export const gravarPreamps = lista.gravar
export const lerPreamps = lista.ler

/** Nome de cada fio do preamp, pelo endereço sem o id. Serve ao cadastro, à bancada e às mensagens. */
export function nomesDosFios(p: Pick<Preamp, 'entradas' | 'controles'>): Map<string, string> {
  const fixos: Record<string, string> = { entrada: 'Entrada', entrada1: 'Entrada 1', entrada2: 'Entrada 2', saida: 'Saída', terra: 'Terra', mais: '+' }
  const nomes = new Map<string, string>()
  for (const t of terminaisDe({ ...p, tipo: 'preamp', id: 'x', nome: '', tensoes: [], origem: { selo: 'Seu', fonte: '' } })) {
    const fio = t.slice(2)
    const [controle, ponta] = fio.split('.')
    const c = p.controles.find((x) => x.id === controle)
    nomes.set(fio, c ? `${c.nome} ${ponta}` : fixos[fio]!)
  }
  return nomes
}

export const PONTAS_DO_POT = { '123': ['1', '2', '3'], '12': ['1', '2'], '23': ['2', '3'], '13': ['1', '3'] } as const
export const PONTAS_DA_CHAVE = { '2': ['a1', 'a2'], '4': ['a1', 'a2', 'b1', 'b2'] } as const

/** "pot de 25 kΩ, 3 fios", "chave de 4 fios" ou "na placa". */
export function descreverControle(c: ControleDePreamp): string {
  if (c.tipo === 'placa') return 'na placa do preamp'
  if (c.tipo === 'chave') return `chave, ${c.fios.length} fios`
  const valor = c.resistencia === undefined ? '' : ` de ${(c.resistencia / 1000).toLocaleString('pt-BR')} kΩ`
  const curva = c.curva ? ` ${c.curva === 'linear' ? 'linear' : 'áudio'}` : ''
  return `potenciômetro${valor}${curva}, terminais ${c.fios.join(', ').replace(/, (\d)$/, ' e $1')}`
}
