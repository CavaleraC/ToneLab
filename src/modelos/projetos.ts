import { captadorDoCatalogo } from '../catalogo/pecas.ts'
import { terminaisDe } from '../motor/testar.ts'
import type { Origem, Peca } from '../motor/tipos.ts'
import { corDoCaptador, corInicial } from '../projeto/editar.ts'
import type { CorDeFio, Projeto } from '../projeto/esquema.ts'
import { blade3, blade5, pushPull, toggle3 } from './chaves.ts'
import { hsh } from './hsh.ts'

/** Na ordem dos fios do modelo. Captadores: cores da DiMarzio (docs/fontes.md). */
const coresHsh: CorDeFio[] = [
  'vermelho', 'preto', 'branco', 'verde',
  'preto', 'branco',
  'vermelho', 'preto', 'branco', 'verde',
  'preto', 'amarelo', 'amarelo', 'preto', 'amarelo', 'cinza', 'preto', 'preto',
  'cinza', 'cinza',
]

export const projetoHsh = (): Projeto => ({
  formato: 'tonelab',
  versao: 1,
  nome: 'Ibanez HSH',
  desenho: 2,
  pecas: hsh.pecas,
  fios: hsh.fios.map(([de, para], i) => ({ id: `fio-${i + 1}`, de, para, cor: coresHsh[i]! })),
  posicoes: {
    ponte: { x: 0, y: 0 },
    meio: { x: 290, y: 0 },
    braco: { x: 580, y: 0 },
    chave: { x: 0, y: 280 },
    volume: { x: 400, y: 280 },
    tone: { x: 590, y: 280 },
    cap: { x: 780, y: 280 },
    terra: { x: 300, y: 560 },
    jack: { x: 780, y: 540 },
  },
  estado: { chaves: { chave: 1 }, giros: { volume: 1, tone: 1 } },
  // Pedido nos áudios (PLANO.md, seção 1).
  objetivo: {
    chave: 'chave',
    linhas: [{ ponte: 2 }, { ponte: 1, meio: 1 }, { meio: 1 }, { meio: 1, braco: 1 }, { braco: 2 }],
  },
})

// ---------------------------------------------------------------- peças comuns

const origemCurva: Origem = { selo: 'Aproximado', fonte: 'Curva A da CTS 450G, usada como referência' }
const com250: Origem = { selo: 'Aproximado', fonte: 'Uso comum com singles, como no kit de Strat da StewMac' }
const com500: Origem = { selo: 'Aproximado', fonte: 'Uso comum com humbuckers' }
const com22nF: Origem = { selo: 'Aproximado', fonte: 'Uso comum. Confira o valor na sua guitarra' }
const trebleBleed: Origem = { selo: 'Fabricante', fonte: 'Treble bleed do blog da Seymour Duncan: 2 nF em paralelo com 100 kΩ' }

const pot = (id: string, nome: string, funcao: 'volume' | 'tone', resistencia: number, puxa = false): Peca => ({
  tipo: 'potenciometro',
  id,
  nome,
  funcao,
  resistencia,
  curva: 'audio10',
  origem: resistencia === 250e3 ? com250 : com500,
  origemCurva,
  ...(puxa && { pushPull: pushPull() }),
})
const capacitor = (id: string, nome = 'Capacitor'): Peca => ({ tipo: 'capacitor', id, nome, capacitancia: 22e-9, dieletrico: 'ceramico', origem: com22nF })
const terra: Peca = { tipo: 'ponto', id: 'terra', nome: 'Ponte das cordas', aterramento: true, formato: 'ponte' }
const jack: Peca = { tipo: 'jack', id: 'jack', nome: 'Jack' }

const JB = 'Seymour Duncan JB'
const CINQUENTA_E_NOVE = "Seymour Duncan '59"
const SINGLE = 'Seymour Duncan Alnico Pro II Strat'

type Lugar = [Peca, x: number, y: number]
type Par = [de: string, para: string]

