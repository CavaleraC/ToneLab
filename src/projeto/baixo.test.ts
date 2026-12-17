import { describe, expect, it } from 'vitest'
import { terminaisDe, testar } from '../motor/testar.ts'
import type { Captador, Circuito, Origem, Peca } from '../motor/tipos.ts'
import { criarProprio, type CaptadorProprio } from './cadastro.ts'
import { remover } from './editar.ts'
import { gravarProjeto, lerProjeto, projetoVazio, type Projeto } from './esquema.ts'
import { acompanhar, comoNoPainel, escolherCordas, escolherInstrumento, usePainel } from '../interface/painel.ts'
import { comCordas, cordasDe } from './formatos.ts'
import { resistenciaTotal } from './textos.ts'
import { comandoDe, testarPosicoes, tudoCerto } from './objetivo.ts'

const origem: Origem = { selo: 'Aproximado', fonte: 'Exemplo do teste' }
const captador = (id: string, resistencias: number[], mais: Partial<Captador> = {}): Captador => ({
  tipo: 'captador', id, nome: id, origem,
  bobinas: resistencias.map((r, i) => ({ id: 'ab'[i]!, nome: 'ab'[i]!, resistencia: r })),
  ...mais,
})
const pot = (id: string, funcao: 'volume' | 'tone'): Peca => ({
  tipo: 'potenciometro', id, nome: id, funcao, resistencia: 250e3, curva: 'audio10', origem, origemCurva: origem,
})
const comuns: Peca[] = [
  { tipo: 'capacitor', id: 'cap', nome: 'cap', capacitancia: 47e-9, origem },
  { tipo: 'ponto', id: 'terra', nome: 'terra', aterramento: true },
  { tipo: 'jack', id: 'jack', nome: 'jack' },
]
const projeto = (pecas: Peca[], pares: [string, string][], objetivo: Projeto['objetivo'] = null): Projeto => ({
  ...projetoVazio(),
  pecas,
  posicoes: Object.fromEntries(pecas.map((p) => [p.id, { x: 0, y: 0 }])),
  fios: pares.map(([de, para], i) => ({ id: `f${i}`, de, para, cor: 'preto' })),
  objetivo,
})

/** Dois volumes com o captador no pino 2 e a saída no 3, como no Jazz Bass. */
const jazz = (saida = '3', entrada = '2') =>
  projeto(
    [captador('braco', [7800]), captador('ponte', [8300]), pot('vb', 'volume'), pot('vp', 'volume'), pot('tone', 'tone'), ...comuns],
    [
      ['braco.a.mais', `vb.${entrada}`], ['ponte.a.mais', `vp.${entrada}`], ['braco.a.menos', 'terra'], ['ponte.a.menos', 'terra'],
      ['vb.1', 'terra'], ['vp.1', 'terra'], [`vb.${saida}`, `vp.${saida}`], [`vb.${saida}`, 'jack.ponta'],
      [`vb.${saida}`, 'tone.2'], ['tone.1', 'cap.a'], ['cap.b', 'terra'], ['jack.manga', 'terra'],
    ],
    { chave: ':volumes vb vp', linhas: [{ braco: 1, ponte: 1 }, { braco: 1 }, { ponte: 1 }] },
  )

describe('captador de 2 fios', () => {
  const direto = (c: Captador): Circuito => ({
    pecas: [c, { tipo: 'jack', id: 'j', nome: 'j' }],
    fios: [['c.a.mais', 'j.ponta'], ['c.b.menos', 'j.manga']],
  })

  it('série soma as bobinas e paralelo divide', () => {
    expect(testar(direto(captador('c', [4000, 4000], { condutores: 2 }))).leitura).toBeCloseTo(8000, 3)
    const r = testar(direto(captador('c', [4000, 4000], { condutores: 2, internas: 'paralelo' })))
    expect(r.leitura).toBeCloseTo(2000, 3)
    expect(r.bobinas.map((b) => [b.situacao, b.polaridade])).toEqual([['ativa', 1], ['ativa', 1]])
    expect(r.diagnosticos).toEqual([])
  })

  it('o Precision não tem shield, e o arquivo guarda isso', () => {
    const c = captador('c', [6000, 6000], { condutores: 2, semShield: true })
    expect(terminaisDe(c)).toEqual(['c.a.mais', 'c.b.menos'])
    const p = projeto([c, captador('d', [1, 1], { condutores: 2, internas: 'paralelo' })], [])
    expect(lerProjeto(gravarProjeto(p)).pecas).toEqual(p.pecas)
  })
})

