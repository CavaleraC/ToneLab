import { describe, expect, it } from 'vitest'
import { medirEntre, terminaisDe, testar } from './testar.ts'
import type { Bateria, Captador, Circuito, Estado, Jack, Origem, Peca, Preamp } from './tipos.ts'

const origem: Origem = { selo: 'Aproximado', fonte: 'Exemplo do teste' }
/** Dados da ficha EMG 0230-0127. */
const emg = (id = 'c', mais: Partial<Captador> = {}): Captador => ({
  tipo: 'captador', id, nome: id, origem, formato: 'soapbar',
  bobinas: [{ id: 'a', nome: 'North Coil' }, { id: 'b', nome: 'South Coil' }],
  ativo: { saida: 10e3, tensaoMaxima: 27, potenciometro: 25e3, cordasSoltas: true },
  ...mais,
})
const passivo = (id: string): Captador => ({ tipo: 'captador', id, nome: id, origem, bobinas: [{ id: 'a', nome: 'Bobina', resistencia: 8000 }] })
const pot = (id: string, resistencia = 25e3, funcao: 'volume' | 'tone' = 'volume'): Peca => ({
  tipo: 'potenciometro', id, nome: id, funcao, resistencia, curva: 'audio10', origem, origemCurva: origem,
})
const bateria = (tensao: 9 | 18 = 9, id = 'b'): Bateria => ({ tipo: 'bateria', id, nome: id, tensao, origem })
const jack: Jack = { tipo: 'jack', id: 'j', nome: 'j', estereo: true }
const ponte: Peca = { tipo: 'ponto', id: 'ponte', nome: 'Ponte das cordas', aterramento: true, formato: 'ponte' }
const balanco = (aceita: Preamp['aceita'] = 'ativo'): Preamp => ({
  tipo: 'preamp', id: 'p', nome: 'p', entradas: 2, tensoes: [9, 18], aceita, controles: [], origem,
})

type Fios = Circuito['fios']
const energia = (c: string): Fios => [[`${c}.terra`, 'j.manga'], [`${c}.mais`, 'b.mais']]
/** Um captador, volume e jack, como no diagrama 2 da ficha. */
const simples: Circuito = {
  pecas: [emg(), pot('v'), bateria(), jack],
  fios: [['c.sinal', 'v.3'], ['v.1', 'j.manga'], ['v.2', 'j.ponta'], ...energia('c'), ['b.menos', 'j.anel']],
}
/** Dois captadores no balanço. */
const dois = (x: Captador, y: Captador, aceita?: Preamp['aceita']): Circuito => ({
  pecas: [x, y, balanco(aceita), bateria(), jack],
  fios: [
    ...[x, y].flatMap((c, i): Fios =>
      c.ativo
        ? [[`${c.id}.sinal`, `p.entrada${i + 1}`], ...energia(c.id)]
        : [[`${c.id}.a.mais`, `p.entrada${i + 1}`], [`${c.id}.a.menos`, 'j.manga']],
    ),
    ['p.saida', 'j.ponta'], ['p.terra', 'j.manga'], ['p.mais', 'b.mais'], ['b.menos', 'j.anel'],
  ],
})

const sem = (c: Circuito, ...pontas: string[]): Circuito => ({ ...c, fios: c.fios.filter((f) => !pontas.some((t) => f.includes(t))) })
const com = (c: Circuito, ...fios: Fios): Circuito => ({ ...c, fios: [...c.fios, ...fios] })
const trocar = (c: Circuito, peca: Peca): Circuito => ({ ...c, pecas: c.pecas.map((p) => (p.id === peca.id ? peca : p)) })
const diz = (c: Circuito, e?: Estado) => testar(c, e).diagnosticos.map((d) => `${d.gravidade} ${d.codigo}`)
const situacoes = (c: Circuito) => testar(c).bobinas.map((b) => b.situacao)
const NORMAL = 'info ativo-sem-leitura'

