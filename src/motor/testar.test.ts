import { describe, expect, it } from 'vitest'
import { hsh } from '../modelos/hsh.ts'
import { testar } from './testar.ts'
import { ErroDeCircuito, type Circuito, type Origem, type Peca, type ResultadoTeste } from './tipos.ts'

const origem: Origem = { selo: 'Aproximado', fonte: 'teste' }
const single = (id: string, resistencia: number): Peca => ({
  tipo: 'captador', id, nome: id, bobinas: [{ id: 'a', nome: 'a', resistencia }], origem,
})
const pot = (id: string, curva: 'linear' | 'audio10' = 'linear', funcao: 'volume' | 'tone' | 'outro' = 'volume'): Peca => ({
  tipo: 'potenciometro', id, nome: id, resistencia: 500e3, curva, funcao, origem, origemCurva: origem,
})
const cap = (id: string, capacitancia: number): Peca => ({ tipo: 'capacitor', id, nome: id, capacitancia, origem })
const jack: Peca = { tipo: 'jack', id: 'jack', nome: 'Jack' }

const ativas = (r: ResultadoTeste) =>
  r.bobinas.filter((b) => b.situacao === 'ativa').map((b) => `${b.captador}.${b.bobina}`)
const codigos = (r: ResultadoTeste) => r.diagnosticos.map((d) => d.codigo)
const kohms = (r: ResultadoTeste) => (r.leitura === null ? null : r.leitura / 1000)
const semFio = (c: Circuito, a: string, b: string): Circuito => {
  const fios = c.fios.filter(([x, y]) => !(x === a && y === b))
  if (fios.length !== c.fios.length - 1) throw new Error(`fio ${a} - ${b} não existe no modelo`)
  return { ...c, fios }
}
const comFio = (c: Circuito, a: string, b: string): Circuito => ({ ...c, fios: [...c.fios, [a, b]] })
const meioInvertido = comFio(
  comFio(semFio(semFio(hsh, 'meio.a.mais', 'chave.A2'), 'meio.a.menos', 'terra'), 'meio.a.menos', 'chave.A2'),
  'meio.a.mais', 'terra',
)

describe('HSH da seção 2 do plano', () => {
  it.each([
    [1, 16.43, ['ponte.a', 'ponte.b']],
    [2, 3.62, ['ponte.a', 'meio.a']],
    [3, 6.32, ['meio.a']],
    [4, 3.14, ['meio.a', 'braco.a']],
    [5, 12.19, ['braco.a', 'braco.b']],
  ])('posição %i lê %f kΩ', (pos, esperado, bobinas) => {
    const r = testar(hsh, { chaves: { chave: pos } })
    expect(kohms(r)).toBeCloseTo(esperado, 2)
    expect(ativas(r)).toEqual(bobinas)
    expect(r.bobinas).toHaveLength(5)
    expect(r.diagnosticos).toEqual([])
  })

  it('no split, a outra bobina está em curto, e não com defeito', () => {
    const r = testar(hsh, { chaves: { chave: 2 } })
    expect(r.bobinas.find((b) => b.captador === 'ponte' && b.bobina === 'b')).toMatchObject({
      situacao: 'curto', polaridade: 0,
    })
  })

  it('sem estado, usa posição 1 e tudo aberto', () => {
    expect(kohms(testar(hsh))).toBeCloseTo(16.43, 2)
  })

  it('tone fechado não muda a leitura nem apaga bobinas', () => {
    const r = testar(hsh, { giros: { tone: 0 } })
    expect(kohms(r)).toBeCloseTo(16.43, 2)
    expect(ativas(r)).toEqual(['ponte.a', 'ponte.b'])
  })
})

