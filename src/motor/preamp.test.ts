import { describe, expect, it } from 'vitest'
import { medirEntre, terminaisDe, testar } from './testar.ts'
import { ErroDeCircuito, type Bateria, type Circuito, type Estado, type Jack, type Origem, type Peca, type Preamp } from './tipos.ts'

const origem: Origem = { selo: 'Aproximado', fonte: 'Exemplo do teste' }
const ima = (id = 'c'): Peca => ({ tipo: 'captador', id, nome: id, origem, bobinas: [{ id: 'a', nome: 'Bobina', resistencia: 8000 }] })
const pot = (id: string, resistencia = 250e3, funcao: 'volume' | 'tone' | 'outro' = 'volume'): Peca => ({
  tipo: 'potenciometro', id, nome: id, funcao, resistencia, curva: 'audio10', origem, origemCurva: origem,
})
const bateria = (tensao: 9 | 18 = 18, id = 'b'): Bateria => ({ tipo: 'bateria', id, nome: id, tensao, origem })
const jack: Jack = { tipo: 'jack', id: 'j', nome: 'j', estereo: true }
const mini: Peca = {
  tipo: 'chave', id: 's', nome: 's', formato: 'mini', terminais: ['A0', 'A1', 'A2', 'B0', 'B1', 'B2'],
  posicoes: [1, 2].map((n) => ({ nome: `${n}`, contatos: [['A0', `A${n}`], ['B0', `B${n}`]] })),
}

/** Fios e potenciômetros do manual do OBP-1, página 1. */
const obp1 = (mais: Partial<Preamp> = {}): Preamp => ({
  tipo: 'preamp', id: 'p', nome: 'p', entradas: 1, tensoes: [18], origem,
  controles: [
    { id: 'graves', nome: 'Graves', tipo: 'pot', fios: ['1', '2'], resistencia: 25e3, curva: 'audio10' },
    { id: 'agudos', nome: 'Agudos', tipo: 'pot', fios: ['1', '2', '3'], resistencia: 25e3, curva: 'audio10' },
  ],
  iguais: [['graves.2', 'agudos.1']],
  ...mais,
})
type Fios = Circuito['fios']
const controles: Fios = [
  ['p.graves.1', 'g.1'], ['p.graves.2', 'g.2'], ['p.agudos.1', 't.1'], ['p.agudos.2', 't.2'], ['p.agudos.3', 't.3'],
]
const completo: Circuito = {
  pecas: [ima(), pot('v'), obp1(), pot('g', 25e3, 'outro'), pot('t', 25e3, 'outro'), bateria(), jack],
  fios: [
    ['c.a.mais', 'v.2'], ['c.a.menos', 'j.manga'], ['v.1', 'j.manga'], ['v.3', 'p.entrada'],
    ['p.saida', 'j.ponta'], ['p.terra', 'j.manga'], ['p.mais', 'b.mais'], ['b.menos', 'j.anel'],
    ...controles,
  ],
}
/** Sem controles por fio, para olhar só o resto. */
const simples: Circuito = {
  pecas: completo.pecas.filter((p) => !['g', 't'].includes(p.id)).map((p) => (p.id === 'p' ? obp1({ controles: [], iguais: [] }) : p)),
  fios: completo.fios.filter((f) => !controles.includes(f)),
}

const sem = (c: Circuito, ...pontas: string[]): Circuito => ({ ...c, fios: c.fios.filter((f) => !pontas.some((t) => f.includes(t))) })
const com = (c: Circuito, ...fios: Fios): Circuito => ({ ...c, fios: [...c.fios, ...fios] })
const trocar = (c: Circuito, peca: Peca): Circuito => ({ ...c, pecas: c.pecas.map((p) => (p.id === peca.id ? peca : p)) })
const diz = (c: Circuito, e?: Estado) => testar(c, e).diagnosticos.map((d) => `${d.gravidade} ${d.codigo}`)
const NORMAL = 'info preamp-sem-leitura'