/** As cores vêm do captador quando conhecidas. No resto: preto no terra e amarelo no sinal. */
function montar(nome: string, lugares: Lugar[], fios: Par[], objetivo: Projeto['objetivo']): Projeto {
  const pecas = lugares.map(([p]) => p)
  const shields = pecas.flatMap((x) => terminaisDe(x).filter((t) => t.endsWith('.shield'))).map((t): Par => [t, 'terra'])
  return {
    formato: 'tonelab',
    versao: 1,
    nome,
    desenho: 2,
    pecas,
    posicoes: Object.fromEntries(lugares.map(([p, x, y]) => [p.id, { x, y }])),
    fios: [...fios, ...shields].map(([de, para], i) => {
      const inicial = corInicial({ pecas }, [de, para])
      const cor = corDoCaptador({ pecas }, [de, para]) ?? (inicial === 'vermelho' ? 'amarelo' : inicial)
      return { id: `fio-${i + 1}`, de, para, cor }
    }),
    estado: { chaves: {}, giros: {} },
    objetivo,
  }
}

/** Lado a lado, na ordem ponte, meio, braço. */
const emFila = (...captadores: Peca[]): Lugar[] => captadores.map((c, i) => [c, i * 290, 0])
const emenda = (c: string): Par => [`${c}.a.menos`, `${c}.b.mais`]

// ---------------------------------------------------------------- modelos

