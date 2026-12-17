import { describe, expect, it } from 'vitest'
import { projetoHsh, projetoPushPull } from '../modelos/projetos.ts'
import { mudarPushPull, remover } from './editar.ts'
import { testarPosicoes, tudoCerto } from './objetivo.ts'
import { resumirExclusao, resumirFiosSoltos } from './textos.ts'

describe('avisos', () => {
  it('a exclusão conta as peças e os fios que foram junto', () => {
    const p = projetoHsh()
    expect(resumirExclusao(p, remover(p, ['meio'], []))).toBe('Excluído: Meio, com 2 fios')
    expect(resumirExclusao(p, remover(p, ['meio', 'jack'], []))).toMatch(/^Excluídas: 2 peças, com \d+ fios$/)
    expect(resumirExclusao(p, remover(p, [], [p.fios[0]!.id]))).toBeNull()
  })

  it('tirar o push-pull só avisa se soltar fios', () => {
    const p = projetoPushPull()
    const sem = mudarPushPull(p, 'volume', undefined)
    expect(resumirFiosSoltos(p, sem)).toMatch(/^Push-pull retirado, com \d+ fios?$/)
    expect(resumirFiosSoltos(sem, sem)).toBeNull()
  })

  it('tudo certo só quando todas as posições pedidas batem', () => {
    const p = projetoHsh()
    expect(tudoCerto(testarPosicoes(p))).toBe(true)
    const solto = p.fios.find((f) => f.de === 'meio.a.mais' || f.para === 'meio.a.mais')!
    expect(tudoCerto(testarPosicoes(remover(p, [], [solto.id])))).toBe(false)
    expect(tudoCerto(testarPosicoes({ ...p, objetivo: null }))).toBeNull()
  })
})
