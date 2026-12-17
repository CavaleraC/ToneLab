import { describe, expect, it } from 'vitest'
import { catalogo } from '../catalogo/pecas.ts'
import { useOhmimetro } from '../interface/ohmimetro.ts'
import { medidas, rotasDe } from '../interface/medidas.ts'
import { miniToggle, superSwitch5 } from '../modelos/chaves.ts'
import { projetoHsh } from '../modelos/projetos.ts'
import { medirEntre, terminaisDe, testar } from '../motor/testar.ts'
import type { Captador, Chave, Peca } from '../motor/tipos.ts'
import { adicionarPeca, ligar } from './editar.ts'
import { circuitoDe, gravarProjeto, lerProjeto, projetoVazio, type Projeto } from './esquema.ts'
import { chavePrincipal, testarPosicoes } from './objetivo.ts'
import { nomeDoTerminal } from './textos.ts'

const origem = { selo: 'Seu' as const, fonte: 'teste' }
const single = (id: string): Captador => ({
  tipo: 'captador',
  id,
  nome: id,
  origem,
  bobinas: [{ id: 'a', nome: 'Bobina', resistencia: 6000 }],
})
const humbucker = (id: string): Captador => {
  const b = single(id).bobinas[0]!
  return { ...single(id), bobinas: [{ ...b, nome: 'North Coil' }, { ...b, id: 'b', nome: 'South Coil' }] }
}
const jack: Peca = { tipo: 'jack', id: 'jack', nome: 'Jack' }
const montar = (pecas: Peca[], ...pares: [string, string][]) =>
  pares.reduce((p, [a, b]) => ligar(p, a, b), {
    ...projetoVazio(),
    pecas,
    posicoes: Object.fromEntries(pecas.map((p, i) => [p.id, { x: i * 500, y: 0 }])),
  } as Projeto)
const codigos = (p: Projeto, chaves = {}) => testar(circuitoDe(p), { chaves, giros: {} }).diagnosticos.map((d) => d.codigo)

describe('shield do humbucker', () => {
  it('existe com 4 e com 2 condutores, e não no single', () => {
    expect(terminaisDe(humbucker('h'))).toEqual(['h.a.mais', 'h.a.menos', 'h.b.mais', 'h.b.menos', 'h.shield'])
    expect(terminaisDe({ ...humbucker('h'), condutores: 2 })).toEqual(['h.a.mais', 'h.b.menos', 'h.shield'])
    expect(terminaisDe(single('s'))).toEqual(['s.a.mais', 's.a.menos'])
  })

  it('não muda leitura, som nem avisos, ligado ou solto', () => {
    for (const condutores of [undefined, 2 as const]) {
      const h: Captador = condutores ? { ...humbucker('h'), condutores } : humbucker('h')
      const pares: [string, string][] = [['h.a.mais', 'jack.ponta'], ['h.b.menos', 'jack.manga']]
      if (!condutores) pares.push(['h.a.menos', 'h.b.mais'])
      const solto = testar(circuitoDe(montar([h, jack], ...pares)))
      expect(solto.leitura).toBeCloseTo(12000)
      expect(solto.diagnosticos).toEqual([])
      expect(testar(circuitoDe(montar([h, jack], ...pares, ['h.shield', 'jack.manga'])))).toEqual(solto)
    }
  })

  it('tem nome por extenso, e os nomes antigos das bobinas são trocados ao abrir', () => {
    const p = projetoHsh()
    expect(nomeDoTerminal(p.pecas, 'ponte.shield')).toBe('Ponte, Shield')
    const velho = gravarProjeto(p).replaceAll('North Coil', 'Bobina 1').replaceAll('South Coil', 'Bobina 2')
    expect(lerProjeto(velho)).toEqual(p)
  })
})

describe('capacitores', () => {
  const familia = (f: string) => catalogo.filter((i) => i.familia === f).map((i) => i.criar('c', 'C'))

  it('todo modelo do catálogo tem tipo, tensão e fonte, e o arquivo guarda tudo', () => {
    const todos = [...familia('ceramico'), ...familia('papel-oleo')]
    expect(todos).toHaveLength(9)
    for (const c of todos) {
      if (c.tipo !== 'capacitor') throw new Error('não é capacitor')
      expect(c.tensao!.origem.fonte).not.toBe('')
      const p = montar([{ ...c, cor: 'verde', tolerancia: { menos: 20, mais: 80, origem } }])
      expect(lerProjeto(gravarProjeto(p))).toEqual(p)
    }
  })

  it('o de projeto antigo continua sem tipo', () => {
    const p = montar([{ tipo: 'capacitor', id: 'c', nome: 'C', capacitancia: 22e-9, origem }])
    expect(lerProjeto(gravarProjeto(p)).pecas[0]).not.toHaveProperty('dieletrico')
  })

  it('tipo, tensão e tolerância não entram no teste', () => {
    const p = projetoHsh()
    const outro = {
      ...p,
      pecas: p.pecas.map((x): Peca =>
        x.tipo === 'capacitor'
          ? { ...x, dieletrico: 'papel-oleo', tensao: { valor: 630, origem }, tolerancia: { menos: 10, mais: 10, origem } }
          : x,
      ),
    }
    expect(testarPosicoes(outro)).toEqual(testarPosicoes(p))
  })
})