describe('OBP-1 com um captador e volume', () => {
  it('funciona, sem leitura no jack', () => {
    const r = testar(completo)
    expect(diz(completo)).toEqual([NORMAL])
    expect(r).toMatchObject({ leitura: null, ativo: true })
    expect(r.bobinas).toEqual([{ captador: 'c', bobina: 'a', situacao: 'ativa', polaridade: 1, nivel: 1 }])
  })

  it('terminais do preamp, da bateria e do jack estéreo', () => {
    expect(terminaisDe(obp1())).toEqual([
      'p.entrada', 'p.saida', 'p.terra', 'p.mais', 'p.graves.1', 'p.graves.2', 'p.agudos.1', 'p.agudos.2', 'p.agudos.3',
    ])
    expect(terminaisDe(obp1({ entradas: 2, controles: [] })).slice(0, 2)).toEqual(['p.entrada1', 'p.entrada2'])
    expect(terminaisDe(bateria())).toEqual(['b.mais', 'b.menos'])
    expect(terminaisDe(jack)).toEqual(['j.ponta', 'j.anel', 'j.manga'])
    expect(terminaisDe({ tipo: 'jack', id: 'j', nome: 'j' })).toEqual(['j.ponta', 'j.manga'])
  })

  it('o volume cala no zero, e o sinal cai com o giro', () => {
    expect(diz(completo, { giros: { v: 0 } })).toContain('info volume-fechado')
    const { nivel } = testar(completo, { giros: { v: 0.5 } }).bobinas[0]!
    expect(nivel).toBeGreaterThan(0)
    expect(nivel).toBeLessThan(1)
  })

  it('volume depois do preamp também funciona', () => {
    const depois = com(sem(simples, 'v.2', 'v.3'), ['c.a.mais', 'p.entrada'], ['p.saida', 'v.3'], ['v.2', 'j.ponta'])
    const c = { ...depois, fios: depois.fios.filter((f) => !(f[0] === 'p.saida' && f[1] === 'j.ponta')) }
    expect(diz(c)).toEqual([NORMAL])
    expect(diz(c, { giros: { v: 0 } })).toContain('info volume-fechado')
  })

  it('tone passivo antes do preamp: com capacitor passa, sem ele é erro', () => {
    const tone = (fim: Fios, mais: Peca[] = []): Circuito => ({
      pecas: [...simples.pecas, pot('tom', 250e3, 'tone'), ...mais],
      fios: [...simples.fios, ['v.3', 'tom.2'], ...fim],
    })
    const cap: Peca = { tipo: 'capacitor', id: 'k', nome: 'k', capacitancia: 22e-9, origem }
    expect(diz(tone([['tom.1', 'k.a'], ['k.b', 'j.manga']], [cap]))).toEqual([NORMAL])
    expect(diz(tone([['tom.1', 'j.manga']]))).toContain('erro tone-sem-capacitor')
  })
})

