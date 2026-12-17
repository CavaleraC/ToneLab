import { beforeEach, describe, expect, it } from 'vitest'
import { catalogo } from '../catalogo/pecas.ts'
import { projetoHsh } from '../modelos/projetos.ts'
import { pushPull } from '../modelos/chaves.ts'
import { projetoPushPull } from '../modelos/projetos.ts'
import { medirEntre, terminaisDe, testar } from '../motor/testar.ts'
import { adicionarPeca, juntarPushPull, ligar, moverPecas, mudarPushPull, podeLigar, religar, remover } from './editar.ts'
import { circuitoDe, gravarProjeto, lerProjeto, projetoVazio, type Projeto } from './esquema.ts'
import { useLoja } from './loja.ts'
import { testarPosicoes } from './objetivo.ts'
import { descreverAtivas, formatarOhms, lerNumero, nomeDoTerminal } from './textos.ts'

const item = (chave: string) => catalogo.find((i) => i.chave === chave)!
const por = (p: Projeto, ...chaves: string[]) =>
  chaves.reduce((q, c) => adicionarPeca(q, item(c), { x: 0, y: 0 })!.projeto, p)
const descrever = (p: Projeto) => testarPosicoes(p).map((l) => descreverAtivas(p.pecas, l.resultado.bobinas))

describe('arquivo', () => {
  it('ida e volta preserva o projeto', () => {
    expect(lerProjeto(gravarProjeto(projetoHsh()))).toEqual(projetoHsh())
  })

  it('projeto vazio e projeto sem jack são válidos', () => {
    expect(lerProjeto(gravarProjeto(projetoVazio())).pecas).toEqual([])
    expect(lerProjeto(gravarProjeto(por(projetoVazio(), 'volume'))).pecas).toHaveLength(1)
  })

  it('recusa arquivos ruins com uma mensagem', () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ruim = (muda: (p: any) => void) => {
      const p = JSON.parse(gravarProjeto(projetoHsh()))
      muda(p)
      return () => lerProjeto(JSON.stringify(p))
    }
    expect(() => lerProjeto('{')).toThrow(/corrompido/)
    expect(() => lerProjeto('[]')).toThrow(/não é um projeto/)
    expect(() => lerProjeto('null')).toThrow(/não é um projeto/)
    expect(ruim((p) => (p.versao = 2))).toThrow(/versão mais nova/)
    expect(ruim((p) => (p.fios[0].de = 'nada.1'))).toThrow(/nada\.1/)
    expect(ruim((p) => (p.pecas[0].bobinas[0].resistencia = -1))).toThrow(/Projeto inválido/)
    expect(ruim((p) => (p.pecas[1].id = 'ponte'))).toThrow(/mesmo id/)
    expect(ruim((p) => p.pecas.push({ tipo: 'jack', id: 'j2', nome: 'J' }))).toThrow(/mais de um jack/)
  })

  it('descarta estado impossível em vez de falhar', () => {
    const p = projetoHsh()
    p.estado = { chaves: { chave: 9, fantasma: 1 }, giros: { volume: 3, tone: 0.5 } }
    expect(lerProjeto(gravarProjeto(p)).estado).toEqual({ chaves: {}, giros: { tone: 0.5 } })
  })
})

describe('objetivo', () => {
  it('o HSH cumpre o pedido dos áudios', () => {
    const linhas = testarPosicoes(projetoHsh())
    expect(linhas.map((l) => l.faltas)).toEqual([[], [], [], [], []])
    expect(linhas.map((l) => formatarOhms(l.resultado.leitura))).toEqual([
      '16,43 kΩ', '3,62 kΩ', '6,32 kΩ', '3,14 kΩ', '12,19 kΩ',
    ])
  })

  it('não depende do volume na tela', () => {
    const p = projetoHsh()
    p.estado.giros = { volume: 0 }
    expect(testarPosicoes(p).every((l) => l.faltas?.length === 0)).toBe(true)
  })

  it('posição sem pedido não aparece como cumprida', () => {
    expect(testarPosicoes(remover(projetoHsh(), ['meio'], [])).map((l) => l.faltas)).toEqual([[], [], null, [], []])
  })

  it('diz o que falta', () => {
    const p = projetoHsh()
    const semMeio = { ...p, fios: p.fios.filter((f) => f.para !== 'chave.A2') }
    const falta = ['Meio não chega']
    expect(testarPosicoes(semMeio).map((l) => l.faltas)).toEqual([[], falta, falta, falta, []])
    const semSplit = { ...p, fios: p.fios.filter((f) => f.de !== 'chave.B2') }
    expect(testarPosicoes(semSplit)[1]!.faltas).toEqual(['Ponte com as duas bobinas'])
  })
})

