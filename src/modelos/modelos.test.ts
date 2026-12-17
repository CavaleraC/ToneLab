import { describe, expect, it } from 'vitest'
import { medidas, rotasDe } from '../interface/medidas.ts'
import { testar } from '../motor/testar.ts'
import { circuitoDe, gravarProjeto, lerProjeto, type Projeto } from '../projeto/esquema.ts'
import { comandoDe, testarPosicoes } from '../projeto/objetivo.ts'
import { descreverAtivas } from '../projeto/textos.ts'
import { MODELOS, projetoMusicMan, projetoObp1Passivo, projetoPushPull } from './projetos.ts'

const soa = (p: Projeto) => testarPosicoes(p).map((l) => descreverAtivas(p.pecas, l.resultado.bobinas))

const ESPERADO: Record<string, string[]> = {
  'Ibanez HSH': ['Ponte', 'Ponte (uma bobina) + Meio', 'Meio', 'Meio + Braço (uma bobina)', 'Braço'],
  'HSH com dois push-pulls': ['Ponte', 'Ponte + Meio', 'Meio', 'Meio + Braço', 'Braço'],
  Strat: ['Ponte', 'Ponte + Meio', 'Meio', 'Meio + Braço', 'Braço'],
  Tele: ['Ponte', 'Ponte + Braço', 'Braço'],
  'Les Paul': ['Ponte', 'Ponte + Braço', 'Braço'],
  'HH com toggle': ['Ponte', 'Ponte + Braço', 'Braço'],
  'Precision Bass': ['Captador'],
  'Jazz Bass': ['Ponte + Braço', 'Ponte', 'Braço'],
  PJ: ['Ponte + Braço', 'Ponte', 'Braço'],
  'Dois soapbars': ['Ponte + Braço', 'Ponte', 'Braço'],
  'Music Man passivo': ['Captador', 'Captador'],
  'Aguilar OBP-1': ['Captador'],
  'Aguilar OBP-1 com chave passiva': ['Captador', 'Captador'],
  'Aguilar OBP-3': ['Captador', 'Captador'],
  'EMG 35DC ativos': ['Ponte + Braço'],
  'Piezo de rastilho': ['Piezo'],
  'Piezo de 3 discos': ['Piezo'],
  'Captador de boca com volume': ['Captador de boca'],
  HSS: ['Ponte', 'Ponte (uma bobina) + Meio', 'Meio', 'Meio + Braço', 'Braço'],
}

