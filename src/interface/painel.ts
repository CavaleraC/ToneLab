import { create } from 'zustand'
import type { Projeto } from '../projeto/esquema.ts'
import { comCordas, INSTRUMENTOS, instrumentoDe, type Instrumento } from '../projeto/formatos.ts'
import type { Peca } from '../motor/tipos.ts'

interface Painel {
  instrumento: Instrumento
  /** Uma escolha para cada instrumento: a da guitarra não mexe na do baixo nem na do violão. */
  cordas: Record<Instrumento, number>
}

/** Escolhas da lista de peças. Só valem para a próxima peça, nunca para as da bancada. */
export const usePainel = create<Painel>(() => ({
  instrumento: 'guitarra',
  cordas: { guitarra: INSTRUMENTOS.guitarra.padrao, baixo: INSTRUMENTOS.baixo.padrao, violao: INSTRUMENTOS.violao.padrao },
}))

export const escolherInstrumento = (instrumento: Instrumento) => usePainel.setState({ instrumento })
export const escolherCordas = (n: number) =>
  usePainel.setState((s) => ({ cordas: { ...s.cordas, [s.instrumento]: n } }))

/** Ao abrir um projeto, a lista mostra os captadores do instrumento dele. */
export function acompanhar(p: Projeto) {
  const instrumento = instrumentoDe(p)
  if (instrumento) escolherInstrumento(instrumento)
}

export const cordasDoPainel = (s: Painel) => s.cordas[s.instrumento]

/** A peça nova, com as cordas escolhidas na lista. */
export const comoNoPainel = (peca: Peca): Peca => comCordas(peca, cordasDoPainel(usePainel.getState()))
