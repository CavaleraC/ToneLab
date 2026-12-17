import { create } from 'zustand'

export type Ponta = 'vermelha' | 'preta'

interface Ohmimetro {
  ligado: boolean
  /** Terminal em que cada ponta encosta. Pode ter sumido do projeto: confira antes de medir. */
  pontas: Record<Ponta, string | null>
  /** A ponta que o clique em um pino move. Só muda quando a pessoa escolhe a outra. */
  escolhida: Ponta
  alternar: () => void
  desligar: () => void
  escolher: (ponta: Ponta) => void
  encostar: (terminal: string) => void
  /** Tira a ponta do pino e a deixa escolhida. */
  soltar: (ponta: Ponta) => void
}

/** Só a medição: nunca entra no projeto nem muda a ligação. */
export const useOhmimetro = create<Ohmimetro>((set) => ({
  ligado: false,
  pontas: { vermelha: null, preta: null },
  escolhida: 'vermelha',
  alternar: () => set((s) => ({ ligado: !s.ligado })),
  desligar: () => set({ ligado: false }),
  escolher: (escolhida) => set({ escolhida }),
  encostar: (terminal) => set((s) => ({ pontas: { ...s.pontas, [s.escolhida]: terminal } })),
  soltar: (ponta) => set((s) => ({ pontas: { ...s.pontas, [ponta]: null }, escolhida: ponta })),
}))