describe('montar do zero', () => {
  it('o HSH montado peça por peça bate com o modelo', () => {
    let p = por(
      projetoVazio(),
      'DiMarzio Tone Zone', 'Seymour Duncan Alnico Pro II Strat', 'DiMarzio Air Norton',
      'blade5', 'volume', 'tone', 'capacitor', 'terra', 'jack',
    )
    expect(p.pecas.map((x) => x.nome)).toEqual([
      'Ponte', 'Meio', 'Braço', 'Chave', 'Volume', 'Tone', 'Capacitor', 'Terra', 'Jack',
    ])
    const modelo = projetoHsh()
    const novoId = new Map(modelo.pecas.map((x, i) => [x.id, p.pecas[i]!.id]))
    const traduzir = (t: string) => t.replace(/^[^.]+/, (id) => novoId.get(id)!)
    for (const f of modelo.fios) p = ligar(p, traduzir(f.de), traduzir(f.para))
    expect(p.fios).toHaveLength(modelo.fios.length)
    expect(descrever(p)).toEqual([
      'Ponte', 'Ponte (uma bobina) + Meio', 'Meio', 'Meio + Braço (uma bobina)', 'Braço',
    ])
    expect(testarPosicoes(p).flatMap((l) => l.resultado.diagnosticos)).toEqual([])
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
  })

  it.each([
    ['blade3', ['Ponte', 'Meio', 'Nenhuma bobina']],
    ['toggle3', ['Ponte', 'Ponte + Meio', 'Meio']],
  ])('%s com dois singles', (chave, esperado) => {
    const single = 'Seymour Duncan Alnico Pro II Strat'
    let p = por(projetoVazio(), single, single, chave, 'terra', 'jack')
    const fios: [string, string][] = [
      ['captador-1.a.mais', 'chave-1.A1'], ['captador-2.a.mais', 'chave-1.A2'],
      ['captador-1.a.menos', 'ponto-1'], ['captador-2.a.menos', 'ponto-1'],
      ['chave-1.A0', 'jack-1.ponta'], ['jack-1.manga', 'ponto-1'],
    ]
    for (const [a, b] of fios) p = ligar(p, a, b)
    expect(p.fios).toHaveLength(6)
    expect(descrever(p)).toEqual(esperado)
  })

  it('só aceita um jack, e não repete ids nem nomes', () => {
    const p = por(projetoVazio(), 'jack', 'volume', 'volume', 'volume')
    expect(adicionarPeca(p, item('jack'), { x: 0, y: 0 })).toBeNull()
    expect(p.pecas.map((x) => x.nome)).toEqual(['Jack', 'Volume', 'Volume 2', 'Volume 3'])
    expect(new Set(p.pecas.map((x) => x.id)).size).toBe(4)
  })
})