describe('energia', () => {
  it('sem bateria, ou com um fio dela solto, a bobina apaga', () => {
    for (const c of [{ pecas: simples.pecas.filter((p) => p.id !== 'b'), fios: sem(simples, 'b.mais', 'b.menos').fios }, sem(simples, 'b.menos'), sem(simples, 'p.mais')]) {
      expect(diz(c)).toContain('erro preamp-sem-energia')
      expect(testar(c).bobinas[0]).toMatchObject({ situacao: 'sem-sinal', nivel: 0 })
    }
  })

  it('invertida, em curto e com a tensão errada', () => {
    const invertida = com(sem(simples, 'b.mais', 'b.menos'), ['p.mais', 'b.menos'], ['b.mais', 'j.anel'])
    expect(diz(invertida)).toContain('erro bateria-invertida')
    expect(testar(invertida).bobinas[0]!.situacao).toBe('sem-sinal')
    expect(diz(com(simples, ['b.mais', 'b.menos']))).toContain('erro bateria-em-curto')
    expect(diz(trocar(simples, bateria(9)))).toEqual(['aviso tensao-errada', NORMAL])
    expect(diz(trocar(trocar(simples, bateria(9)), obp1({ tensoes: [], controles: [], iguais: [] })))).toEqual([NORMAL])
  })

  it('duas de 9 V: em série dão 18, em paralelo 9, e uma contra a outra é curto', () => {
    const base = sem(simples, 'b.mais', 'b.menos')
    const duas = (...fios: Fios): Circuito => ({
      pecas: [...base.pecas.filter((p) => p.id !== 'b'), bateria(9), bateria(9, 'b2')],
      fios: [...base.fios, ...fios],
    })
    expect(diz(duas(['b.mais', 'p.mais'], ['b.menos', 'b2.mais'], ['b2.menos', 'j.anel']))).toEqual([NORMAL])
    expect(diz(duas(['b.mais', 'p.mais'], ['b.menos', 'j.anel'], ['b2.mais', 'b.mais'], ['b2.menos', 'b.menos']))).toEqual(['aviso tensao-errada', NORMAL])
    expect(diz(duas(['b.mais', 'p.mais'], ['b.menos', 'j.anel'], ['b2.menos', 'b.mais'], ['b2.mais', 'b.menos']))).toContain('erro bateria-em-curto')
  })

  it('negativo direto no terra gasta a bateria sem parar, mas funciona', () => {
    const direto = com(sem(simples, 'b.menos'), ['b.menos', 'p.terra'])
    expect(diz(direto)).toEqual(['aviso bateria-sempre-ligada', NORMAL])
    const mono = trocar(direto, { tipo: 'jack', id: 'j', nome: 'j' })
    expect(diz(mono)).toEqual(['aviso bateria-sempre-ligada', NORMAL])
    expect(testar(mono).diagnosticos[0]!.mensagem).toContain('estéreo')
  })

  it('terra do preamp solto acusa o terra, não a bateria', () => {
    const c = sem(simples, 'p.terra')
    expect(diz(c)).toContain('erro preamp-sem-terra')
    expect(diz(c)).not.toContain('erro preamp-sem-energia')
  })
})

describe('entrada e saída', () => {
  it('trocadas', () => {
    const c = com(sem(simples, 'p.entrada', 'p.saida'), ['v.3', 'p.saida'], ['p.entrada', 'j.ponta'])
    expect(diz(c)).toContain('erro preamp-trocado')
    expect(diz(c)).not.toContain('erro preamp-sem-entrada')
    expect(diz(c)).not.toContain('erro preamp-sem-saida')
  })

  it('soltas, unidas e no terra, sem o aviso genérico de circuito aberto', () => {
    expect(diz(sem(simples, 'p.entrada'))).toContain('erro preamp-sem-entrada')
    expect(diz(com(simples, ['p.entrada', 'p.terra']))).toContain('erro preamp-sem-entrada')
    expect(diz(sem(simples, 'p.saida'))).toContain('erro preamp-sem-saida')
    expect(diz(com(simples, ['p.entrada', 'p.saida']))).toContain('erro preamp-unido')
    for (const c of [sem(simples, 'p.entrada'), sem(simples, 'p.saida')]) {
      expect(diz(c).filter((d) => d.includes('circuito-aberto') || d.includes('sem-captador'))).toEqual([])
    }
    expect(diz(com(simples, ['j.ponta', 'j.manga']))).toContain('erro curto-no-jack')
  })

  it('duas entradas: cada uma é conferida', () => {
    const dois = obp1({ entradas: 2, controles: [], iguais: [] })
    const c: Circuito = {
      pecas: [ima(), ima('d'), dois, bateria(), jack],
      fios: [
        ['c.a.mais', 'p.entrada1'], ['d.a.mais', 'p.entrada2'], ['c.a.menos', 'j.manga'], ['d.a.menos', 'j.manga'],
        ['p.saida', 'j.ponta'], ['p.terra', 'j.manga'], ['p.mais', 'b.mais'], ['b.menos', 'j.anel'],
      ],
    }
    expect(diz(c)).toEqual([NORMAL])
    expect(testar(c).bobinas.map((b) => b.situacao)).toEqual(['ativa', 'ativa'])
    const invertido = com(sem(c, 'd.a.mais', 'd.a.menos'), ['d.a.menos', 'p.entrada2'], ['d.a.mais', 'j.manga'])
    expect(diz(invertido)).toContain('aviso fora-de-fase')
    expect(diz(sem(c, 'p.entrada2'))).toContain('aviso preamp-sem-entrada')
  })

  it('captador passivo em entrada só para ativos', () => {
    expect(diz(trocar(simples, obp1({ controles: [], iguais: [], aceita: 'ativo' })))).toContain('aviso captador-incompativel')
  })

  it('dois preamps em sequência', () => {
    const outro = { ...obp1({ controles: [], iguais: [] }), id: 'q', nome: 'q' }
    const base = sem(simples, 'p.saida')
    const c: Circuito = {
      pecas: [...base.pecas, outro],
      fios: [...base.fios, ['p.saida', 'q.entrada'], ['q.saida', 'j.ponta'], ['q.terra', 'j.manga'], ['q.mais', 'b.mais']],
    }
    expect(diz(c)).toEqual([NORMAL])
    expect(testar(c).bobinas[0]!.situacao).toBe('ativa')
  })
})

