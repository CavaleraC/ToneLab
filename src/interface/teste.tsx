import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { toast } from 'sonner'
import { testar } from '../motor/testar.ts'
import type { ResultadoTeste } from '../motor/tipos.ts'
import { circuitoDe, estadoValido } from '../projeto/esquema.ts'
import { useLoja } from '../projeto/loja.ts'
import { comandoDe, testarPosicoes, tudoCerto, type Comando, type LinhaPosicao } from '../projeto/objetivo.ts'

interface Teste {
  /** `null` enquanto não há jack e ao menos um fio: ainda não existe o que medir. */
  resultado: ResultadoTeste | null
  linhas: LinhaPosicao[]
  comando: Comando
  /** Peças, bobinas e terminais com problema, para destacar no desenho. */
  alvos: Set<string>
  /** Brilho de cada `captador.bobina`, de 0 a 1. */
  brilhos: Map<string, number>
}

/** Queda em que a cor some. O ouvido percebe o volume em decibéis, e a cor segue o mesmo caminho. */
const QUEDA = 50
const brilho = (nivel: number) => (nivel > 0 ? Math.max(0, 1 + (20 * Math.log10(nivel)) / QUEDA) : 0)

const Contexto = createContext<Teste | null>(null)

export function ProvedorDeTeste({ children }: { children: ReactNode }) {
  const projeto = useLoja((s) => s.projeto)
  const { pecas, fios, estado, objetivo } = projeto

  const pronto = fios.length > 0 && pecas.some((p) => p.tipo === 'jack')
  const resultado = useMemo(
    () => (pronto ? testar(circuitoDe({ pecas, fios }), estadoValido({ pecas, estado })) : null),
    [pronto, pecas, fios, estado],
  )
  // Volume e tone não entram na tabela: girá-los não deve refazer a conta.
  const girosOutros = pecas
    .map((p) => (p.tipo === 'potenciometro' && p.funcao === 'outro' ? estado.giros[p.id] : ''))
    .join()
  const linhas = useMemo(
    () => (pronto ? testarPosicoes(projeto) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [pronto, pecas, fios, objetivo, estado.chaves, girosOutros],
  )

  const valor = useMemo<Teste>(
    () => ({
      resultado,
      linhas,
      comando: comandoDe({ pecas }),
      alvos: new Set(resultado?.diagnosticos.flatMap((d) => (d.gravidade === 'info' ? [] : d.alvos))),
      brilhos: new Map(resultado?.bobinas.map((b) => [`${b.captador}.${b.bobina}`, brilho(b.nivel)])),
    }),
    [resultado, linhas, pecas],
  )
  useAvisoDeTudoCerto(linhas)
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

/** Avisa uma vez quando uma edição completa o objetivo. Abrir, desfazer e mudar o objetivo não contam. */
function useAvisoDeTudoCerto(linhas: LinhaPosicao[]) {
  const antes = useRef<{ certo: boolean; documento: number; objetivo: unknown } | null>(null)
  const avisado = useRef<{ pecas: unknown; fios: unknown } | null>(null)
  useEffect(() => {
    const { projeto, documento, futuro } = useLoja.getState()
    const { pecas, fios, objetivo } = projeto
    // Sem nada ligado ainda, a guitarra está incompleta.
    const certo = linhas.length === 0 ? false : tudoCerto(linhas)
    if (certo === null) return
    const a = antes.current
    antes.current = { certo, documento, objetivo }
    if (!certo) return
    const mesma = avisado.current?.pecas === pecas && avisado.current.fios === fios
    avisado.current = { pecas, fios }
    if (!a || a.certo || mesma || a.documento !== documento || a.objetivo !== objetivo || futuro.length > 0) return
    toast.success(
      linhas.length === 1 ? 'Tudo certo: a ligação funciona' : linhas.every((l) => l.faltas) ? `Tudo certo: as ${linhas.length} posições funcionam` : 'Tudo certo: as posições do objetivo funcionam',
    )
  }, [linhas])
}

export function useTeste(): Teste {
  const t = useContext(Contexto)
  if (!t) throw new Error('useTeste fora do ProvedorDeTeste')
  return t
}
