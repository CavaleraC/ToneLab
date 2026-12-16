import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { testar } from '../motor/testar.ts'
import type { ResultadoTeste, Seletor } from '../motor/tipos.ts'
import { circuitoDe, estadoValido } from '../projeto/esquema.ts'
import { useLoja } from '../projeto/loja.ts'
import { chavePrincipal, testarPosicoes, type LinhaPosicao } from '../projeto/objetivo.ts'

interface Teste {
  /** `null` enquanto não há jack e ao menos um fio: ainda não existe o que medir. */
  resultado: ResultadoTeste | null
  linhas: LinhaPosicao[]
  principal: Seletor | undefined
  /** Peças, bobinas e terminais com problema, para destacar no desenho. */
  alvos: Set<string>
  ativas: Set<string>
}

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
      principal: chavePrincipal({ pecas }),
      alvos: new Set(resultado?.diagnosticos.flatMap((d) => (d.gravidade === 'info' ? [] : d.alvos))),
      ativas: new Set(
        resultado?.bobinas.filter((b) => b.situacao === 'ativa').map((b) => `${b.captador}.${b.bobina}`),
      ),
    }),
    [resultado, linhas, pecas],
  )
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>
}

export function useTeste(): Teste {
  const t = useContext(Contexto)
  if (!t) throw new Error('useTeste fora do ProvedorDeTeste')
  return t
}