describe('chave de bypass do manual, página 3', () => {
  const base = sem(simples, 'p.entrada', 'p.saida')
  const bypass: Circuito = {
    pecas: [...base.pecas, mini],
    fios: [
      ...base.fios,
      ['p.entrada', 's.A0'], ['s.A1', 'v.3'], ['s.A2', 'j.manga'], ['j.ponta', 's.B0'], ['s.B1', 'p.saida'], ['s.B2', 'v.3'],
    ],
  }
  it('ativo na posição 1 e, na 2, a leitura do captador volta', () => {
    expect(diz(bypass)).toEqual([NORMAL])
    const passivo = testar(bypass, { chaves: { s: 2 } })
    expect(passivo.diagnosticos).toEqual([])
    expect(passivo.ativo).toBe(false)
    expect(passivo.leitura).toBeCloseTo(1 / (1 / 8000 + 1 / 250e3), 0)
  })
  it('no modo passivo soa mesmo sem bateria, mas o erro continua à vista', () => {
    const r = testar(sem(bypass, 'b.mais'), { chaves: { s: 2 } })
    expect(r.bobinas[0]!.situacao).toBe('ativa')
    expect(r.diagnosticos.map((d) => d.codigo)).toContain('preamp-sem-energia')
  })
})

describe('controles', () => {
  it('os dois fios laranja podem ser trocados entre si', () => {
    const c = com(sem(completo, 'p.graves.2', 'p.agudos.1'), ['p.graves.2', 't.1'], ['p.agudos.1', 'g.2'])
    expect(diz(c)).toEqual([NORMAL])
  })

  it('fio solto, em outro pino, invertido e unido a outro', () => {
    expect(diz(sem(completo, 'p.agudos.2'))).toContain('aviso controle-solto')
    const errado = com(sem(completo, 'p.agudos.2', 'p.agudos.3'), ['p.agudos.2', 't.3'], ['p.agudos.3', 't.2'])
    expect(diz(errado)).toContain('erro controle-errado')
    const invertido = com(sem(completo, 'p.agudos.1', 'p.agudos.3'), ['p.agudos.1', 't.3'], ['p.agudos.3', 't.1'])
    expect(diz(invertido)).toContain('aviso controle-invertido')
    expect(diz(invertido)).not.toContain('erro controle-errado')
    expect(diz(com(completo, ['p.agudos.3', 'p.terra']))).toContain('erro controle-errado')
    expect(diz(com(completo, ['p.agudos.2', 'p.agudos.3']))).toContain('erro controle-errado')
  })

  it('potenciômetro de outro valor, e potenciômetro de controle não é julgado como volume', () => {
    expect(diz(trocar(completo, pot('g', 500e3, 'outro')))).toEqual(['aviso controle-valor', NORMAL])
    expect(diz(trocar(completo, pot('g', 25e3, 'tone')))).toEqual([NORMAL])
    expect(diz(trocar(completo, pot('g', 25e3, 'volume')), { giros: { g: 0 } })).toEqual([NORMAL])
  })

  const meio = (opcional: boolean) => obp1({
    iguais: [],
    controles: [{ id: 'meio', nome: '400/800 Hz', tipo: 'chave', fios: ['a1', 'a2', 'b1', 'b2'], ...(opcional && { opcional: true as const }) }],
  })
  const comChave = (fios: Fios, opcional = true): Circuito => ({
    pecas: [...trocar(simples, meio(opcional)).pecas, mini], fios: [...simples.fios, ...fios],
  })
  it('chave de dois pares: certa, solta e errada', () => {
    const certa: Fios = [['p.meio.a1', 's.A0'], ['p.meio.a2', 's.A1'], ['p.meio.b1', 's.B0'], ['p.meio.b2', 's.B1']]
    expect(diz(comChave(certa))).toEqual([NORMAL])
    expect(diz(comChave(certa), { chaves: { s: 2 } })).toEqual([NORMAL])
    expect(diz(comChave([]))).toEqual([NORMAL])
    expect(diz(comChave([], false))).toEqual(['aviso controle-solto', NORMAL])
    expect(diz(comChave(certa.slice(0, 3)))).toContain('aviso controle-solto')
    // Os pares cruzados: a chave une um fio de cada par.
    expect(diz(comChave([['p.meio.a1', 's.A0'], ['p.meio.b1', 's.A1'], ['p.meio.a2', 's.B0'], ['p.meio.b2', 's.B1']]))).toContain('erro controle-errado')
    // Um par fecha na posição 1 e o outro na 2.
    expect(diz(comChave([...certa.slice(0, 3), ['p.meio.b2', 's.B2']]))).toContain('erro controle-errado')
  })
})

