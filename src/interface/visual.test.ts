import { describe, expect, it } from 'vitest'
import { catalogo, captadorDoCatalogo } from '../catalogo/pecas.ts'
import { MODELOS } from '../modelos/projetos.ts'
import { testar } from '../motor/testar.ts'
import type { Captador } from '../motor/tipos.ts'
import { circuitoDe, type Projeto } from '../projeto/esquema.ts'
import { testarPosicoes } from '../projeto/objetivo.ts'
import { descreverAtivas } from '../projeto/textos.ts'
import { identificar } from './identificar.ts'

const modelo = (nome: string): Projeto => MODELOS.find((m) => m.nome === nome)!.criar()
const com = (p: Projeto, giros: Record<string, number>, chaves: Record<string, number> = {}) => testar(circuitoDe(p), { giros, chaves })
const nivel = (p: Projeto, giros: Record<string, number>, id: string) => com(p, giros).bobinas.find((b) => b.captador === id)!.nivel

describe('nível do sinal', () => {
  it('cai aos poucos com o volume e chega a zero', () => {
    const p = modelo('Jazz Bass')
    const niveis = [1, 0.8, 0.6, 0.4, 0.2, 0.1, 0.05, 0].map((g) => nivel(p, { 'volume-ponte': g }, 'ponte'))
    expect(niveis[0]).toBe(1)
    expect(niveis.at(-1)).toBe(0)
    niveis.slice(1).forEach((n, i) => expect(n).toBeLessThan(niveis[i]!))
    expect(niveis.at(-2)).toBeGreaterThan(0)
  })

  it('o tone não apaga a cor, e o outro captador quase não muda', () => {
    const p = modelo('Jazz Bass')
    expect(nivel(p, { tone: 0 }, 'ponte')).toBe(1)
    expect(nivel(p, { 'volume-ponte': 0 }, 'braco')).toBeGreaterThan(0.8)
  })

  it('vai de 0 a 1, e é 0 no que a chave desliga, em todos os modelos', () => {
    for (const m of MODELOS) {
      for (const { resultado } of testarPosicoes(m.criar())) {
        for (const b of resultado.bobinas) expect(b.nivel, m.nome).toBe(b.situacao === 'ativa' ? 1 : 0)
      }
    }
  })
})

describe('série e paralelo', () => {
  it('o Music Man muda com o mini toggle, também com o volume no zero', () => {
    const p = modelo('Music Man passivo')
    expect(testarPosicoes(p).map((l) => descreverAtivas(p.pecas, l.resultado.bobinas, l.resultado.unioes))).toEqual([
      'Captador (paralelo)',
      'Captador (série)',
    ])
    expect(Object.values(com(p, { volume: 0 }).unioes)).toEqual(['paralelo'])
  })

  it('uma bobina só não tem união', () => {
    const p = modelo('Ibanez HSH')
    for (const { resultado: r } of testarPosicoes(p)) {
      for (const id of ['ponte', 'braco']) {
        const n = r.bobinas.filter((b) => b.captador === id && b.situacao === 'ativa').length
        expect(r.unioes[id] !== undefined).toBe(n === 2)
      }
    }
  })
})

describe('identificar', () => {
  it('diz o que é cada peça do catálogo, sem usar o nome dado a ela', () => {
    for (const i of catalogo) {
      const { tipo, variacao } = identificar(i.criar('x', 'Nome qualquer'))
      expect(tipo && variacao, i.chave).toBeTruthy()
      expect(`${tipo} ${variacao}`).not.toMatch(/Nome qualquer|undefined|NaN/)
    }
    const do_ = (chave: string) => identificar(catalogo.find((i) => i.chave === chave)!.criar('x', 'y'))
    expect(do_('mini-toggle')).toEqual({ tipo: 'Mini toggle on-on', variacao: '2 posições, 2 polos, 6 terminais' })
    expect(do_('blade5').tipo).toBe('Chave seletora de lâmina')
  })

  it('acha o modelo em projeto antigo, que não o guardava', () => {
    const c: Captador = captadorDoCatalogo('Seymour Duncan SJB-1, ponte', 'x', 'y')
    const { modelo: _, ...antigo } = c
    expect(identificar(antigo)).toEqual(identificar(c))
  })
})
