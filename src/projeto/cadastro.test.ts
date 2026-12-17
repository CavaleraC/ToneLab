import { beforeEach, describe, expect, it } from 'vitest'
import { acharItem, captadorDoCatalogo, catalogo, copiarDoCatalogo, FAMILIAS, itemProprio, itensDa } from '../catalogo/pecas.ts'
import { terminaisDe, testar } from '../motor/testar.ts'
import type { Captador } from '../motor/tipos.ts'
import { criarProprio, gravarCadastro, lerCadastro, useCadastro, type CaptadorProprio } from './cadastro.ts'
import { adicionarPeca, ligar } from './editar.ts'
import { circuitoDe, gravarProjeto, lerProjeto, projetoVazio } from './esquema.ts'
import { formatarOhms } from './textos.ts'

const simples: CaptadorProprio = { id: 'x1', nome: 'Meu', formato: 'humbucker', resistencias: [8000], fonte: 'multimetro' }

/** Captador direto no jack, com carga de 500 kΩ. */
function noJack(c: CaptadorProprio, fios: [string, string][]) {
  let p = adicionarPeca(projetoVazio(), itemProprio(c), { x: 0, y: 0 })!.projeto
  p = adicionarPeca(p, acharItem('jack')!, { x: 0, y: 0 })!.projeto
  for (const [a, b] of fios) p = ligar(p, a, b)
  expect(p.fios).toHaveLength(fios.length)
  return { p, r: testar(circuitoDe(p)) }
}

describe('criar peça', () => {
  it('resistência total vira duas bobinas supostas iguais, com selo Seu', () => {
    const c = criarProprio(simples, 'c', 'Ponte')
    expect(c.bobinas.map((b) => b.resistencia)).toEqual([4000, 4000])
    expect(c.origem).toEqual({ selo: 'Seu', fonte: 'Meu. Multímetro. Bobinas supostas iguais' })
    expect(c.indutancia).toBeUndefined()
    expect(c.capacitancia).toBeUndefined()
  })

  it('cada bobina informada, e single', () => {
    const c = criarProprio({ ...simples, resistencias: [4100, 3900] }, 'c', 'Ponte')
    expect(c.bobinas.map((b) => b.resistencia)).toEqual([4100, 3900])
    expect(c.origem.fonte).not.toContain('supostas')
    expect(criarProprio({ ...simples, formato: 'single' }, 'c', 'Meio').bobinas).toHaveLength(1)
  })

  it('a cópia do catálogo diz de onde veio', () => {
    const c = criarProprio({ ...copiarDoCatalogo('Seymour Duncan JB')!, id: 'y' }, 'c', 'Ponte')
    expect(c.origem.fonte).toContain('Seymour Duncan JB, medido por UIUC')
    expect(c.indutancia?.valor).toBe(8.33)
  })
})

describe('2 condutores', () => {
  it('tem só + e −, fora o shield, lê as bobinas em série e acende as duas', () => {
    const c: CaptadorProprio = { ...simples, condutores: 2 }
    expect(terminaisDe(criarProprio(c, 'c', 'Ponte'))).toEqual(['c.a.mais', 'c.b.menos', 'c.shield'])
    const { p, r } = noJack(c, [['captador-1.a.mais', 'jack-1.ponta'], ['captador-1.b.menos', 'jack-1.manga']])
    expect(formatarOhms(r.leitura)).toBe('8,00 kΩ')
    expect(r.bobinas.map((b) => b.situacao)).toEqual(['ativa', 'ativa'])
    expect(r.diagnosticos).toEqual([])
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
    // A emenda interna não existe como terminal.
    expect(ligar(p, 'captador-1.a.menos', 'jack-1.manga')).toBe(p)
  })

  it('avisa o fio solto', () => {
    const { r } = noJack({ ...simples, condutores: 2 }, [['captador-1.a.mais', 'jack-1.ponta']])
    expect(r.diagnosticos.find((d) => d.codigo === 'terminal-solto')?.alvos).toContain('captador-1.b.menos')
  })
})

it('polaridade invertida acusa fora de fase sem mudar a leitura', () => {
  const single: CaptadorProprio = { ...simples, formato: 'single' }
  const medir = (segundo: CaptadorProprio) => {
    let p = adicionarPeca(projetoVazio(), itemProprio(single), { x: 0, y: 0 })!.projeto
    p = adicionarPeca(p, itemProprio(segundo), { x: 0, y: 0 })!.projeto
    p = adicionarPeca(p, acharItem('jack')!, { x: 0, y: 0 })!.projeto
    for (const c of ['captador-1', 'captador-2']) p = ligar(ligar(p, `${c}.a.mais`, 'jack-1.ponta'), `${c}.a.menos`, 'jack-1.manga')
    return testar(circuitoDe(p))
  }
  const [normal, invertida] = [medir(single), medir({ ...single, polaridadeInvertida: true })]
  expect(normal.diagnosticos).toEqual([])
  expect(invertida.diagnosticos.map((d) => d.codigo)).toEqual(['fora-de-fase'])
  expect(invertida.leitura).toBe(normal.leitura)
})

