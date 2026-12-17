import type { Capacitor } from '../motor/tipos.ts'
import type { CorDeCapacitor, CorDeFio } from '../projeto/esquema.ts'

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

/** Corpo do capacitor e o texto que se lê sobre ele. */
export const CAPACITOR: Record<CorDeCapacitor, { corpo: string; texto: string }> = {
  laranja: { corpo: '#e08a3c', texto: '#1f2b27' },
  azul: { corpo: '#2c5fa8', texto: '#f8faf7' },
  branco: { corpo: '#fffdf4', texto: '#1f2b27' },
  verde: { corpo: '#2b5e46', texto: '#f8faf7' },
  vermelho: { corpo: '#b9382c', texto: '#f8faf7' },
  amarelo: { corpo: '#e0b63a', texto: '#1f2b27' },
  preto: { corpo: '#20241f', texto: '#f8faf7' },
}

/** A escolhida, ou a padrão do tipo. Sem tipo nem cor, o marfim de antes. */
export function corDoCapacitor(c: Capacitor): CorDeCapacitor | undefined {
  if (c.cor && c.cor in CAPACITOR) return c.cor as CorDeCapacitor
  return c.dieletrico && ({ ceramico: 'laranja', 'papel-oleo': 'azul' } as const)[c.dieletrico]
}