describe('casos de erro', () => {
  it('volume fechado lê 0 e não é defeito', () => {
    const r = testar(hsh, { giros: { volume: 0 } })
    expect(r.leitura).toBe(0)
    expect(ativas(r)).toEqual([])
    expect(codigos(r)).toEqual(['volume-fechado'])
    expect(r.diagnosticos[0]).toMatchObject({ gravidade: 'info', alvos: ['volume'] })
  })

  it('captador solto lê o valor do potenciômetro', () => {
    const r = testar(semFio(hsh, 'ponte.a.mais', 'chave.A1'))
    expect(kohms(r)).toBeCloseTo(500, 2)
    expect(ativas(r)).toEqual([])
    expect(codigos(r).sort()).toEqual(['sem-captador', 'terminal-solto'])
    expect(r.diagnosticos.find((d) => d.codigo === 'terminal-solto')?.alvos).toEqual(['ponte.a.mais'])
  })

  it('captador sem terra', () => {
    const r = testar(semFio(hsh, 'meio.a.menos', 'terra'), { chaves: { chave: 3 } })
    expect(kohms(r)).toBeCloseTo(500, 2)
    expect(codigos(r).sort()).toEqual(['sem-captador', 'terminal-solto'])
  })

  it('meio invertido: mesma leitura, fora de fase', () => {
    const r = testar(meioInvertido, { chaves: { chave: 2 } })
    expect(kohms(r)).toBeCloseTo(3.62, 2)
    expect(ativas(r)).toEqual(['ponte.a', 'meio.a'])
    expect(codigos(r)).toEqual(['fora-de-fase'])
    const p = r.bobinas.filter((b) => b.situacao === 'ativa').map((b) => b.polaridade)
    expect(p[0]! * p[1]!).toBe(-1)
  })

  it('meio invertido sozinho não é fora de fase', () => {
    expect(codigos(testar(meioInvertido, { chaves: { chave: 3 } }))).toEqual([])
  })

  it('fio quente encostado no terra', () => {
    const r = testar(comFio(hsh, 'volume.2', 'terra'))
    expect(r.leitura).toBe(0)
    expect(codigos(r)).toEqual(['curto-no-jack'])
  })

  it('entrada do volume no terra: lê 0 no máximo, e a causa é a fiação', () => {
    const r = testar(comFio(hsh, 'volume.3', 'terra'))
    expect(r.leitura).toBe(0)
    expect(codigos(r)).toEqual(['curto-no-jack'])
  })

  it('jack sem fio na ponta', () => {
    const r = testar(semFio(hsh, 'volume.2', 'jack.ponta'))
    expect(r.leitura).toBeNull()
    expect(ativas(r)).toEqual([])
    expect(codigos(r).sort()).toEqual(['circuito-aberto', 'terminal-solto'])
  })
})