describe.each(MODELOS.map((m) => [m.nome, m.criar()] as const))('modelo %s', (nome, p) => {
  it('soa como esperado e cumpre o objetivo em cada posição, sem alarme', () => {
    expect(soa(p)).toEqual(ESPERADO[nome])
    for (const l of testarPosicoes(p)) {
      expect(l.faltas).toEqual([])
      // Piezo direto no jack: o multímetro não lê nada, e o programa avisa que é normal.
      expect(l.resultado.diagnosticos.map((d) => d.codigo)).toEqual(
        nome.startsWith('Piezo') ? ['piezo-sem-leitura'] : l.resultado.ativo ? ['ativo-sem-leitura'] : [],
      )
    }
  })

  it('cada volume no zero cala a guitarra, e o arquivo vai e volta', () => {
    for (const v of p.pecas.filter((x) => x.tipo === 'potenciometro' && x.funcao === 'volume')) {
      const r = testar(circuitoDe(p), { giros: { [v.id]: 0 } })
      // Na posição 1 da Les Paul, o volume do braço não participa. No baixo de dois volumes, o outro captador segue soando.
      const cala = v.id !== 'volume-braco' && comandoDe(p).por !== 'volumes'
      expect(r.diagnosticos.map((d) => d.codigo)).toEqual([...(r.ativo ? ['ativo-sem-leitura'] : []), ...(cala ? ['volume-fechado'] : [])])
    }
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
  })

  it('as peças não se sobrepõem e nenhum fio passa sobre elas', () => {
    const caixas = p.pecas.map((x) => ({ id: x.id, ...p.posicoes[x.id]!, ...medidas(x) }))
    for (const [i, a] of caixas.entries()) {
      for (const b of caixas.slice(i + 1)) {
        const sobre = a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
        expect(sobre ? `${a.id} e ${b.id}` : '').toBe('')
      }
    }
    for (const porTras of [false, true]) {
      for (const [id, pontos] of rotasDe(p, p.posicoes, porTras)) {
        for (let i = 1; i < pontos.length; i++) {
          const [q, r] = [pontos[i - 1]!, pontos[i]!]
          const ruim = caixas.find(
            (c) =>
              Math.max(q.x, r.x) > c.x && Math.min(q.x, r.x) < c.x + c.w &&
              Math.max(q.y, r.y) > c.y && Math.min(q.y, r.y) < c.y + c.base,
          )
          expect(ruim ? `${id} sobre ${ruim.id}` : '').toBe('')
        }
      }
    }
  })

  it('nenhum fio anda sobre outro', () => {
    for (const porTras of [false, true]) {
      const trechos = [...rotasDe(p, p.posicoes, porTras)].flatMap(([id, r]) =>
        r.slice(1).flatMap((b, i) => {
          const a = r[i]!
          const emPe = a.x === b.x
          // O leque é inclinado e fica de fora.
          if (!emPe && a.y !== b.y) return []
          const [fixo, u, v] = emPe ? [a.x, a.y, b.y] : [a.y, a.x, b.x]
          return [{ id, emPe, fixo, ini: Math.min(u, v), fim: Math.max(u, v) }]
        }),
      )
      const juntos = trechos.flatMap((a, i) =>
        trechos
          .slice(i + 1)
          .filter((b) => a.id !== b.id && a.emPe === b.emPe && Math.abs(a.fixo - b.fixo) < 6 && Math.min(a.fim, b.fim) - Math.max(a.ini, b.ini) > 4)
          .map((b) => `${a.id} e ${b.id}`),
      )
      expect(juntos).toEqual([])
    }
  })
})

describe('OBP-1 com chave passiva', () => {
  it('na posição 2 a leitura em kΩ volta', () => {
    const [ativa, passiva] = testarPosicoes(projetoObp1Passivo())
    expect(ativa!.resultado).toMatchObject({ ativo: true, leitura: null })
    expect(passiva!.resultado.ativo).toBe(false)
    expect(passiva!.resultado.leitura).toBeGreaterThan(5000)
  })
})

describe('dois push-pulls', () => {
  it('as 10 combinações', () => {
    const p = projetoPushPull()
    expect(soa(p)).toEqual(ESPERADO['HSH com dois push-pulls'])
    const puxados = { ...p, estado: { ...p.estado, chaves: { volume: 2, tone: 2 } } }
    expect(soa(puxados)).toEqual([
      'Ponte (uma bobina)', 'Ponte (uma bobina) + Meio', 'Meio', 'Meio + Braço (uma bobina)', 'Braço (uma bobina)',
    ])
    for (const l of testarPosicoes(puxados)) {
      expect(l.resultado.diagnosticos).toEqual([])
      // O objetivo é da guitarra com os push-pulls abaixados.
      expect(l.faltas).toBeNull()
    }
  })
})

it('Music Man: em série lê o quádruplo do paralelo', () => {
  const [paralelo, serie] = testarPosicoes(projetoMusicMan()).map((l) => l.resultado.leitura!)
  // O volume de 250 kΩ fica em paralelo com o captador e puxa as leituras um pouco para baixo.
  expect(paralelo).toBeCloseTo(1 / (1 / 2090 + 1 / 250e3), 0)
  expect(serie).toBeCloseTo(1 / (1 / 8360 + 1 / 250e3), 0)
})
