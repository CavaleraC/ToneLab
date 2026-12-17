import { acharItem, captadorDoCatalogo } from '../catalogo/pecas.ts'
import { preampDoCatalogo } from '../catalogo/preamps.ts'
import { terminaisDe } from '../motor/testar.ts'
import type { Origem, Peca } from '../motor/tipos.ts'
import { corDoCaptador, corInicial } from '../projeto/editar.ts'
import type { CorDeFio, Projeto } from '../projeto/esquema.ts'
import type { Instrumento } from '../projeto/formatos.ts'
import { blade3, blade5, miniToggle, pushPull, toggle3 } from './chaves.ts'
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
      const cor = corDoCaptador({ pecas }, [de, para]) ?? (inicial.cor === 'vermelho' ? { cor: 'amarelo' as const } : inicial)
      return { id: `fio-${i + 1}`, de, para, ...cor }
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

// ---------------------------------------------------------------- baixo

const doKit: Origem = { selo: 'Aproximado', fonte: 'Kits de Jazz Bass da StewMac e da Thomann, por resumo de busca' }
const potDeBaixo = (id: string, nome: string, funcao: 'volume' | 'tone'): Peca => ({
  tipo: 'potenciometro',
  id,
  nome,
  funcao,
  resistencia: 250e3,
  curva: 'audio10',
  origem: doKit,
  origemCurva,
})
const capDeBaixo: Peca = { tipo: 'capacitor', id: 'cap', nome: 'Capacitor', capacitancia: 47e-9, dieletrico: 'ceramico', origem: doKit }

const ponteDeBaixo: Peca = { ...terra, cordas: 4 }

/**
 * Dois volumes independentes: cada captador entra no pino 2, e a saída é o pino 3.
 * Ao contrário, fechar um volume calaria também o outro captador.
 */
