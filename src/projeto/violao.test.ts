import { describe, expect, it } from 'vitest'
import { catalogo, copiarDoCatalogo, familiasDe, itemProprio } from '../catalogo/pecas.ts'
import { veredito } from '../interface/veredito.ts'
import { medirEntre, terminaisDe, testar } from '../motor/testar.ts'
import type { Captador, Circuito, Origem, Peca } from '../motor/tipos.ts'
import { criarProprio, gravarCadastro, lerCadastro, type CaptadorProprio } from './cadastro.ts'
import { gravarProjeto, lerProjeto, projetoVazio, type Projeto } from './esquema.ts'
import { comCordas, cordasDe, cordasPossiveis, ehPiezo, instrumentoDe, TODOS_OS_FORMATOS } from './formatos.ts'
import { resistenciaTotal, valorDoCaptador } from './textos.ts'

const origem: Origem = { selo: 'Aproximado', fonte: 'Exemplo do teste' }
const piezo = (id = 'p', mais: Partial<Captador> = {}): Captador => ({
  tipo: 'captador', id, nome: id, origem, formato: 'rastilho',
  bobinas: [{ id: 'a', nome: 'Piezo', capacitancia: 10e-9 }],
  ...mais,
})
const ima = (id = 'm'): Captador => ({
  tipo: 'captador', id, nome: id, origem, bobinas: [{ id: 'a', nome: 'Bobina', resistencia: 2300 }],
})
const jack: Peca = { tipo: 'jack', id: 'j', nome: 'j' }
const pot = (id: string, funcao: 'volume' | 'tone'): Peca => ({
  tipo: 'potenciometro', id, nome: id, funcao, resistencia: 500e3, curva: 'audio10', origem, origemCurva: origem,
})
const cap = (id: string): Peca => ({ tipo: 'capacitor', id, nome: id, capacitancia: 22e-9, origem })
const codigos = (c: Circuito, giros = {}) => testar(c, { giros }).diagnosticos.map((d) => `${d.gravidade} ${d.codigo}`)

const direto = (c = piezo()): Circuito => ({ pecas: [c, jack], fios: [[`${c.id}.a.mais`, 'j.ponta'], [`${c.id}.a.menos`, 'j.manga']] })
const comVolume: Circuito = {
  pecas: [piezo(), pot('v', 'volume'), pot('t', 'tone'), cap('c'), jack],
  fios: [
    ['p.a.mais', 'v.3'], ['p.a.menos', 'j.manga'], ['v.1', 'j.manga'], ['v.2', 'j.ponta'],
    ['v.3', 't.2'], ['t.1', 'c.a'], ['c.b', 'j.manga'],
  ],
}

describe('piezo no motor', () => {
  it('direto no jack: sinal chega, e o multímetro sem leitura é normal', () => {
    const r = testar(direto())
    expect(r.leitura).toBeNull()
    expect(r.bobinas).toEqual([{ captador: 'p', bobina: 'a', situacao: 'ativa', polaridade: 1, nivel: 1 }])
    expect(r.diagnosticos.map((d) => [d.codigo, d.gravidade])).toEqual([['piezo-sem-leitura', 'info']])
    expect(veredito(r)).toEqual({ texto: 'Funciona', problema: false })
    expect(medirEntre(direto(), undefined, 'p.a.mais', 'p.a.menos')).toBeNull()
  })

  it('fio solto e curto continuam sendo erro', () => {
    const d = direto()
    expect(codigos({ ...d, fios: d.fios.slice(0, 1) })).toContain('erro circuito-aberto')
    expect(codigos({ ...d, fios: [...d.fios, ['j.ponta', 'j.manga']] })).toContain('erro curto-no-jack')
    expect(testar({ ...d, fios: [...d.fios, ['j.ponta', 'j.manga']] }).bobinas[0]!.situacao).toBe('curto')
  })

  it('com volume, o multímetro lê o potenciômetro, e o zero cala', () => {
    const r = testar(comVolume)
    expect(r.leitura).toBeCloseTo(500e3, 0)
    expect(r.diagnosticos).toEqual([])
    const zero = testar(comVolume, { giros: { v: 0 } })
    expect(zero.bobinas[0]).toMatchObject({ situacao: 'sem-sinal', nivel: 0 })
    expect(zero.diagnosticos.map((d) => d.codigo)).toEqual(['volume-fechado'])
    expect(veredito(zero).texto).toBe('Sem som agora')
    const niveis = [1, 0.7, 0.4, 0.1].map((v) => testar(comVolume, { giros: { v } }).bobinas[0]!.nivel)
    niveis.slice(1).forEach((n, i) => expect(n).toBeLessThan(niveis[i]!))
  })

  it('polaridade invertida só aparece contra outro captador', () => {
    const doisPiezos = (mais: Partial<Captador>): Circuito => ({
      pecas: [piezo('p'), piezo('q', mais), jack],
      fios: ['p', 'q'].flatMap((x): [string, string][] => [[`${x}.a.mais`, 'j.ponta'], [`${x}.a.menos`, 'j.manga']]),
    })
    expect(testar(direto(piezo('p', { polaridadeInvertida: true }))).bobinas[0]!.polaridade).toBe(-1)
    expect(codigos(doisPiezos({}))).toEqual(['info piezo-sem-leitura'])
    expect(codigos(doisPiezos({ polaridadeInvertida: true }))).toContain('aviso fora-de-fase')
  })

  it('junto com um captador magnético, o multímetro lê só o magnético', () => {
    const c: Circuito = {
      pecas: [piezo(), ima(), jack],
      fios: ['p', 'm'].flatMap((x): [string, string][] => [[`${x}.a.mais`, 'j.ponta'], [`${x}.a.menos`, 'j.manga']]),
    }
    const r = testar(c)
    expect(r.leitura).toBeCloseTo(2300, 3)
    expect(r.bobinas.map((b) => b.situacao)).toEqual(['ativa', 'ativa'])
    expect(r.diagnosticos).toEqual([])
  })

  it('magnético com capacitor em série continua sendo aviso', () => {
    const c: Circuito = { pecas: [ima(), cap('c'), jack], fios: [['m.a.mais', 'c.a'], ['c.b', 'j.ponta'], ['m.a.menos', 'j.manga']] }
    expect(codigos(c)).toEqual(['aviso circuito-aberto'])
  })

  it('recusa capacitância inválida', () => {
    expect(() => testar(direto(piezo('p', { bobinas: [{ id: 'a', nome: 'x', capacitancia: 0 }] })))).toThrow(/capacitância/)
  })
})

