import type { CorDeFio } from '../projeto/esquema.ts'

/** Cores de fio reais. O verde é escuro: o verde vivo é só da bobina ativa. */
export const TINTA: Record<CorDeFio, string> = {
  vermelho: '#b9382c',
  preto: '#20241f',
  branco: '#fffdf4',
  verde: '#2b5e46',
  azul: '#2c5fa8',
  amarelo: '#e0b63a',
  cinza: '#969e9a',
}
