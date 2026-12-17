import { create } from 'zustand'
import { arrumarAntigo } from '../interface/medidas.ts'
import { projetoHsh } from '../modelos/projetos.ts'
import { ErroDeArquivo, estadoValido, gravarProjeto, lerProjeto, type Projeto } from './esquema.ts'

const LIMITE = 200
const CHAVE_LOCAL = 'tonelab.projeto'
const CHAVE_RECUPERACAO = 'tonelab.projeto.com-defeito'
const CHAVE_ANTERIOR = 'tonelab.projeto.anterior'

interface Passo {
  projeto: Projeto
  documento: number
}

interface Loja {
  projeto: Projeto
  /** Muda a cada projeto aberto. Desfazer volta ao número antigo, e ao arquivo dele. */
  documento: number
  passado: Passo[]
  futuro: Passo[]
  /** Há mudança que ainda não foi para um arquivo. */
  alterado: boolean
  /** Edições seguidas com o mesmo `grupo` viram um só passo de desfazer. */
  editar: (fn: (p: Projeto) => Projeto, grupo?: string) => void
  /** Troca o projeto inteiro e devolve o número do documento. Também pode ser desfeito. */
  carregar: (p: Projeto, alterado?: boolean) => number
  desfazer: () => void
  refazer: () => void
  marcarSalvo: (salvo: Projeto) => void
  /** Chave e giro são operação, não edição: ficam fora do desfazer. */
  posicionar: (chave: string, posicao: number) => void
  girar: (pot: string, giro: number) => void
  /** Põe a chave e os volumes como pede uma linha da barra de baixo. */
  aplicar: (linha: Projeto['estado']) => void
}

let ultimoGrupo: string | undefined
let documentos = 0
const passo = (s: Loja): Passo => ({ projeto: s.projeto, documento: s.documento })

/** Volta o desenho, mas deixa chaves e botões onde a pessoa os pôs. */
function comEstado(p: Projeto, atual: Projeto): Projeto {
  const estado = {
    chaves: { ...p.estado.chaves, ...atual.estado.chaves },
    giros: { ...p.estado.giros, ...atual.estado.giros },
  }
  return { ...p, estado: estadoValido({ pecas: p.pecas, estado }) }
}

/** Mesmo conteúdo de arquivo, sem contar chaves e giros. */
const mesmoDesenho = (a: Projeto, b: Projeto) =>
  a.nome === b.nome &&
  a.pecas === b.pecas &&
  a.fios === b.fios &&
  a.posicoes === b.posicoes &&
  a.objetivo === b.objetivo

export const useLoja = create<Loja>((set) => ({
  projeto: projetoHsh(),
  documento: 0,
  passado: [],
  futuro: [],
  alterado: false,
  editar: (fn, grupo) =>
    set((s) => {
      const projeto = fn(s.projeto)
      if (projeto === s.projeto) return s
      const junta = grupo !== undefined && grupo === ultimoGrupo && s.futuro.length === 0 && s.passado.length > 0
      ultimoGrupo = grupo
      return {
        projeto,
        alterado: true,
        futuro: [],
        passado: junta ? s.passado : [...s.passado, passo(s)].slice(-LIMITE),
      }
    }),
  carregar: (recebido, alterado = false) => {
    const projeto = arrumarAntigo(recebido)
    const documento = ++documentos
    ultimoGrupo = undefined
    set((s) => {
      if (s.alterado) guardarAnterior(s.projeto)
      return { projeto, documento, alterado, futuro: [], passado: [...s.passado, passo(s)].slice(-LIMITE) }
    })
    return documento
  },
  desfazer: () =>
    set((s) => {
      const anterior = s.passado.at(-1)
      if (!anterior) return s
      ultimoGrupo = undefined
      return {
        projeto: comEstado(anterior.projeto, s.projeto),
        documento: anterior.documento,
        alterado: true,
        passado: s.passado.slice(0, -1),
        futuro: [...s.futuro, passo(s)],
      }
    }),
  refazer: () =>
    set((s) => {
      const proximo = s.futuro.at(-1)
      if (!proximo) return s
      ultimoGrupo = undefined
      return {
        projeto: comEstado(proximo.projeto, s.projeto),
        documento: proximo.documento,
        alterado: true,
        futuro: s.futuro.slice(0, -1),
        passado: [...s.passado, passo(s)],
      }
    }),
  marcarSalvo: (salvo) => set((s) => (mesmoDesenho(s.projeto, salvo) ? { alterado: false } : s)),
  posicionar: (chave, posicao) =>
    set(({ projeto: p }) => ({
      projeto: { ...p, estado: { ...p.estado, chaves: { ...p.estado.chaves, [chave]: posicao } } },
    })),
  girar: (pot, giro) =>
    set(({ projeto: p }) => ({
      projeto: {
        ...p,
        estado: { ...p.estado, giros: { ...p.estado.giros, [pot]: Math.min(1, Math.max(0, giro)) } },
      },
    })),
  aplicar: ({ chaves, giros }) =>
    set(({ projeto: p }) => ({
      projeto: {
        ...p,
        estado: { chaves: { ...p.estado.chaves, ...chaves }, giros: { ...p.estado.giros, ...giros } },
      },
    })),
}))