describe('defeitos que pareciam normais (revisão da fase 1)', () => {
  const trocar = (c: Circuito, de: string, para: string): Circuito => ({
    ...c, fios: c.fios.map(([a, b]) => [a === de ? para : a, b === de ? para : b]),
  })
  const volumeInvertido = trocar(trocar(trocar(hsh, 'volume.1', 'x'), 'volume.3', 'volume.1'), 'x', 'volume.3')

  it.each([0, 0.5, 1])('volume ligado ao contrário, giro %f', (volume) => {
    expect(codigos(testar(volumeInvertido, { giros: { volume } }))).toEqual(['potenciometro-invertido'])
  })

  it.each([[0, 0], [0, 1], [1, 0], [1, 1], [0.5, 0.5]])('capacitor em curto, volume %f e tone %f', (volume, tone) => {
    const c = codigos(testar(comFio(hsh, 'cap.a', 'cap.b'), { giros: { volume, tone } }))
    expect(c).toContain('tone-sem-capacitor')
    expect(c).not.toContain('curto-no-jack')
  })

  it('volume no zero não esconde fio faltando', () => {
    const r = testar(semFio(hsh, 'chave.A0', 'volume.3'), { giros: { volume: 0 } })
    expect(codigos(r)).toContain('sem-captador')
    expect(codigos(r)).not.toContain('volume-fechado')
  })

  it('captador da posição 2 ligado só a uma emenda sem saída', () => {
    const base = semFio(hsh, 'meio.a.mais', 'chave.A2')
    const c = comFio({ ...base, pecas: [...base.pecas, { tipo: 'ponto', id: 'emenda', nome: 'Emenda' }] }, 'meio.a.mais', 'emenda')
    const r = testar(c, { chaves: { chave: 2 } })
    expect(r.diagnosticos).toMatchObject([{ codigo: 'terminal-solto', alvos: ['meio.a.mais'] }])
  })

  it('captador com os dois fios ligados só entre si', () => {
    const c = comFio(semFio(semFio(hsh, 'meio.a.mais', 'chave.A2'), 'meio.a.menos', 'terra'), 'meio.a.mais', 'meio.a.menos')
    const r = testar(c, { chaves: { chave: 2 } })
    expect(r.diagnosticos).toMatchObject([{ codigo: 'terminal-solto', alvos: ['meio.a.mais', 'meio.a.menos'] }])
  })

  it('volume sem terra ou com a saída no terminal errado não fecha', () => {
    expect(codigos(testar(semFio(hsh, 'volume.1', 'terra')))).toEqual(['volume-nao-fecha'])
    expect(codigos(testar(trocar(hsh, 'volume.2', 'volume.3')))).toEqual(['volume-nao-fecha'])
  })

  it('fora de fase aponta só a bobina invertida', () => {
    const r = testar(semFio(meioInvertido, 'chave.B2', 'terra'), { chaves: { chave: 2 } })
    expect(ativas(r)).toEqual(['ponte.a', 'ponte.b', 'meio.a'])
    expect(r.diagnosticos).toMatchObject([{ codigo: 'fora-de-fase', alvos: ['meio.a'] }])
  })

  it('ponta e manga trocadas', () => {
    const c = trocar(trocar(trocar(hsh, 'jack.ponta', 'x'), 'jack.manga', 'jack.ponta'), 'x', 'jack.manga')
    expect(codigos(testar(c))).toEqual(['jack-invertido'])
  })

  it('capacitor do tone sem terra', () => {
    expect(testar(semFio(hsh, 'cap.b', 'terra')).diagnosticos).toMatchObject([{ codigo: 'terminal-solto', alvos: ['cap.b'] }])
  })
})

describe('dois volumes', () => {
  const dois = (entrada: string, saida: string, trocado?: string): Circuito => {
    const t = (v: string, n: string) => `${v}.${v === trocado ? { '1': '3', '3': '1', '2': '2' }[n] : n}`
    return {
      pecas: [single('p', 8e3), single('q', 7e3), pot('v1'), pot('v2'), jack],
      fios: [['p', 'v1'], ['q', 'v2']].flatMap(([c, v]): [string, string][] => [
        [`${c}.a.mais`, t(v!, entrada)], [t(v!, saida), 'jack.ponta'],
        [t(v!, '1'), 'jack.manga'], [`${c}.a.menos`, 'jack.manga'],
      ]),
    }
  }

  it('estilo Les Paul: um volume no zero cala os dois', () => {
    const c = dois('3', '2')
    expect(codigos(testar(c))).toEqual([])
    expect(testar(c, { giros: { v1: 0 } }).diagnosticos).toMatchObject([{ codigo: 'volume-fechado', alvos: ['v1'] }])
    expect(testar(c, { giros: { v1: 0, v2: 0 } }).diagnosticos).toMatchObject([{ codigo: 'volume-fechado', alvos: ['v1', 'v2'] }])
  })

  it('independentes, com a entrada no cursor: cada volume cala o seu', () => {
    const c = dois('2', '3')
    const um = testar(c, { giros: { v1: 0 } })
    expect(ativas(um)).toEqual(['q.a'])
    expect(codigos(um)).toEqual([])
    const ambos = testar(c, { giros: { v1: 0, v2: 0 } })
    expect(ambos.leitura).toBeCloseTo(250e3, 3)
    expect(codigos(ambos)).toEqual(['volume-fechado'])
  })

  it('um dos dois invertido', () => {
    for (const c of [dois('3', '2', 'v2'), dois('2', '3', 'v2')]) {
      for (const giros of [{}, { v1: 0 }, { v2: 0 }] as Record<string, number>[]) {
        expect(testar(c, { giros }).diagnosticos.find((d) => d.codigo === 'potenciometro-invertido')?.alvos).toEqual(['v2'])
      }
    }
  })
})

