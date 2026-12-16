import { create } from 'zustand'

const CHAVE = 'tonelab.porTras'

function guardado(): boolean {
  try {
    return localStorage.getItem(CHAVE) === 'sim'
  } catch {
    return false
  }
}

/** Só a vista: nunca entra no projeto nem muda a ligação. */
export const useVista = create<{ porTras: boolean; virar: () => void }>((set) => ({
  porTras: guardado(),
  virar: () =>
    set((s) => {
      try {
        localStorage.setItem(CHAVE, s.porTras ? 'nao' : 'sim')
      } catch {
        // Sem armazenamento: vale só até recarregar.
      }
      return { porTras: !s.porTras }
    }),
}))