describe('editar fios e peças', () => {
  it('recusa fio repetido, invertido ou no mesmo terminal', () => {
    const p = projetoHsh()
    expect(podeLigar(p, 'chave.A1', 'ponte.a.mais')).toBe(false)
    expect(podeLigar(p, 'terra', 'terra')).toBe(false)
    expect(podeLigar(p, 'terra', 'nada')).toBe(false)
    expect(ligar(p, 'ponte.a.mais', 'chave.A1')).toBe(p)
    expect(podeLigar(p, 'cap.a', 'cap.b')).toBe(true)
    expect(religar(p, 'fio-1', 'ponte.a.mais', 'chave.A2').fios[0]).toMatchObject({
      para: 'chave.A2', cor: 'vermelho',
    })
  })

  it('remover uma peça leva fios, estado e objetivo', () => {
    const p = remover(projetoHsh(), ['chave', 'ponte'], [])
    expect(p.objetivo).toBeNull()
    expect(p.estado.chaves).toEqual({})
    expect(p.fios.some((f) => /^(chave|ponte)\./.test(f.de) || /^(chave|ponte)\./.test(f.para))).toBe(false)
    expect(() => testar(circuitoDe(p))).not.toThrow()
    expect(remover(projetoHsh(), ['meio'], []).objetivo?.linhas[1]).toEqual({ ponte: 1 })
  })
})

describe('desfazer', () => {
  beforeEach(() => useLoja.setState({ projeto: projetoHsh(), passado: [], futuro: [], alterado: false }))
  const { editar, posicionar, desfazer, refazer, carregar, marcarSalvo } = useLoja.getState()
  const atual = () => useLoja.getState()

  it('desfaz e refaz, sem mexer na chave', () => {
    editar((p) => remover(p, ['meio'], []))
    posicionar('chave', 4)
    desfazer()
    expect(atual().projeto.pecas).toHaveLength(9)
    expect(atual().projeto.estado.chaves.chave).toBe(4)
    refazer()
    refazer()
    expect(atual().projeto.pecas).toHaveLength(8)
  })

  it('agrupa digitação e ignora edição sem efeito', () => {
    editar((p) => p)
    editar((p) => moverPecas(p, { ponte: { x: 0, y: 0 } }))
    expect(atual().passado).toHaveLength(0)
    editar((p) => ({ ...p, nome: 'a' }), 'nome')
    editar((p) => ({ ...p, nome: 'ab' }), 'nome')
    expect(atual().passado).toHaveLength(1)
    editar((p) => remover(p, [], ['fio-1']))
    expect(atual().passado).toHaveLength(2)
  })

  it('carregar outro projeto pode ser desfeito', () => {
    carregar(projetoVazio())
    desfazer()
    const { projeto } = atual()
    expect(projeto.nome).toBe('Ibanez HSH')
    expect(testar(circuitoDe(projeto), projeto.estado).leitura).toBeGreaterThan(0)
  })

  it('desfazer uma abertura volta ao documento de antes, e não ao arquivo aberto', () => {
    const antes = atual().documento
    const aberto = carregar(projetoVazio())
    expect(aberto).not.toBe(antes)
    editar((p) => ({ ...p, nome: 'b' }))
    expect(atual().documento).toBe(aberto)
    desfazer()
    desfazer()
    expect(atual().documento).toBe(antes)
    refazer()
    expect(atual().documento).toBe(aberto)
  })

  it('mexer na chave durante o salvamento não marca como alterado', () => {
    editar((p) => ({ ...p, nome: 'x' }))
    const salvo = atual().projeto
    posicionar('chave', 2)
    marcarSalvo(salvo)
    expect(atual().alterado).toBe(false)
  })
})

it('textos', () => {
  expect([null, 0, 999.7, 1e6].map(formatarOhms)).toEqual(['Aberto', '0 Ω', '1,00 kΩ', '1,00 MΩ'])
  expect(['7,27', '7.27', ' 8 ', '0', '-1', '1e3', '', '9'.repeat(307)].map(lerNumero)).toEqual([7.27, 7.27, 8, null, null, null, null, null])
  const { pecas } = projetoHsh()
  expect(nomeDoTerminal(pecas, 'ponte.b.menos')).toBe('Ponte, South Coil −')
  expect(nomeDoTerminal(pecas, 'chave.A1')).toBe('Chave A1')
})