describe('componentes', () => {
  const comVolume = (curva: 'linear' | 'audio10'): Circuito => ({
    pecas: [single('p', 10e3), pot('v', curva), jack],
    fios: [['p.a.mais', 'v.3'], ['v.2', 'jack.ponta'], ['v.1', 'jack.manga'], ['p.a.menos', 'jack.manga']],
  })

  // 250k em paralelo com 250k + 10k
  it('linear no meio do giro', () => {
    const r = testar(comVolume('linear'), { giros: { v: 0.5 } })
    expect(r.leitura).toBeCloseTo((250e3 * 260e3) / 510e3, 3)
  })

  // 50k em paralelo com 450k + 10k
  it('áudio 10% no meio do giro', () => {
    const r = testar(comVolume('audio10'), { giros: { v: 0.5 } })
    expect(r.leitura).toBeCloseTo((50e3 * 460e3) / 510e3, 3)
  })

  it('volume quase fechado ainda passa sinal', () => {
    expect(ativas(testar(comVolume('audio10'), { giros: { v: 0.01 } }))).toEqual(['p.a'])
  })

  it('série e paralelo', () => {
    const pecas = [single('p', 8e3), single('q', 8e3), jack]
    const serie = testar({
      pecas, fios: [['p.a.mais', 'jack.ponta'], ['p.a.menos', 'q.a.mais'], ['q.a.menos', 'jack.manga']],
    })
    expect(serie.leitura).toBeCloseTo(16e3, 3)
    expect(ativas(serie)).toEqual(['p.a', 'q.a'])
    const paralelo = testar({
      pecas,
      fios: [['p.a.mais', 'jack.ponta'], ['q.a.mais', 'jack.ponta'], ['p.a.menos', 'jack.manga'], ['q.a.menos', 'jack.manga']],
    })
    expect(paralelo.leitura).toBeCloseTo(4e3, 3)
    expect(ativas(paralelo)).toEqual(['p.a', 'q.a'])
  })

  it('série fora de fase com bobinas iguais: as duas aparecem, com aviso', () => {
    const r = testar({
      pecas: [single('p', 8e3), single('q', 8e3), jack],
      fios: [['p.a.mais', 'jack.ponta'], ['p.a.menos', 'q.a.menos'], ['q.a.mais', 'jack.manga']],
    })
    expect(ativas(r)).toEqual(['p.a', 'q.a'])
    expect(codigos(r)).toEqual(['fora-de-fase'])
  })

  it('capacitor em série: multímetro em aberto, mas o captador soa', () => {
    const r = testar({
      pecas: [single('p', 8e3), cap('c', 1e-9), jack],
      fios: [['p.a.mais', 'c.a'], ['c.b', 'jack.ponta'], ['p.a.menos', 'jack.manga']],
    })
    expect(r.leitura).toBeNull()
    expect(ativas(r)).toEqual(['p.a'])
    expect(codigos(r)).toEqual(['circuito-aberto'])
    expect(r.diagnosticos[0]?.gravidade).toBe('aviso')
  })

  it('peça isolada do jack não quebra a conta', () => {
    const r = testar({
      pecas: [single('p', 8e3), single('q', 8e3), pot('v'), jack],
      fios: [['p.a.mais', 'jack.ponta'], ['p.a.menos', 'jack.manga'], ['q.a.mais', 'v.1'], ['q.a.menos', 'v.3']],
    })
    expect(r.leitura).toBeCloseTo(8e3, 3)
    expect(ativas(r)).toEqual(['p.a'])
    expect(codigos(r)).toEqual([])
  })
})

