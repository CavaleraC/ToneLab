import { describe, expect, it } from 'vitest'
import { projetoHsh } from '../modelos/projetos.ts'
import { terminaisDe } from '../motor/testar.ts'
import { gravarProjeto, lerProjeto, type Projeto } from '../projeto/esquema.ts'
import { arrumarAntigo, lugarLivre, medidas, rotasDe } from './medidas.ts'
import type { Ponto } from './rotas.ts'

/** Trechos de fio que passam por cima do corpo de alguma peça, fora os próprios pinos. */
function cruzamentos(p: Projeto, rotas: Map<string, Ponto[]>): string[] {
  const ruins: string[] = []
  for (const [id, pontos] of rotas) {
    for (let i = 1; i < pontos.length; i++) {
      const [a, b] = [pontos[i - 1]!, pontos[i]!]
      for (const peca of p.pecas) {
        const { x, y } = p.posicoes[peca.id]!
        const { w, base } = medidas(peca)
        if (
          Math.max(a.x, b.x) > x && Math.min(a.x, b.x) < x + w &&
          Math.max(a.y, b.y) > y && Math.min(a.y, b.y) < y + base
        ) ruins.push(`${id} sobre ${peca.id}`)
      }
    }
  }
  return ruins
}
const sobrepostas = (p: Projeto) =>
  p.pecas.flatMap((a, i) =>
    p.pecas.slice(i + 1).filter((b) => {
      const [pa, pb, ma, mb] = [p.posicoes[a.id]!, p.posicoes[b.id]!, medidas(a), medidas(b)]
      return pa.x < pb.x + mb.w && pb.x < pa.x + ma.w && pa.y < pb.y + mb.h && pb.y < pa.y + ma.h
    }),
  )

describe('medidas', () => {
  it('todo terminal tem um pino dentro da peça, e por trás a ordem inverte', () => {
    for (const peca of projetoHsh().pecas) {
      const m = medidas(peca)
      expect(m.lugares.map((l) => l.terminal).sort()).toEqual(terminaisDe(peca).sort())
      for (const l of m.lugares) {
        expect(l.x).toBeGreaterThan(0)
        expect(l.x).toBeLessThan(m.w)
        expect(l.y).toBeLessThan(m.h)
      }
    }
    const ordem = (id: string, porTras: boolean) =>
      medidas(projetoHsh().pecas.find((p) => p.id === id)!, porTras)
        .lugares.sort((a, b) => a.x - b.x)
        .map((l) => l.rotulo)
        .join(' ')
    expect(ordem('volume', false)).toBe('1 2 3')
    expect(ordem('volume', true)).toBe('3 2 1')
    expect(ordem('chave', false)).toBe('A1 A2 A3 A0 B0 B1 B2 B3')
    expect(ordem('chave', true)).toBe('B3 B2 B1 B0 A0 A3 A2 A1')
  })
})

describe('rotas dos fios', () => {
  it('na HSH, nenhum fio passa por cima de uma peça', () => {
    const p = projetoHsh()
    for (const porTras of [false, true]) {
      const rotas = rotasDe(p, p.posicoes, porTras)
      expect(rotas.size).toBe(p.fios.length)
      expect(cruzamentos(p, rotas)).toEqual([])
      // Só linhas retas, e saindo do pino para baixo.
      for (const r of rotas.values()) {
        expect(r[1]!.x).toBe(r[0]!.x)
        expect(r[1]!.y).toBeGreaterThan(r[0]!.y)
        expect(r.slice(1).every((q, i) => q.x === r[i]!.x || q.y === r[i]!.y)).toBe(true)
      }
    }
  })
})

describe('projetos antigos', () => {
  const antigo = (): Projeto => {
    const { desenho: _, ...p } = projetoHsh()
    return {
      ...p,
      posicoes: {
        ponte: { x: 0, y: 0 }, meio: { x: 0, y: 170 }, braco: { x: 0, y: 290 }, chave: { x: 400, y: 60 },
        volume: { x: 720, y: 0 }, tone: { x: 720, y: 210 }, cap: { x: 715, y: 450 }, terra: { x: 460, y: 440 },
        jack: { x: 960, y: 70 },
      },
    }
  }
  it('abrem sem peças sobrepostas e com a mesma ligação', () => {
    const lido = lerProjeto(gravarProjeto(antigo()))
    const p = arrumarAntigo(lido)
    expect(sobrepostas(p)).toEqual([])
    expect(p.fios).toEqual(lido.fios)
    expect(p.pecas).toEqual(lido.pecas)
    expect(arrumarAntigo(p)).toBe(p)
  })

  it('lugarLivre nunca sobrepõe', () => {
    let p = projetoHsh()
    for (let i = 0; i < 12; i++) {
      const peca = { ...p.pecas[i % 8]!, id: `nova-${i}` }
      p = { ...p, posicoes: { ...p.posicoes, [peca.id]: lugarLivre(p, peca) }, pecas: [...p.pecas, peca] }
    }
    expect(sobrepostas(p)).toEqual([])
  })
})