describe('ponte das cordas', () => {
  it('avisa se ficar solta e não muda o teste quando ligada', () => {
    const p = projetoHsh()
    const com = adicionarPeca(p, catalogo.find((i) => i.chave === 'ponte-cordas')!, { x: 0, y: 900 })!
    expect(codigos(com.projeto)).not.toEqual(codigos(p))
    expect(testarPosicoes(ligar(com.projeto, com.id, 'terra'))).toEqual(testarPosicoes(p))
    expect(lerProjeto(gravarProjeto(com.projeto))).toEqual(com.projeto)
  })
})

describe('mini toggle', () => {
  const p = montar(
    [single('p'), single('q'), miniToggle('mini'), jack],
    ['p.a.mais', 'jack.ponta'], ['p.a.menos', 'jack.manga'],
    ['mini.A0', 'jack.ponta'], ['mini.B0', 'jack.manga'],
    ['q.a.mais', 'mini.A1'], ['q.a.menos', 'mini.B1'],
    ['q.a.mais', 'mini.B2'], ['q.a.menos', 'mini.A2'],
  )

  it('inverte a fase na posição 2, com a mesma leitura', () => {
    expect(codigos(p, { mini: 1 })).not.toContain('fora-de-fase')
    expect(codigos(p, { mini: 2 })).toContain('fora-de-fase')
    for (const mini of [1, 2])
      expect(testar(circuitoDe(p), { chaves: { mini }, giros: {} }).leitura).toBeCloseTo(3000)
  })

  it('não toma o lugar da chave principal, e o objetivo só vale com ele na posição 1', () => {
    const hsh = projetoHsh()
    const com: Projeto = { ...hsh, pecas: [miniToggle('mini'), ...hsh.pecas], posicoes: { ...hsh.posicoes, mini: { x: 0, y: 900 } } }
    expect(chavePrincipal(com)!.id).toBe('chave')
    expect(testarPosicoes(com).every((l) => l.faltas?.length === 0)).toBe(true)
    com.estado = { ...com.estado, chaves: { ...com.estado.chaves, mini: 2 } }
    expect(testarPosicoes(com).every((l) => l.faltas === null)).toBe(true)
    expect(chavePrincipal({ pecas: [miniToggle('mini')] })!.id).toBe('mini')
  })
})

describe('super switch', () => {
  const chave = superSwitch5('s') as Chave

  it('tem 24 terminais, e cada posição une o comum a um só', () => {
    expect(chave.terminais).toHaveLength(24)
    const p = montar([chave, jack])
    for (const polo of 'ABCD')
      for (let posicao = 1; posicao <= 5; posicao++)
        for (let via = 1; via <= 5; via++) {
          const r = medirEntre(circuitoDe(p), { chaves: { s: posicao }, giros: {} }, `s.${polo}0`, `s.${polo}${via}`)
          expect(r === null).toBe(via !== posicao)
        }
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
  })

  it('os fios de cima saem para cima, os de baixo para baixo, sem passar sobre as peças', () => {
    const p = montar([single('q'), chave, jack], ['q.a.mais', 's.A1'], ['s.A0', 'jack.ponta'], ['s.D0', 'jack.manga'], ['s.B3', 's.C3'])
    p.posicoes = { q: { x: 60, y: 60 }, s: { x: 400, y: 300 }, jack: { x: 1000, y: 320 } }
    for (const porTras of [false, true]) {
      const rotas = rotasDe(p, p.posicoes, porTras)
      for (const f of p.fios) {
        const pontos = rotas.get(f.id)!
        for (const [t, a, b] of [[f.de, pontos[0]!, pontos[1]!], [f.para, pontos.at(-1)!, pontos.at(-2)!]] as const)
          if (/^s\.[AB]/.test(t)) expect(b.y).toBeLessThan(a.y)
          else expect(b.y).toBeGreaterThan(a.y)
        for (const peca of p.pecas) {
          const [{ x, y }, m] = [p.posicoes[peca.id]!, medidas(peca)]
          const topo = peca.id === 's' ? y + 30 : y
          for (let i = 1; i < pontos.length; i++) {
            const [a, b] = [pontos[i - 1]!, pontos[i]!]
            const sobre =
              Math.max(a.x, b.x) > x && Math.min(a.x, b.x) < x + m.w &&
              Math.max(a.y, b.y) > topo && Math.min(a.y, b.y) < y + m.base
            expect(sobre, `${f.id} sobre ${peca.id}`).toBe(false)
          }
        }
      }
    }
  })
})

describe('ohmímetro', () => {
  it('só a ponta escolhida se move', () => {
    const o = () => useOhmimetro.getState()
    o().escolher('vermelha')
    o().encostar('a.1')
    o().encostar('a.2')
    expect(o().pontas).toEqual({ vermelha: 'a.2', preta: null })
    o().escolher('preta')
    o().encostar('a.3')
    expect(o().pontas).toEqual({ vermelha: 'a.2', preta: 'a.3' })
    o().soltar('vermelha')
    expect(o()).toMatchObject({ pontas: { vermelha: null, preta: 'a.3' }, escolhida: 'vermelha' })
  })
})