it('o fio nasce com a cor do captador', () => {
  const { p } = noJack({ ...simples, cores: { 'a.mais': 'branco' } }, [['captador-1.a.mais', 'jack-1.ponta'], ['captador-1.b.menos', 'jack-1.manga']])
  expect(p.fios.map((f) => f.cor)).toEqual(['branco', 'preto'])
})

describe('lista', () => {
  beforeEach(() => useCadastro.setState({ captadores: [] }))
  const { guardar, excluir, importar } = useCadastro.getState()
  const lista = () => useCadastro.getState().captadores

  it('guarda, edita e exclui sem mexer no projeto montado', () => {
    guardar(simples)
    const { projeto } = adicionarPeca(projetoVazio(), acharItem('meu:x1')!, { x: 0, y: 0 })!
    guardar({ ...simples, resistencias: [9000] })
    expect(lista()).toHaveLength(1)
    expect((projeto.pecas[0] as Captador).bobinas[0]!.resistencia).toBe(4000)
    excluir('x1')
    expect(acharItem('meu:x1')).toBeUndefined()
    expect(lerProjeto(gravarProjeto(projeto)).pecas).toEqual(projeto.pecas)
  })

  it('exporta e importa, sem duplicar nem apagar', () => {
    guardar(simples)
    expect(importar(lerCadastro(gravarCadastro(lista())))).toBe(0)
    expect(importar([{ ...simples, nome: 'Outro' }])).toBe(1)
    expect(lista().map((c) => c.nome)).toEqual(['Meu', 'Outro'])
    expect(new Set(lista().map((c) => c.id)).size).toBe(2)
  })

  it('recusa arquivos ruins', () => {
    expect(() => lerCadastro('{')).toThrow(/corrompido/)
    expect(() => lerCadastro(gravarProjeto(projetoVazio()))).toThrow(/não é uma lista/)
    const com = (c: object) => JSON.stringify({ formato: 'tonelab-captadores', versao: 1, captadores: [{ ...simples, ...c }] })
    expect(() => lerCadastro(com({ resistencias: [-1] }))).toThrow(/inválida/)
    expect(() => lerCadastro(com({ nome: ' ' }))).toThrow(/inválida/)
    expect(() => lerCadastro(com({ formato: 'single', resistencias: [1, 2] }))).toThrow(/inválida/)
  })
})

it('todo captador do catálogo tem fonte e selo', () => {
  const captadores = catalogo.filter((i) => ['humbucker', 'single', 'p90'].includes(i.familia)).map((i) => i.criar('c', 'C') as Captador)
  expect(captadores.length).toBeGreaterThan(0)
  for (const c of captadores) {
    expect(c.origem.fonte).not.toBe('')
    // Sem medição, fica de fora. Nunca um valor inventado.
    if (c.indutancia) expect(c.indutancia.origem.selo).toBe('Medido')
  }
})

describe('P90', () => {
  it('tem uma bobina, leva o formato ao projeto e sobrevive ao arquivo', () => {
    const c = criarProprio({ ...simples, formato: 'p90' }, 'c', 'Ponte')
    expect(c).toMatchObject({ formato: 'p90', bobinas: [{ resistencia: 8000 }] })
    expect(lerCadastro(gravarCadastro([{ ...simples, formato: 'p90' }]))[0]!.formato).toBe('p90')
    const p = { ...projetoVazio(), pecas: [c], posicoes: { c: { x: 0, y: 0 } } }
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
  })
  it('vem do catálogo sem indutância, que o fabricante não informa', () => {
    const c = captadorDoCatalogo('Seymour Duncan Vintage P90, ponte', 'c', 'Ponte')
    expect(c.origem.selo).toBe('Fabricante')
    expect(c.bobinas.map((b) => b.resistencia)).toEqual([9700])
    expect(c).not.toHaveProperty('indutancia')
  })
})

it('toda família tem peça no catálogo e toda peça tem família', () => {
  for (const f of FAMILIAS) expect(itensDa(f).length).toBeGreaterThan(0)
  for (const i of catalogo) expect(FAMILIAS.map((f) => f.id)).toContain(i.familia)
  expect(new Set(catalogo.map((i) => i.chave)).size).toBe(catalogo.length)
})