describe('ohmímetro e validação', () => {
  it('mede sem plugue, com o preamp e a bateria abertos', () => {
    expect(medirEntre(completo, undefined, 'j.anel', 'j.manga')).toBeNull()
    expect(medirEntre(completo, undefined, 'p.entrada', 'p.saida')).toBeNull()
    expect(medirEntre(completo, undefined, 'b.mais', 'b.menos')).toBeNull()
    expect(medirEntre(completo, undefined, 'p.agudos.1', 'p.agudos.3')).toBeCloseTo(25e3)
  })

  it('recusa controles malformados', () => {
    const recusa = (p: Partial<Preamp>) => expect(() => testar(trocar(simples, obp1({ iguais: [], ...p })))).toThrow(ErroDeCircuito)
    const c = (mais: object) => ({ id: 'x', nome: 'x', tipo: 'pot' as const, fios: ['1', '2'], ...mais })
    recusa({ controles: [c({}), c({})] })
    recusa({ controles: [c({ fios: ['1', '4'] })] })
    recusa({ controles: [c({ fios: ['2', '2'] })] })
    recusa({ controles: [c({ tipo: 'chave', fios: ['a1', 'b1'] })] })
    recusa({ controles: [c({ tipo: 'placa' })] })
    recusa({ controles: [c({ resistencia: 0 })] })
    recusa({ controles: [], iguais: [['x.1', 'y.1']] })
  })

  it('circuito sem preamp segue igual', () => {
    const r = testar({ pecas: [ima(), { tipo: 'jack', id: 'j', nome: 'j' }], fios: [['c.a.mais', 'j.ponta'], ['c.a.menos', 'j.manga']] })
    expect(r).toMatchObject({ ativo: false, diagnosticos: [] })
    expect(r.leitura).toBeCloseTo(8000)
  })
})