export const projetoStrat = (): Projeto =>
  montar(
    'Strat',
    [
      ...emFila(
        captadorDoCatalogo(SINGLE, 'ponte', 'Ponte'),
        captadorDoCatalogo(SINGLE, 'meio', 'Meio'),
        captadorDoCatalogo(SINGLE, 'braco', 'Braço'),
      ),
      [blade5('chave'), 0, 280],
      [pot('volume', 'Volume', 'volume', 250e3), 380, 280],
      [pot('tone-braco', 'Tone braço', 'tone', 250e3), 560, 280],
      [pot('tone-meio', 'Tone meio', 'tone', 250e3), 740, 280],
      [capacitor('cap'), 640, 560],
      [terra, 300, 580],
      [jack, 860, 560],
    ],
    [
      ['ponte.a.mais', 'chave.A1'], ['ponte.a.menos', 'terra'],
      ['meio.a.mais', 'chave.A2'], ['meio.a.menos', 'terra'],
      ['braco.a.mais', 'chave.A3'], ['braco.a.menos', 'terra'],
      ['chave.A0', 'chave.B0'],
      ['chave.A0', 'volume.3'], ['volume.1', 'terra'], ['volume.2', 'jack.ponta'],
      // O segundo polo escolhe o tone: a ponte fica sem nenhum.
      ['chave.B3', 'tone-braco.2'], ['chave.B2', 'tone-meio.2'],
      ['tone-braco.1', 'tone-meio.1'], ['tone-meio.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    { chave: 'chave', linhas: [{ ponte: 1 }, { ponte: 1, meio: 1 }, { meio: 1 }, { meio: 1, braco: 1 }, { braco: 1 }] },
  )

export const projetoTele = (): Projeto =>
  montar(
    'Tele',
    [
      ...emFila(captadorDoCatalogo(SINGLE, 'ponte', 'Ponte'), captadorDoCatalogo(SINGLE, 'braco', 'Braço')),
      [blade3('chave'), 0, 280],
      [pot('volume', 'Volume', 'volume', 250e3), 400, 280],
      [pot('tone', 'Tone', 'tone', 250e3), 590, 280],
      [capacitor('cap'), 780, 280],
      [terra, 300, 560],
      [jack, 780, 540],
    ],
    [
      // Cada captador usa um polo. Na posição 2, os dois estão ligados.
      ['ponte.a.mais', 'chave.A1'], ['chave.A1', 'chave.A2'], ['ponte.a.menos', 'terra'],
      ['braco.a.mais', 'chave.B3'], ['chave.B2', 'chave.B3'], ['braco.a.menos', 'terra'],
      ['chave.A0', 'chave.B0'],
      ['chave.A0', 'volume.3'], ['volume.1', 'terra'], ['volume.2', 'jack.ponta'],
      ['volume.3', 'tone.2'], ['tone.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    { chave: 'chave', linhas: [{ ponte: 1 }, { ponte: 1, braco: 1 }, { braco: 1 }] },
  )

export const projetoLesPaul = (): Projeto => {
  const lado = (c: string): Par[] => [
    [`${c}.a.mais`, `volume-${c}.3`], emenda(c), [`${c}.b.menos`, 'terra'],
    [`volume-${c}.1`, 'terra'], [`volume-${c}.3`, `tone-${c}.2`], [`tone-${c}.1`, `cap-${c}.a`], [`cap-${c}.b`, 'terra'],
  ]
  return montar(
    'Les Paul',
    [
      [captadorDoCatalogo(JB, 'ponte', 'Ponte'), 60, 0],
      [captadorDoCatalogo(CINQUENTA_E_NOVE, 'braco', 'Braço'), 640, 0],
      [pot('volume-ponte', 'Volume ponte', 'volume', 500e3), 0, 280],
      [pot('tone-ponte', 'Tone ponte', 'tone', 500e3), 180, 280],
      [capacitor('cap-ponte', 'Capacitor ponte'), 360, 280],
      [pot('volume-braco', 'Volume braço', 'volume', 500e3), 560, 280],
      [pot('tone-braco', 'Tone braço', 'tone', 500e3), 740, 280],
      [capacitor('cap-braco', 'Capacitor braço'), 920, 280],
      [toggle3('toggle'), 60, 570],
      [terra, 440, 600],
      [jack, 740, 570],
    ],
    [
      ...lado('ponte'), ...lado('braco'),
      ['volume-ponte.2', 'toggle.A1'], ['volume-braco.2', 'toggle.A2'],
      ['toggle.A0', 'jack.ponta'], ['jack.manga', 'terra'],
    ],
    { chave: 'toggle', linhas: [{ ponte: 2 }, { ponte: 2, braco: 2 }, { braco: 2 }] },
  )
}

export const projetoHh = (): Projeto =>
  montar(
    'HH com toggle',
    [
      ...emFila(captadorDoCatalogo(JB, 'ponte', 'Ponte'), captadorDoCatalogo(CINQUENTA_E_NOVE, 'braco', 'Braço')),
      [toggle3('toggle'), 60, 280],
      [pot('volume', 'Volume', 'volume', 500e3), 320, 280],
      [pot('tone', 'Tone', 'tone', 500e3), 510, 280],
      [capacitor('cap'), 700, 280],
      [terra, 240, 560],
      [jack, 700, 540],
    ],
    [
      ['ponte.a.mais', 'toggle.A1'], emenda('ponte'), ['ponte.b.menos', 'terra'],
      ['braco.a.mais', 'toggle.A2'], emenda('braco'), ['braco.b.menos', 'terra'],
      ['toggle.A0', 'volume.3'], ['volume.1', 'terra'], ['volume.2', 'jack.ponta'],
      ['volume.3', 'tone.2'], ['tone.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    { chave: 'toggle', linhas: [{ ponte: 2 }, { ponte: 2, braco: 2 }, { braco: 2 }] },
  )

export const projetoHss = (): Projeto =>
  montar(
    'HSS',
    [
      ...emFila(
        captadorDoCatalogo(JB, 'ponte', 'Ponte'),
        captadorDoCatalogo(SINGLE, 'meio', 'Meio'),
        captadorDoCatalogo(SINGLE, 'braco', 'Braço'),
      ),
      [blade5('chave'), 0, 280],
      [pot('volume', 'Volume', 'volume', 500e3), 400, 280],
      [pot('tone', 'Tone', 'tone', 500e3), 590, 280],
      [capacitor('cap'), 780, 280],
      [terra, 300, 560],
      [jack, 780, 540],
    ],
    [
      ['ponte.a.mais', 'chave.A1'], emenda('ponte'), ['ponte.b.menos', 'terra'],
      // B1 e B2 só se encontram na posição 2: a emenda vai ao terra e sobra uma bobina.
      ['ponte.b.mais', 'chave.B1'], ['chave.B2', 'terra'],
      ['meio.a.mais', 'chave.A2'], ['meio.a.menos', 'terra'],
      ['braco.a.mais', 'chave.A3'], ['braco.a.menos', 'terra'],
      ['chave.A0', 'volume.3'], ['volume.1', 'terra'], ['volume.2', 'jack.ponta'],
      ['volume.3', 'tone.2'], ['tone.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    { chave: 'chave', linhas: [{ ponte: 2 }, { ponte: 1, meio: 1 }, { meio: 1 }, { meio: 1, braco: 1 }, { braco: 1 }] },
  )

/** Mesmas 10 combinações do diagrama da Roslen. Desenho e ligação próprios. */
export const projetoPushPull = (): Projeto =>
  montar(
    'HSH com dois push-pulls',
    [
      ...emFila(
        captadorDoCatalogo('DiMarzio Tone Zone', 'ponte', 'Ponte'),
        captadorDoCatalogo(SINGLE, 'meio', 'Meio'),
        captadorDoCatalogo('DiMarzio Air Norton', 'braco', 'Braço'),
      ),
      [blade5('chave'), 0, 280],
      [pot('volume', 'Volume', 'volume', 500e3, true), 380, 280],
      [pot('tone', 'Tone', 'tone', 500e3, true), 760, 280],
      [capacitor('cap'), 900, 560],
      [{ tipo: 'capacitor', id: 'bleed-cap', nome: 'Treble bleed', capacitancia: 2e-9, dieletrico: 'ceramico', origem: trebleBleed }, 500, 560],
      [{ tipo: 'resistor', id: 'bleed-res', nome: 'Treble bleed', resistencia: 100e3, origem: trebleBleed }, 680, 560],
      [terra, 200, 580],
      [jack, 1080, 560],
    ],
    [
      ['ponte.a.mais', 'chave.A1'], emenda('ponte'), ['ponte.b.menos', 'terra'],
      ['meio.a.mais', 'chave.A2'], ['meio.a.menos', 'terra'],
      ['braco.a.mais', 'chave.A3'], emenda('braco'), ['braco.b.menos', 'terra'],
      // Puxado, A0 encontra A2: a emenda vai ao terra e sobra a norte.
      ['ponte.b.mais', 'volume.A0'], ['volume.A2', 'terra'],
      ['braco.b.mais', 'tone.A0'], ['tone.A2', 'terra'],
      ['chave.A0', 'volume.3'], ['volume.1', 'terra'], ['volume.2', 'jack.ponta'],
      ['volume.3', 'bleed-cap.a'], ['bleed-cap.b', 'volume.2'],
      ['bleed-cap.a', 'bleed-res.a'], ['bleed-res.b', 'bleed-cap.b'],
      ['volume.3', 'tone.2'], ['tone.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    { chave: 'chave', linhas: [{ ponte: 2 }, { ponte: 2, meio: 1 }, { meio: 1 }, { meio: 1, braco: 2 }, { braco: 2 }] },
  )

export const MODELOS: { nome: string; detalhe: string; criar: () => Projeto }[] = [
  { nome: 'Ibanez HSH', detalhe: 'Chave de 5, split nas posições 2 e 4', criar: projetoHsh },
  { nome: 'HSH com dois push-pulls', detalhe: 'Chave de 5, split ao puxar, treble bleed', criar: projetoPushPull },
  { nome: 'Strat', detalhe: '3 singles, chave de 5, 2 tones', criar: projetoStrat },
  { nome: 'Tele', detalhe: '2 singles, chave de 3', criar: projetoTele },
  { nome: 'Les Paul', detalhe: '2 humbuckers, toggle, 2 volumes e 2 tones', criar: projetoLesPaul },
  { nome: 'HH com toggle', detalhe: '2 humbuckers, 1 volume e 1 tone', criar: projetoHh },
  { nome: 'HSS', detalhe: 'Chave de 5, split na posição 2', criar: projetoHss },
]
