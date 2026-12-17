import { beforeEach, describe, expect, it } from 'vitest'
import { acharItem, copiarPreamp, itemPreampProprio } from '../catalogo/pecas.ts'
import { PREAMPS } from '../catalogo/preamps.ts'
import { validarPreamp } from '../motor/preamp.ts'
import { terminaisDe } from '../motor/testar.ts'
import type { Preamp } from '../motor/tipos.ts'
import { adicionarPeca, ligar, mudarJack, pintarFio } from './editar.ts'
import { gravarProjeto, lerCorDeFio, lerProjeto, projetoVazio } from './esquema.ts'
import { criarPreamp, gravarPreamps, lerPreamps, nomesDosFios, usePreamps, type PreampProprio } from './preamps.ts'
import { nomeDoTerminal } from './textos.ts'

const meu: PreampProprio = {
  id: 'm1', nome: 'Do luthier', entradas: 2, tensoes: [9], fonte: 'conferido',
  controles: [{ id: 'c1', nome: 'Médios', tipo: 'pot', fios: ['1', '2', '3'], resistencia: 50e3, curva: 'linear' }],
  cores: { saida: 'verde', 'c1.1': 'verde/marrom' },
}

describe('catálogo', () => {
  it.each(PREAMPS.map((p) => [p.modelo, p] as const))('%s: válido, e toda cor é de um fio que existe', (modelo, p) => {
    const peca = acharItem(modelo)!.criar('p', 'Preamp') as Preamp
    expect(() => validarPreamp(peca)).not.toThrow()
    const fios = nomesDosFios(peca)
    expect([...fios.keys()]).toEqual(terminaisDe(peca).map((t) => t.slice(2)))
    for (const [fio, cor] of Object.entries(p.cores ?? {})) {
      expect(fios.has(fio) ? '' : fio).toBe('')
      expect(lerCorDeFio(cor)).not.toBeNull()
    }
  })

  it('a cópia abre no cadastro e diz de onde veio', () => {
    const copia = { ...copiarPreamp('Aguilar OBP-1')!, id: 'x' }
    expect(lerPreamps(gravarPreamps([copia]))).toEqual([copia])
    const peca = criarPreamp(copia, 'p', 'Preamp')
    expect(peca.iguais).toEqual([['graves.2', 'agudos.1']])
    expect(peca.origem.selo).toBe('Seu')
    expect(peca.origem.fonte).toContain('Aguilar OBP-1')
  })
})

describe('Meus preamps', () => {
  beforeEach(() => usePreamps.setState({ itens: [] }))

  it('guarda, acha, importa sem repetir e recusa controle inválido', () => {
    usePreamps.getState().guardar(meu)
    expect(acharItem(itemPreampProprio(meu).chave)?.rotulo).toBe('Do luthier')
    expect(usePreamps.getState().importar([{ ...meu, id: 'outro' }])).toBe(0)
    const ruim = { ...meu, controles: [{ ...meu.controles[0]!, fios: ['1'] }] }
    expect(() => lerPreamps(gravarPreamps([ruim]))).toThrow('Lista inválida')
    expect(() => lerPreamps('{"formato":"tonelab-captadores"}')).toThrow('não é uma lista de preamps')
  })
})

describe('na bancada', () => {
  const montado = () => {
    let p = adicionarPeca(projetoVazio(), itemPreampProprio(meu), { x: 0, y: 0 })!.projeto
    p = adicionarPeca(p, acharItem('jack-estereo')!, { x: 0, y: 0 })!.projeto
    return adicionarPeca(p, acharItem('bateria-9')!, { x: 0, y: 0 })!.projeto
  }

  it('o fio nasce com a cor do preamp, listra e tudo; pintar tira a listra; o arquivo vai e volta', () => {
    const p0 = montado()
    const [pre, jack, bat] = p0.pecas.map((x) => x.id)
    let p = ligar(p0, `${pre}.c1.1`, `${pre}.saida`)
    p = ligar(p, `${bat}.menos`, `${jack}.anel`)
    expect(p.fios[0]).toMatchObject({ cor: 'verde', listra: 'marrom' })
    expect(p.fios[1]).toMatchObject({ cor: 'preto' })
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
    expect(pintarFio(p, p.fios[0]!.id, 'azul').fios[0]).not.toHaveProperty('listra')
    expect(nomeDoTerminal(p.pecas, `${pre}.entrada2`)).toBe('Preamp entrada 2')
    expect(nomeDoTerminal(p.pecas, `${pre}.c1.1`)).toBe('Preamp, Médios 1')
  })

  it('voltar a mono solta só os fios do anel, e não cabe um segundo jack', () => {
    const p0 = montado()
    const [pre, jack, bat] = p0.pecas.map((x) => x.id)
    const p = ligar(ligar(p0, `${bat}.menos`, `${jack}.anel`), `${pre}.saida`, `${jack}.ponta`)
    const mono = mudarJack(p, jack!, false)
    expect(mono.fios.map((f) => f.para)).toEqual([`${jack}.ponta`])
    expect(mudarJack(mono, jack!, true).pecas).toEqual(p.pecas)
    expect(adicionarPeca(p, acharItem('jack')!, { x: 0, y: 0 })).toBeNull()
  })
})