describe('circuito malformado', () => {
  const base: Circuito = { pecas: [single('p', 8e3), jack], fios: [] }
  it.each<[string, Circuito]>([
    ['sem jack', { pecas: [single('p', 8e3)], fios: [] }],
    ['dois jacks', { pecas: [jack, { ...jack, id: 'j2' }], fios: [] }],
    ['id repetido', { pecas: [single('p', 1), single('p', 2), jack], fios: [] }],
    ['endereço repetido', { ...base, pecas: [...base.pecas, { tipo: 'ponto', id: 'p.a.mais', nome: 'x' }] }],
    ['terminal inexistente', { ...base, fios: [['p.a.mais', 'nada.1']] }],
    ['resistência zero', { pecas: [single('p', 0), jack], fios: [] }],
    ['resistência NaN', { pecas: [single('p', NaN), jack], fios: [] }],
  ])('%s', (_, c) => {
    expect(() => testar(c)).toThrow(ErroDeCircuito)
  })

  it('estado fora da faixa', () => {
    expect(() => testar(hsh, { chaves: { chave: 6 } })).toThrow(ErroDeCircuito)
    expect(() => testar(hsh, { giros: { volume: 1.2 } })).toThrow(ErroDeCircuito)
    expect(() => testar(hsh, { giros: { inexistente: 1 } })).toThrow(ErroDeCircuito)
  })
})

describe('revisão da fase 3', () => {
  const trocar = (c: Circuito, de: string, para: string): Circuito => ({
    ...c, fios: c.fios.map(([a, b]) => [a === de ? para : a, b === de ? para : b]),
  })
  const toggle: Peca = { tipo: 'chave', id: 't', nome: 'Toggle', terminais: ['0', '1', '2'], posicoes: [
    { nome: '1', contatos: [['0', '1']] }, { nome: '2', contatos: [['0', '1'], ['0', '2']] }, { nome: '3', contatos: [['0', '2']] },
  ] }

  it('aterramento sem fio', () => {
    const c: Circuito = { ...hsh, pecas: [...hsh.pecas, { tipo: 'ponto', id: 'carcaca', nome: 'Carcaça', aterramento: true }] }
    expect(testar(c).diagnosticos).toMatchObject([{ codigo: 'terra-solto', alvos: ['carcaca'] }])
    expect(codigos(testar(comFio(c, 'carcaca', 'terra')))).toEqual([])
  })

  it('tone ligado ao contrário ou sem efeito', () => {
    for (const chave of [1, 2, 3, 4, 5]) for (const tone of [0, 1]) {
      const estado = { chaves: { chave }, giros: { tone } }
      expect(codigos(testar(trocar(hsh, 'tone.1', 'tone.3'), estado))).toEqual(['tone-invertido'])
      const noQuente = comFio(semFio(hsh, 'cap.b', 'terra'), 'cap.b', 'chave.A0')
      expect(codigos(testar(noQuente, estado))).toEqual(['tone-sem-efeito'])
    }
  })

  it('botão "outro" no zero não é curto na fiação', () => {
    const c: Circuito = {
      pecas: [single('p', 8e3), pot('b', 'linear', 'outro'), jack],
      fios: [['p.a.mais', 'b.3'], ['b.2', 'jack.ponta'], ['b.1', 'jack.manga'], ['p.a.menos', 'jack.manga']],
    }
    expect(testar(c, { giros: { b: 0 } }).diagnosticos).toMatchObject([{ codigo: 'volume-fechado', alvos: ['b'] }])
    expect(codigos(testar(c, { giros: { b: 0.5 } }))).toEqual([])
    expect(codigos(testar(comFio(c, 'jack.ponta', 'jack.manga'), { giros: { b: 0 } }))).toEqual(['curto-no-jack'])
  })

  it('mestre certo e dois individuais invertidos', () => {
    const c: Circuito = {
      pecas: [single('p', 8e3), single('q', 7e3), pot('v1'), pot('v2'), pot('m'), toggle, jack],
      fios: [
        ['p.a.mais', 'v1.1'], ['v1.3', 'jack.manga'], ['v1.2', 't.1'], ['p.a.menos', 'jack.manga'],
        ['q.a.mais', 'v2.1'], ['v2.3', 'jack.manga'], ['v2.2', 't.2'], ['q.a.menos', 'jack.manga'],
        ['t.0', 'm.3'], ['m.2', 'jack.ponta'], ['m.1', 'jack.manga'],
      ],
    }
    expect(testar(c, { chaves: { t: 2 } }).diagnosticos).toMatchObject([{ codigo: 'potenciometro-invertido', alvos: ['v1', 'v2'] }])
  })

  it('volume independente de um captador desligado por chave', () => {
    const c: Circuito = {
      pecas: [single('p', 8e3), single('q', 7e3), pot('v1'), pot('v2'), jack, {
        tipo: 'chave', id: 'k', nome: 'Liga', terminais: ['0', '1'],
        posicoes: [{ nome: '1', contatos: [] }, { nome: '2', contatos: [['0', '1']] }],
      }],
      fios: [
        ['p.a.mais', 'v1.2'], ['v1.3', 'jack.ponta'], ['v1.1', 'jack.manga'], ['p.a.menos', 'jack.manga'],
        ['q.a.mais', 'k.1'], ['k.0', 'v2.2'], ['v2.3', 'jack.ponta'], ['v2.1', 'jack.manga'], ['q.a.menos', 'jack.manga'],
      ],
    }
    expect(codigos(testar(c, { chaves: { k: 1 } }))).toEqual([])
    expect(codigos(testar(c, { chaves: { k: 2 } }))).toEqual([])
  })
})