describe('potenciômetro push-pull', () => {
  it('é uma peça só, com os 3 pinos e os 6 da chave', () => {
    const p = por(projetoVazio(), 'volume-push-pull')
    expect(p.pecas).toHaveLength(1)
    expect(terminaisDe(p.pecas[0]!).map((t) => t.split('.')[1])).toEqual(['1', '2', '3', 'A0', 'A1', 'A2', 'B0', 'B1', 'B2'])
    expect(lerProjeto(gravarProjeto(p))).toEqual(p)
  })

  it('desmarcar tira a chave, os fios dela e a posição', () => {
    const p = projetoPushPull()
    const puxado = { ...p, estado: { ...p.estado, chaves: { volume: 2 } } }
    const sem = mudarPushPull(puxado, 'volume', undefined)
    expect(sem.fios).toHaveLength(p.fios.length - 2)
    expect(sem.estado.chaves).toEqual({})
    expect(lerProjeto(gravarProjeto(sem))).toEqual(sem)
    expect(descrever(sem)).toEqual(descrever(p))
  })

  it('projeto antigo, com o push-pull à parte, abre e pode ser juntado sem mudar a ligação', () => {
    const novo = projetoPushPull()
    const { origem, ...contatos } = pushPull()
    const solto = (t: string) => t.replace(/^volume\.([AB])/, 'split.$1')
    const semChave = mudarPushPull(novo, 'volume', undefined)
    const antigo = lerProjeto(
      gravarProjeto({
        ...semChave,
        pecas: [...semChave.pecas, { tipo: 'chave', id: 'split', nome: 'Push-pull', formato: 'push-pull', origem, ...contatos }],
        fios: novo.fios.map((f) => ({ ...f, de: solto(f.de), para: solto(f.para) })),
        estado: { chaves: { split: 2 }, giros: {} },
      }),
    )
    expect(descrever(antigo)[0]).toBe('Ponte (uma bobina)')
    const junto = juntarPushPull(antigo, 'split', 'volume')
    expect(junto.pecas).toEqual(novo.pecas)
    expect(junto.fios).toEqual(novo.fios)
    expect(junto.estado.chaves).toEqual({ volume: 2 })
    expect(descrever(junto)).toEqual(descrever(antigo))
  })
})

describe('ohmímetro', () => {
  const p = projetoPushPull()
  const c = circuitoDe(p)
  const medir = (a: string, b: string, estado = {}) => medirEntre(c, estado, a, b)

  it('no jack, lê o mesmo que o teste', () => {
    for (const volume of [0, 0.4, 1]) {
      const estado = { giros: { volume } }
      expect(medir('jack.ponta', 'jack.manga', estado)).toBeCloseTo(testar(c, estado).leitura!, 6)
    }
  })

  it('não depende da ordem das pontas, e o mesmo nó lê zero', () => {
    expect(medir('ponte.a.mais', 'terra')).toBeCloseTo(medir('terra', 'ponte.a.mais')!, 6)
    expect(medir('ponte.b.menos', 'jack.manga')).toBe(0)
    expect(medir('tone.2', 'tone.2')).toBe(0)
  })

  it('segue a chave do push-pull e lê aberto onde não há caminho', () => {
    expect(medir('volume.A0', 'volume.A1')).toBe(0)
    expect(medir('volume.A0', 'volume.A2', { chaves: { volume: 2 } })).toBe(0)
    expect(medir('volume.B0', 'volume.B1', { chaves: { volume: 2 } })).toBeNull()
    const cap = por(projetoVazio(), 'capacitor')
    expect(medirEntre(circuitoDe(cap), undefined, 'capacitor-1.a', 'capacitor-1.b')).toBeNull()
  })

  it('funciona sem jack, em um potenciômetro sozinho', () => {
    const so = por(projetoVazio(), 'volume')
    const { id } = so.pecas[0]!
    expect(medirEntre(circuitoDe(so), undefined, `${id}.1`, `${id}.3`)).toBe(500e3)
    expect(() => medirEntre(circuitoDe(so), undefined, `${id}.1`, 'nada')).toThrow('não existe')
  })
})