describe('objetivo sem chave', () => {
  it('com dois volumes, testa os dois e cada um sozinho', () => {
    const linhas = testarPosicoes(jazz())
    expect(linhas.map((l) => l.faltas)).toEqual([[], [], []])
    expect(linhas[1]!.resultado.bobinas.map((b) => b.situacao)).toEqual(['ativa', 'curto'])
    expect(tudoCerto(linhas)).toBe(true)
  })

  it('com os pinos 2 e 3 trocados, fechar um volume cala os dois', () => {
    const linhas = testarPosicoes(jazz('2', '3'))
    expect(linhas.map((l) => l.faltas)).toEqual([[], ['braco não chega'], ['ponte não chega']])
    expect(tudoCerto(linhas)).toBe(false)
  })

  it('tirar um volume faz o objetivo antigo deixar de valer', () => {
    const p = remover(jazz(), ['vp'], [])
    expect(comandoDe(p)).toMatchObject({ id: ':unica', por: 'nada' })
    expect(testarPosicoes(p).map((l) => l.faltas)).toEqual([null])
  })

  it('com um volume só, há uma linha e ela pode ter objetivo', () => {
    const p = projeto(
      [captador('p', [6000, 6000], { condutores: 2, semShield: true }), pot('v', 'volume'), ...comuns.slice(1)],
      [['p.a.mais', 'v.3'], ['p.b.menos', 'terra'], ['v.1', 'terra'], ['v.2', 'jack.ponta'], ['jack.manga', 'terra']],
      { chave: ':unica', linhas: [{ p: 2 }] },
    )
    expect(tudoCerto(testarPosicoes(p))).toBe(true)
  })
})

describe('cordas', () => {
  const ponte: Peca = { tipo: 'ponto', id: 'p', nome: 'p', aterramento: true, formato: 'ponte' }

  it('cada peça tem as suas, dentro do que o instrumento aceita', () => {
    const humbucker = captador('h', [4000, 4000])
    const jota = captador('j', [8000], { formato: 'jazz' })
    expect([humbucker, jota, ponte].map((x) => cordasDe(x as Captador))).toEqual([6, 4, 6])
    expect(cordasDe(comCordas(humbucker, 8) as Captador)).toBe(8)
    // Guitarra não vira baixo, nem baixo vira guitarra de 8.
    expect(comCordas(humbucker, 4)).toBe(humbucker)
    expect(comCordas(jota, 8)).toBe(jota)
    expect(comCordas(comuns[0]!, 6)).toBe(comuns[0])
    const p = projeto([comCordas(humbucker, 7), comCordas(jota, 5), comCordas(ponte, 4)], [])
    expect(lerProjeto(gravarProjeto(p)).pecas).toEqual(p.pecas)
  })

  it('a ponte de um projeto antigo de baixo abre com 4', () => {
    const p = projeto([captador('j', [8000], { formato: 'jazz' }), ponte], [])
    expect(lerProjeto(gravarProjeto(p)).pecas[1]).toEqual({ ...ponte, cordas: 4 })
    expect(lerProjeto(gravarProjeto(projeto([ponte], []))).pecas[0]).toEqual(ponte)
  })

  it('não mudam o teste', () => {
    const p = jazz()
    expect(testarPosicoes({ ...p, pecas: p.pecas.map((x) => comCordas(x, 7)) })).toEqual(testarPosicoes(p))
  })

  it('a escolha da lista vale por instrumento, e abrir um projeto mostra o instrumento dele', () => {
    const novo = (c: Captador) => cordasDe(comoNoPainel(c) as Captador)
    const jota = captador('j', [8000], { formato: 'jazz' })
    acompanhar(projeto([jota], []))
    expect(usePainel.getState().instrumento).toBe('baixo')
    escolherCordas(5)
    expect(novo(jota)).toBe(5)
    escolherInstrumento('guitarra')
    expect(novo(captador('s', [6000]))).toBe(6)
    escolherCordas(8)
    expect(usePainel.getState().cordas).toEqual({ guitarra: 8, baixo: 5, violao: 6 })
    // Sem captador, a lista fica como está.
    acompanhar(projetoVazio())
    expect(usePainel.getState().instrumento).toBe('guitarra')
  })
})

describe('cadastro de captador de baixo', () => {
  const meu: CaptadorProprio = { id: 'm', nome: 'Meu', formato: 'soapbar', resistencias: [2000], fonte: 'multimetro' }

  it('em paralelo por dentro, o total medido volta igual', () => {
    const c = criarProprio({ ...meu, condutores: 2, internas: 'paralelo' }, 'c', 'C')
    expect(c.bobinas.map((b) => b.resistencia)).toEqual([4000, 4000])
    expect(resistenciaTotal(c)).toBeCloseTo(2000)
  })

  it('Precision sai com dois fios e sem shield; Jazz, com uma bobina', () => {
    expect(terminaisDe(criarProprio({ ...meu, formato: 'precision' }, 'c', 'C'))).toEqual(['c.a.mais', 'c.b.menos'])
    expect(terminaisDe(criarProprio({ ...meu, formato: 'jazz' }, 'c', 'C'))).toEqual(['c.a.mais', 'c.a.menos'])
  })
})