describe('ligação correta não gera alarme falso', () => {
  const lado = (c: string, v: string, t: string, k: string, lug: string): [string, string][] => [
    [`${c}.a.mais`, `${v}.3`], [`${c}.a.menos`, 'terra'], [`${v}.1`, 'terra'], [`${v}.2`, `toggle.${lug}`],
    [`${v}.3`, `${t}.2`], [`${t}.1`, `${k}.a`], [`${k}.b`, 'terra'],
    [`${v}.3`, `bleed${v}.a`], [`bleed${v}.b`, `${v}.2`],
  ]
  const lesPaul: Circuito = {
    pecas: [
      single('p', 8e3), single('q', 7e3), pot('v1'), pot('v2'), pot('t1', 'audio10', 'tone'), pot('t2', 'audio10', 'tone'),
      cap('c1', 22e-9), cap('c2', 22e-9), cap('bleedv1', 1e-9), cap('bleedv2', 1e-9),
      { tipo: 'chave', id: 'toggle', nome: 'Toggle', terminais: ['0', '1', '2'], posicoes: [
        { nome: 'Ponte', contatos: [['0', '1']] },
        { nome: 'Ambos', contatos: [['0', '1'], ['0', '2']] },
        { nome: 'Braço', contatos: [['0', '2']] },
      ] },
      { tipo: 'ponto', id: 'terra', nome: 'Terra', aterramento: true }, jack,
    ],
    fios: [...lado('p', 'v1', 't1', 'c1', '1'), ...lado('q', 'v2', 't2', 'c2', '2'), ['toggle.0', 'jack.ponta'], ['terra', 'jack.manga']],
  }
  const passos = [0, 0.01, 0.3, 0.5, 0.99, 1]

  it('Les Paul com toggle e treble bleed', () => {
    for (const toggle of [1, 2, 3]) for (const v1 of passos) for (const v2 of passos) for (const t1 of [0, 1]) {
      const r = testar(lesPaul, { chaves: { toggle }, giros: { v1, v2, t1 } })
      const calado = (toggle < 3 && v1 === 0) || (toggle > 1 && v2 === 0)
      expect(codigos(r)).toEqual(calado ? ['volume-fechado'] : [])
    }
  })

  it('HSH em todas as posições e giros', () => {
    for (const chave of [1, 2, 3, 4, 5]) for (const volume of passos) for (const tone of passos) {
      expect(codigos(testar(hsh, { chaves: { chave }, giros: { volume, tone } }))).toEqual(volume === 0 ? ['volume-fechado'] : [])
    }
  })
})
