import { beforeEach, describe, expect, it } from 'vitest'
import { acharItem, captadorDoCatalogo, copiarDoCatalogo, itemProprio } from '../catalogo/pecas.ts'
import { terminaisDe, testar } from '../motor/testar.ts'
import { criarProprio, gravarCadastro, lerCadastro, useCadastro, type CaptadorProprio } from './cadastro.ts'
import { adicionarPeca, corInicial, ligar } from './editar.ts'
import { circuitoDe, gravarProjeto, lerProjeto, projetoVazio } from './esquema.ts'
import { nomeDoTerminal, valorDoCaptador } from './textos.ts'

const meu: CaptadorProprio = { id: 'm', nome: 'Meu ativo', formato: 'humbucker', resistencias: [], ativo: {}, fonte: 'site' }

beforeEach(() => useCadastro.setState({ itens: [] }))

describe('catálogo', () => {
  it('os EMG 35 têm três fios, cores da ficha e nenhum valor de bobina', () => {
    for (const m of ['EMG 35DC', 'EMG 35CS', 'EMG 35P4', 'EMG 35P4A', 'EMG 35P5', 'EMG 35J', 'EMG 35JA']) {
      const c = captadorDoCatalogo(m, 'c', 'Ponte')
      expect(terminaisDe(c)).toEqual(['c.sinal', 'c.terra', 'c.mais'])
      expect(c.cores).toEqual({ sinal: 'branco', terra: 'preto', mais: 'vermelho' })
      expect(c.ativo).toMatchObject({ saida: 10e3, tensaoMaxima: 27, potenciometro: 25e3, cordasSoltas: true })
      expect(valorDoCaptador(c)).toBe('Ativo')
    }
    expect(captadorDoCatalogo('EMG 35DC', 'c', '').ativo!.consumo).toBeCloseTo(235e-6, 9)
    expect(captadorDoCatalogo('EMG 35J', 'c', '').bobinas).toHaveLength(1)
  })

  it('a cópia guarda os dados do ativo', () => {
    const c = criarProprio({ ...copiarDoCatalogo('EMG 35J')!, id: 'x' }, 'c', 'Ponte')
    expect(c.ativo).toEqual(captadorDoCatalogo('EMG 35J', 'c', '').ativo)
    expect(c.bobinas).toHaveLength(1)
    expect(c.origem.selo).toBe('Seu')
  })
})

describe('captador ativo cadastrado', () => {
  it('sem nenhum dado, liga, soa e vai ao arquivo', () => {
    let p = adicionarPeca(projetoVazio(), itemProprio(meu), { x: 0, y: 0 })!.projeto
    for (const k of ['jack-estereo', 'bateria-9']) p = adicionarPeca(p, acharItem(k)!, { x: 0, y: 0 })!.projeto
    for (const [a, b] of [
      ['captador-1.sinal', 'jack-1.ponta'], ['captador-1.terra', 'jack-1.manga'],
      ['captador-1.mais', 'bateria-1.mais'], ['bateria-1.menos', 'jack-1.anel'],
    ] as const) p = ligar(p, a, b)
    expect(p.fios).toHaveLength(4)
    const r = testar(circuitoDe(p))
    expect(r.diagnosticos.map((d) => d.codigo)).toEqual(['ativo-sem-leitura'])
    expect(r.bobinas.every((b) => b.situacao === 'ativa')).toBe(true)
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
    expect(nomeDoTerminal(p.pecas, 'captador-1.mais')).toMatch(/ \+$/)
    expect(corInicial(p, ['captador-1.terra'])).toEqual({ cor: 'preto' })
  })

  it('o Precision ativo também tem só três fios', () => {
    const c = criarProprio({ ...meu, formato: 'precision' }, 'c', 'Ponte')
    expect(terminaisDe(c)).toEqual(['c.sinal', 'c.terra', 'c.mais'])
    expect(c.condutores).toBeUndefined()
  })

  it('a lista vai e volta, e recusa valor de bobina ou piezo ativo', () => {
    expect(lerCadastro(gravarCadastro([meu]))).toEqual([meu])
    expect(() => lerCadastro(gravarCadastro([{ ...meu, resistencias: [8000] }]))).toThrow()
    expect(() => lerCadastro(gravarCadastro([{ ...meu, formato: 'rastilho', capacitancia: 1e-8 }]))).toThrow()
  })
})

it('EMG 35HZ é passivo, com 4 fios', () => {
  expect(terminaisDe(captadorDoCatalogo('EMG 35HZ', 'c', ''))).toHaveLength(5)
})
