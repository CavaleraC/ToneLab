import { create } from 'zustand'

export type Ponta = 'vermelha' | 'preta'

interface Ohmimetro {
  ligado: boolean
  /** Terminal em que cada ponta encosta. Pode ter sumido do projeto: confira antes de medir. */
  pontas: Record<Ponta, string | null>
  /** A próxima ponta a ser colocada. */
  vez: Ponta
  alternar: () => void
  desligar: () => void
  escolher: (ponta: Ponta) => void
  encostar: (terminal: string) => void
}

/** Só a medição: nunca entra no projeto nem muda a ligação. */
export const useOhmimetro = create<Ohmimetro>((set) => ({
  ligado: false,
  pontas: { vermelha: null, preta: null },
  vez: 'vermelha',
  alternar: () => set((s) => ({ ligado: !s.ligado })),
  desligar: () => set({ ligado: false }),
  escolher: (vez) => set({ vez }),
  encostar: (terminal) =>
    set((s) => ({
      pontas: { ...s.pontas, [s.vez]: terminal },
      vez: s.vez === 'vermelha' ? 'preta' : 'vermelha',
    })),
}))