describe('peças de violão', () => {
  const deViolao = familiasDe('Captadores', 'violao')

  it('cada formato tem item no catálogo, dois fios e valor com origem', () => {
    expect(deViolao.map((f) => f.id)).toEqual(['rastilho', 'contato', 'contato3', 'boca', 'boca-hum'])
    for (const f of deViolao) {
      const itens = catalogo.filter((i) => i.familia === f.id)
      expect(itens.length).toBeGreaterThan(0)
      for (const i of itens) {
        const c = i.criar('x', 'x') as Captador
        expect(terminaisDe(c)).toHaveLength(2)
        expect(c.origem.fonte).toBeTruthy()
        expect(resistenciaTotal(c) === null).toBe(ehPiezo(f.id as never))
        expect(valorDoCaptador(c)).toMatch(ehPiezo(f.id as never) ? /nF$/ : /kΩ$/)
        expect(lerProjeto(gravarProjeto({ ...projetoVazio(), pecas: [c], posicoes: { x: { x: 0, y: 0 } } })).pecas).toEqual([c])
      }
    }
  })

  it('cordas: 6 a 8, e o piezo de contato não tem nenhuma', () => {
    expect(cordasPossiveis(piezo())).toEqual([6, 7, 8])
    expect(cordasDe(comCordas(piezo(), 7) as Captador)).toBe(7)
    expect(cordasPossiveis(piezo('p', { formato: 'contato' }))).toEqual([])
  })

  it('instrumento do projeto: piezo em guitarra não a torna violão', () => {
    const com = (...pecas: Peca[]): Pick<Projeto, 'pecas'> => ({ pecas })
    expect(instrumentoDe(com(piezo()))).toBe('violao')
    expect(instrumentoDe(com(piezo(), ima()))).toBe('guitarra')
  })
})

describe('cadastro de captador de violão', () => {
  const meu: CaptadorProprio = { id: 'm', nome: 'Meu', formato: 'contato', resistencias: [], capacitancia: 20e-9, fonte: 'multimetro' }

  it('o piezo guarda a capacitância, sem resistência', () => {
    const c = criarProprio(meu, 'c', 'C')
    expect(c.bobinas).toEqual([{ id: 'a', nome: 'Piezo', capacitancia: 20e-9 }])
    expect(c.origem).toEqual({ selo: 'Seu', fonte: 'Meu. Multímetro' })
    expect(itemProprio(meu).detalhe).toBe('20 nF')
    expect(lerCadastro(gravarCadastro([meu]))).toEqual([meu])
  })

  it('recusa piezo sem capacitância e captador magnético sem resistência', () => {
    const { capacitancia: _, ...sem } = meu
    expect(() => lerCadastro(gravarCadastro([sem]))).toThrow()
    expect(() => lerCadastro(gravarCadastro([{ ...meu, formato: 'boca' }]))).toThrow()
  })

  it('todo item do catálogo pode ser duplicado', () => {
    for (const i of catalogo.filter((x) => (TODOS_OS_FORMATOS as string[]).includes(x.familia))) {
      const copia = { ...copiarDoCatalogo(i.chave)!, id: 'y' }
      expect(lerCadastro(gravarCadastro([copia]))).toEqual([copia])
      expect(valorDoCaptador(criarProprio(copia, 'c', 'C'))).toBe(valorDoCaptador(i.criar('c', 'C') as Captador))
    }
  })
})