describe('captador ativo com volume', () => {
  it('tem três terminais e acende as duas bobinas, sem leitura no jack', () => {
    expect(terminaisDe(emg())).toEqual(['c.sinal', 'c.terra', 'c.mais'])
    const r = testar(simples)
    expect(diz(simples)).toEqual([NORMAL])
    expect(r).toMatchObject({ leitura: null, ativo: true, unioes: {} })
    expect(r.bobinas.map((b) => [b.situacao, b.polaridade, b.nivel])).toEqual([['ativa', 1, 1], ['ativa', 1, 1]])
  })

  it('o volume cala no zero', () => {
    expect(diz(simples, { giros: { v: 0 } })).toContain('info volume-fechado')
  })

  it('o ohmímetro não inventa valor entre o sinal e o terra', () => {
    expect(medirEntre({ pecas: [emg()], fios: [] }, {}, 'c.sinal', 'c.terra')).toBeNull()
  })

  it('sem energia não soa, e o aviso diz o porquê', () => {
    const c = sem(simples, 'c.mais')
    expect(diz(c)).toContain('erro sem-energia')
    expect(situacoes(c)).toEqual(['sem-sinal', 'sem-sinal'])
  })

  it('terra solto, bateria invertida e bateria sempre ligada', () => {
    expect(diz(sem(simples, 'c.terra'))).toContain('erro sem-terra')
    const invertida = com(sem(simples, 'b.mais', 'b.menos'), ['c.mais', 'b.menos'], ['b.mais', 'j.anel'])
    expect(diz(invertida)).toContain('erro bateria-invertida')
    expect(situacoes(invertida)).toEqual(['sem-sinal', 'sem-sinal'])
    expect(diz(com(sem(simples, 'j.anel'), ['b.menos', 'j.manga']))).toContain('aviso bateria-sempre-ligada')
  })

  it('18 V pode; acima do máximo, avisa', () => {
    expect(diz(trocar(simples, bateria(18)))).toEqual([NORMAL])
    const serie: Circuito = {
      pecas: [...trocar(simples, bateria(18)).pecas, bateria(18, 'b2')],
      fios: [...sem(simples, 'b.menos').fios, ['b.menos', 'b2.mais'], ['b2.menos', 'j.anel']],
    }
    expect(diz(serie)).toContain('aviso tensao-errada')
  })

  it('sinal solto', () => {
    const r = testar(sem(simples, 'c.sinal'))
    expect(r.diagnosticos.find((d) => d.codigo === 'terminal-solto')?.alvos).toContain('c.sinal')
  })

  it('polaridade invertida em um de dois', () => {
    const c = dois(emg('x'), emg('y', { polaridadeInvertida: true }))
    expect(diz(c)).toContain('aviso fora-de-fase')
  })
})

describe('o que o manual pede', () => {
  it('potenciômetro de 25 kΩ', () => {
    expect(diz(trocar(simples, pot('v', 250e3)))).toEqual([NORMAL, 'aviso pot-do-ativo'])
    const semValor = trocar(trocar(simples, pot('v', 250e3)), emg('c', { ativo: {} }))
    expect(diz(semValor)).toEqual([NORMAL])
  })

  it('as cordas ficam fora do terra só se todos os captadores pedem', () => {
    const naPonte = com({ ...simples, pecas: [...simples.pecas, ponte] }, ['ponte', 'j.manga'])
    expect(diz(naPonte)).toEqual([NORMAL, 'aviso cordas-no-terra'])
    // Solta, é como o manual quer.
    expect(diz(sem(naPonte, 'ponte'))).toEqual([NORMAL])
    const misto = dois(emg('x'), passivo('y'), 'ambos')
    expect(diz(com({ ...misto, pecas: [...misto.pecas, ponte] }, ['ponte', 'j.manga']))).toEqual([NORMAL])
  })
})

describe('captador que o preamp aceita', () => {
  it('B118: dois ativos passam, um passivo avisa', () => {
    expect(diz(dois(emg('x'), emg('y')))).toEqual([NORMAL])
    expect(situacoes(dois(emg('x'), emg('y')))).toEqual(['ativa', 'ativa', 'ativa', 'ativa'])
    expect(diz(dois(emg('x'), passivo('y')))).toEqual(['aviso captador-incompativel', NORMAL])
  })

  it('B125: um de cada', () => {
    expect(diz(dois(emg('x'), passivo('y'), 'ambos'))).toEqual([NORMAL])
  })

  it('só passivo, e recebe um ativo', () => {
    expect(diz(dois(emg('x'), passivo('y'), 'passivo'))).toContain('aviso captador-incompativel')
  })
})

it('captador passivo sem valor, ou ativo com valor, não é aceito', () => {
  const { ativo: _, ...semAtivo } = emg()
  expect(() => testar(trocar(simples, semAtivo))).toThrow()
  expect(() => testar(trocar(simples, emg('c', { bobinas: [{ id: 'a', nome: 'a', resistencia: 8000 }] })))).toThrow()
})