function doisVolumes(nome: string, ponte: Peca, braco: Peca, bobinas: { ponte: number; braco: number }): Projeto {
  const menos = (c: Peca) => terminaisDe(c).find((t) => t.endsWith('.menos'))!
  return montar(
    nome,
    [
      ...emFila(ponte, braco),
      [potDeBaixo('volume-ponte', 'Volume ponte', 'volume'), 0, 280],
      [potDeBaixo('volume-braco', 'Volume braço', 'volume'), 190, 280],
      [potDeBaixo('tone', 'Tone', 'tone'), 380, 280],
      [capDeBaixo, 570, 280],
      [ponteDeBaixo, 180, 560],
      [jack, 560, 540],
    ],
    [
      ['ponte.a.mais', 'volume-ponte.2'], [menos(ponte), 'terra'],
      ['braco.a.mais', 'volume-braco.2'], [menos(braco), 'terra'],
      ['volume-ponte.1', 'terra'], ['volume-braco.1', 'terra'],
      ['volume-ponte.3', 'volume-braco.3'], ['volume-braco.3', 'tone.2'], ['tone.2', 'jack.ponta'],
      ['tone.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    {
      chave: ':volumes volume-ponte volume-braco',
      linhas: [bobinas, { ponte: bobinas.ponte }, { braco: bobinas.braco }],
    },
  )
}

export const projetoPrecision = (): Projeto =>
  montar(
    'Precision Bass',
    [
      [captadorDoCatalogo("Fender Pure Vintage '63 P", 'captador', 'Captador'), 130, 0],
      [potDeBaixo('volume', 'Volume', 'volume'), 0, 280],
      [potDeBaixo('tone', 'Tone', 'tone'), 190, 280],
      [capDeBaixo, 380, 280],
      [ponteDeBaixo, 60, 560],
      [jack, 380, 540],
    ],
    [
      ['captador.a.mais', 'volume.3'], ['captador.b.menos', 'terra'],
      ['volume.1', 'terra'], ['volume.2', 'jack.ponta'],
      ['volume.3', 'tone.2'], ['tone.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    { chave: ':unica', linhas: [{ captador: 2 }] },
  )

export const projetoJazzBass = (): Projeto =>
  doisVolumes(
    'Jazz Bass',
    captadorDoCatalogo("Fender Pure Vintage '74 J, ponte", 'ponte', 'Ponte'),
    captadorDoCatalogo("Fender Pure Vintage '74 J, braço", 'braco', 'Braço'),
    { ponte: 1, braco: 1 },
  )

export const projetoPj = (): Projeto =>
  doisVolumes(
    'PJ',
    captadorDoCatalogo('Seymour Duncan SJB-1, ponte', 'ponte', 'Ponte'),
    captadorDoCatalogo('Seymour Duncan SPB-1', 'braco', 'Braço'),
    { ponte: 1, braco: 2 },
  )

export const projetoSoapbars = (): Projeto =>
  doisVolumes(
    'Dois soapbars',
    captadorDoCatalogo('Sadowsky soapbar, ponte', 'ponte', 'Ponte'),
    captadorDoCatalogo('Sadowsky soapbar, braço', 'braco', 'Braço'),
    { ponte: 2, braco: 2 },
  )

/** Versão passiva: o StingRay de fábrica tem circuito ativo. Posição 1 em paralelo, 2 em série. */
export const projetoMusicMan = (): Projeto =>
  montar(
    'Music Man passivo',
    [
      [captadorDoCatalogo('Seymour Duncan SMB-4A', 'captador', 'Captador'), 230, 0],
      [miniToggle('toggle', 'Paralelo e série'), 0, 280],
      [potDeBaixo('volume', 'Volume', 'volume'), 270, 280],
      [potDeBaixo('tone', 'Tone', 'tone'), 460, 280],
      [capDeBaixo, 650, 280],
      [ponteDeBaixo, 200, 560],
      [jack, 650, 540],
    ],
    [
      ['captador.a.mais', 'volume.3'], ['captador.b.menos', 'terra'],
      ['captador.a.menos', 'toggle.A0'], ['captador.b.mais', 'toggle.B0'],
      // 1: cada bobina vai do sinal ao terra. 2: a emenda une as duas.
      ['toggle.A1', 'terra'], ['toggle.B1', 'volume.3'], ['toggle.A2', 'toggle.B2'],
      ['volume.1', 'terra'], ['volume.2', 'jack.ponta'],
      ['volume.3', 'tone.2'], ['tone.1', 'cap.a'], ['cap.b', 'terra'],
      ['jack.manga', 'terra'],
    ],
    { chave: 'toggle', linhas: [{ captador: 2 }, { captador: 2 }] },
  )

// ---------------------------------------------------------------- baixo com preamp

const doCatalogo = (chave: string, id: string, nome: string): Peca => acharItem(chave)!.criar(id, nome)
const jackEstereo: Peca = { tipo: 'jack', id: 'jack', nome: 'Jack', estereo: true }
/** O manual deixa o valor por conta do captador. */
const volumeDoPreamp: Peca = { ...(potDeBaixo('volume', 'Volume', 'volume') as Extract<Peca, { tipo: 'potenciometro' }>), origem: com250 }
const precision = captadorDoCatalogo("Fender Pure Vintage '63 P", 'captador', 'Captador')

/** Energia, terras e controles do OBP-1. Diagrama do fabricante, página 1. */
const FIOS_DO_OBP1: Par[] = [
  ['preamp.graves.1', 'graves.1'], ['preamp.graves.2', 'graves.2'],
  ['preamp.agudos.1', 'agudos.1'], ['preamp.agudos.2', 'agudos.2'], ['preamp.agudos.3', 'agudos.3'],
  ['preamp.mais', 'bateria.mais'], ['bateria.menos', 'jack.anel'],
  ['preamp.terra', 'terra'], ['captador.b.menos', 'terra'], ['volume.1', 'terra'], ['jack.manga', 'terra'],
  ['captador.a.mais', 'volume.2'],
]
const pecasDoObp1 = (dx: number): Lugar[] => [
  [precision, 0, 0],
  [preampDoCatalogo('Aguilar OBP-1', 'preamp', 'Preamp'), 360, 0],
  [volumeDoPreamp, 0, 290],
  [doCatalogo('controle-25', 'graves', 'Graves'), 190 + dx, 290],
  [doCatalogo('controle-25', 'agudos', 'Agudos'), 380 + dx, 290],
  [doCatalogo('bateria-18', 'bateria', 'Bateria'), 570 + dx, 290],
  [ponteDeBaixo, 190, 590],
  [jackEstereo, 570 + dx, 570],
]

export const projetoObp1 = (): Projeto =>
  montar(
    'Baixo com Aguilar OBP-1',
    pecasDoObp1(0),
    [...FIOS_DO_OBP1, ['volume.3', 'preamp.entrada'], ['preamp.saida', 'jack.ponta']],
    { chave: ':unica', linhas: [{ captador: 2 }] },
  )

/** Chave do diagrama do fabricante. 1: passa pelo preamp. 2: do volume direto ao jack, com a entrada no terra. */
export const projetoObp1Passivo = (): Projeto =>
  montar(
    'Baixo com OBP-1 e chave passiva',
    [...pecasDoObp1(260), [miniToggle('toggle', 'Ativo e passivo'), 190, 290]],
    [
      ...FIOS_DO_OBP1,
      ['toggle.A0', 'preamp.entrada'], ['toggle.A1', 'volume.3'], ['toggle.A2', 'terra'],
      ['toggle.B0', 'jack.ponta'], ['toggle.B1', 'preamp.saida'], ['toggle.B2', 'volume.3'],
    ],
    { chave: 'toggle', linhas: [{ captador: 2 }, { captador: 2 }] },
  )

/** Um captador só: o diagrama manda tirar o blend e ligar o captador direto no volume. */
export const projetoObp3 = (): Projeto =>
  montar(
    'Baixo com Aguilar OBP-3',
    [
      [precision, 0, 0],
      [preampDoCatalogo('Aguilar OBP-3', 'preamp', 'Preamp'), 340, 0],
      [volumeDoPreamp, 0, 290],
      [doCatalogo('controle-50', 'graves', 'Graves'), 190, 290],
      [doCatalogo('controle-50', 'medios', 'Médios'), 380, 290],
      [doCatalogo('controle-50', 'agudos', 'Agudos'), 570, 290],
      [miniToggle('freq', '400 e 800 Hz'), 760, 290],
      [ponteDeBaixo, 100, 610],
      [doCatalogo('bateria-18', 'bateria', 'Bateria'), 570, 600],
      [jackEstereo, 790, 590],
    ],
    [
      ['captador.a.mais', 'volume.3'], ['captador.b.menos', 'terra'], ['volume.1', 'terra'], ['volume.2', 'preamp.entrada'],
      ['preamp.saida', 'jack.ponta'], ['preamp.terra', 'terra'], ['jack.manga', 'terra'],
      ['preamp.mais', 'bateria.mais'], ['bateria.menos', 'jack.anel'],
      ...['graves', 'medios', 'agudos'].flatMap((c) => ['1', '2', '3'].map((n): Par => [`preamp.${c}.${n}`, `${c}.${n}`])),
      ['preamp.freq.a1', 'freq.A0'], ['preamp.freq.a2', 'freq.A1'], ['preamp.freq.b1', 'freq.B1'], ['preamp.freq.b2', 'freq.B0'],
    ],
    { chave: 'freq', linhas: [{ captador: 2 }, { captador: 2 }] },
  )

/** Captadores, balanço, EQ, volume e jack, na ordem do manual BQC System. As cordas não vão ao terra: a ficha dos captadores proíbe. */
export const projetoEmg = (): Projeto =>
  montar(
    'Baixo com EMG 35DC ativos',
    [
      ...emFila(captadorDoCatalogo('EMG 35DC', 'ponte', 'Ponte'), captadorDoCatalogo('EMG 35DC', 'braco', 'Braço')),
      [preampDoCatalogo('EMG B118 (balanço para ativos)', 'balanco', 'Balanço B118'), 0, 290],
      [preampDoCatalogo('EMG BQC', 'eq', 'Equalizador BQC'), 290, 290],
      [doCatalogo('volume-25', 'volume', 'Volume'), 700, 290],
      [doCatalogo('terra', 'terra', 'Terra'), 60, 600],
      [doCatalogo('bateria-18', 'bateria', 'Bateria'), 330, 600],
      [jackEstereo, 600, 590],
    ],
    [
      ['ponte.sinal', 'balanco.entrada1'], ['braco.sinal', 'balanco.entrada2'],
      ['balanco.saida', 'eq.entrada'], ['eq.saida', 'volume.3'], ['volume.2', 'jack.ponta'],
      ['ponte.terra', 'terra'], ['braco.terra', 'terra'], ['balanco.terra', 'terra'], ['eq.terra', 'terra'],
      ['volume.1', 'terra'], ['jack.manga', 'terra'],
      ['ponte.mais', 'bateria.mais'], ['braco.mais', 'bateria.mais'], ['balanco.mais', 'bateria.mais'], ['eq.mais', 'bateria.mais'],
      ['bateria.menos', 'jack.anel'],
    ],
    { chave: ':unica', linhas: [{ ponte: 2, braco: 2 }] },
  )

// ---------------------------------------------------------------- violão

/** Sem volume: o piezo vai direto ao jack. Sem ponte das cordas no terra: a do violão é de madeira. */
const piezoDireto = (nome: string, modelo: string) => (): Projeto =>
  montar(
    nome,
    [[captadorDoCatalogo(modelo, 'piezo', 'Piezo'), 0, 0], [jack, 50, 280]],
    [['piezo.a.mais', 'jack.ponta'], ['piezo.a.menos', 'jack.manga']],
    { chave: ':unica', linhas: [{ piezo: 1 }] },
  )

export const projetoRastilho = piezoDireto('Piezo de rastilho', 'Piezo de rastilho genérico')
export const projetoTresDiscos = piezoDireto('Piezo de 3 discos', '3 discos Murata 7BB-27-4')

export const projetoBoca = (): Projeto =>
  montar(
    'Captador de boca com volume',
    [
      [captadorDoCatalogo('Fender Cypress', 'captador', 'Captador de boca'), 70, 0],
      [pot('volume', 'Volume', 'volume', 250e3), 0, 280],
      [jack, 230, 280],
    ],
    [
      ['captador.a.mais', 'volume.3'], ['captador.a.menos', 'jack.manga'],
      ['volume.1', 'jack.manga'], ['volume.2', 'jack.ponta'],
    ],
    { chave: ':unica', linhas: [{ captador: 1 }] },
  )

interface Modelo {
  nome: string
  detalhe: string
  instrumento: Instrumento
  criar: () => Projeto
}

const DE_GUITARRA: Omit<Modelo, 'instrumento'>[] = [
  { nome: 'Ibanez HSH', detalhe: 'Chave de 5, split nas posições 2 e 4', criar: projetoHsh },
  { nome: 'HSH com dois push-pulls', detalhe: 'Chave de 5, split ao puxar, treble bleed', criar: projetoPushPull },
  { nome: 'Strat', detalhe: '3 singles, chave de 5, 2 tones', criar: projetoStrat },
  { nome: 'Tele', detalhe: '2 singles, chave de 3', criar: projetoTele },
  { nome: 'Les Paul', detalhe: '2 humbuckers, toggle, 2 volumes e 2 tones', criar: projetoLesPaul },
  { nome: 'HH com toggle', detalhe: '2 humbuckers, 1 volume e 1 tone', criar: projetoHh },
  { nome: 'HSS', detalhe: 'Chave de 5, split na posição 2', criar: projetoHss },
]

const DE_BAIXO: Omit<Modelo, 'instrumento'>[] = [
  { nome: 'Precision Bass', detalhe: '1 Precision, volume e tone', criar: projetoPrecision },
  { nome: 'Jazz Bass', detalhe: '2 Jazz, 2 volumes e 1 tone', criar: projetoJazzBass },
  { nome: 'PJ', detalhe: 'Precision no braço, Jazz na ponte, 2 volumes', criar: projetoPj },
  { nome: 'Music Man passivo', detalhe: 'Paralelo ou série. O de fábrica é ativo', criar: projetoMusicMan },
  { nome: 'Dois soapbars', detalhe: '2 soapbars, 2 volumes e 1 tone', criar: projetoSoapbars },
  { nome: 'Aguilar OBP-1', detalhe: 'Ativo: graves e agudos, 18 V', criar: projetoObp1 },
  { nome: 'Aguilar OBP-1 com chave passiva', detalhe: 'Posição 1 ativa, posição 2 passiva', criar: projetoObp1Passivo },
  { nome: 'EMG 35DC ativos', detalhe: '2 captadores ativos, balanço B118 e BQC, 18 V', criar: projetoEmg },
  { nome: 'Aguilar OBP-3', detalhe: 'Ativo: graves, médios e agudos, 18 V', criar: projetoObp3 },
]

const DE_VIOLAO: Omit<Modelo, 'instrumento'>[] = [
  { nome: 'Piezo de rastilho', detalhe: 'Direto no jack, sem volume', criar: projetoRastilho },
  { nome: 'Piezo de 3 discos', detalhe: 'Colados no tampo, direto no jack', criar: projetoTresDiscos },
  { nome: 'Captador de boca com volume', detalhe: '1 captador magnético e 1 volume', criar: projetoBoca },
]

export const MODELOS: Modelo[] = [
  ...DE_GUITARRA.map((m): Modelo => ({ ...m, instrumento: 'guitarra' })),
  ...DE_BAIXO.map((m): Modelo => ({ ...m, instrumento: 'baixo' })),
  ...DE_VIOLAO.map((m): Modelo => ({ ...m, instrumento: 'violao' })),
]