/** O trabalho não salvo que foi trocado por outro projeto, mesmo após recarregar a página. */
function guardarAnterior(p: Projeto) {
  try {
    localStorage.setItem(CHAVE_ANTERIOR, gravarProjeto(p))
  } catch {
    // Sem espaço ou sem armazenamento (testes): ainda resta o desfazer.
  }
}

export function lerAnterior(): Projeto | null {
  try {
    const texto = localStorage.getItem(CHAVE_ANTERIOR)
    return texto ? lerProjeto(texto) : null
  } catch {
    return null
  }
}

export interface Avisos {
  /** O navegador recusou a gravação. */
  aoFalhar: () => void
  /** Outra aba gravou: esta parou, para não apagar o trabalho da outra. */
  aoPerderVez: (retomar: () => void) => void
}

/**
 * Salvamento automático no navegador. Se o que estava salvo não puder ser lido,
 * devolve o motivo e o conteúdo original, que também fica guardado à parte.
 */
export function iniciarSalvamentoAutomatico(avisos: Avisos): { motivo: string; copia: string } | null {
  let problema: { motivo: string; copia: string } | null = null
  let salvo: string | null = null
  try {
    salvo = localStorage.getItem(CHAVE_LOCAL)
    if (salvo) {
      const { projeto, alterado } = JSON.parse(salvo) as { projeto: unknown; alterado: unknown }
      useLoja.setState({ projeto: arrumarAntigo(lerProjeto(JSON.stringify(projeto))), alterado: alterado !== false })
    }
  } catch (e) {
    problema = {
      motivo: e instanceof ErroDeArquivo ? e.message : 'O projeto salvo no navegador não pôde ser lido.',
      copia: salvo ?? '',
    }
    try {
      localStorage.setItem(CHAVE_RECUPERACAO, problema.copia)
    } catch {
      // Sem espaço: a cópia ainda vai para a tela, para ser baixada.
    }
  }

  let espera: ReturnType<typeof setTimeout> | undefined
  let falhou = false
  let parada = false
  const gravar = () => {
    clearTimeout(espera)
    espera = undefined
    const { projeto, alterado } = useLoja.getState()
    try {
      localStorage.setItem(CHAVE_LOCAL, `{"alterado":${alterado},"projeto":${gravarProjeto(projeto)}}`)
      falhou = false
    } catch {
      if (!falhou) avisos.aoFalhar()
      falhou = true
    }
  }
  useLoja.subscribe(() => {
    if (parada) return
    clearTimeout(espera)
    espera = setTimeout(gravar, 300)
  })
  // Só dispara quando a gravação vem de outra aba.
  addEventListener('storage', (e) => {
    if (e.key !== CHAVE_LOCAL || e.newValue === null || parada) return
    parada = true
    clearTimeout(espera)
    espera = undefined
    avisos.aoPerderVez(() => {
      parada = false
      gravar()
    })
  })
  addEventListener('pagehide', () => {
    if (espera !== undefined) gravar()
  })
  return problema
}
