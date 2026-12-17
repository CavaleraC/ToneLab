import type { ControleDePreamp, Origem, Preamp } from '../motor/tipos.ts'

/** O que o manual diz dos fios de cada preamp. O que ele não diz fica de fora. */
export interface PreampDoCatalogo extends Omit<Preamp, 'tipo' | 'id' | 'nome' | 'modelo'> {
  modelo: string
}

const obp1: Origem = { selo: 'Fabricante', fonte: 'Diagrama de ligação do Aguilar OBP-1, página 1' }
const obp3: Origem = { selo: 'Fabricante', fonte: 'Diagrama de ligação do Aguilar OBP-3, página 1' }
const bqc: Origem = { selo: 'Fabricante', fonte: 'Manual EMG BQC Control, 0230-0203K' }
const b125: Origem = { selo: 'Fabricante', fonte: 'Manual EMG BQC-HZ System, 0230-0215' }

const b118: Origem = { selo: 'Fabricante', fonte: 'Manual EMG BQC System, 0230-0217' }

const pot = (id: string, nome: string, fios: string[], resistencia: number, curva: 'linear' | 'audio10'): ControleDePreamp => ({
  id, nome, tipo: 'pot', fios, resistencia, curva,
})
const placa = (id: string, nome: string): ControleDePreamp => ({ id, nome, tipo: 'placa', fios: [] })

const CORES_AGUILAR = { entrada: 'azul', saida: 'verde', terra: 'preto', mais: 'vermelho' }
const CORES_EMG = { saida: 'branco', terra: 'preto', mais: 'vermelho' }

export const PREAMPS: PreampDoCatalogo[] = [
  {
    modelo: 'Aguilar OBP-1',
    marca: 'Aguilar',
    entradas: 1,
    tensoes: [18],
    controles: [
      pot('graves', 'Graves', ['1', '2'], 25e3, 'audio10'),
      pot('agudos', 'Agudos', ['1', '2', '3'], 25e3, 'audio10'),
    ],
    iguais: [['graves.2', 'agudos.1']],
    cores: {
      ...CORES_AGUILAR,
      'graves.1': 'violeta', 'graves.2': 'laranja',
      'agudos.1': 'laranja', 'agudos.2': 'branco', 'agudos.3': 'cinza',
    },
    origem: obp1,
    observacao: 'Os dois fios laranja são o mesmo ponto e podem ser trocados entre si. O valor do volume depende do captador.',
  },
  {
    modelo: 'Aguilar OBP-3',
    marca: 'Aguilar',
    entradas: 1,
    tensoes: [18],
    controles: [
      pot('graves', 'Graves', ['1', '2', '3'], 50e3, 'linear'),
      pot('medios', 'Médios', ['1', '2', '3'], 50e3, 'linear'),
      pot('agudos', 'Agudos', ['1', '2', '3'], 50e3, 'linear'),
      { id: 'freq', nome: '400/800 Hz', tipo: 'chave', fios: ['a1', 'a2', 'b1', 'b2'], opcional: true },
    ],
    cores: {
      ...CORES_AGUILAR,
      'graves.1': 'marrom', 'graves.2': 'cinza', 'graves.3': 'violeta',
      'medios.1': 'verde/marrom', 'medios.2': 'laranja/violeta', 'medios.3': 'vermelho/marrom',
      'agudos.1': 'branco', 'agudos.2': 'amarelo', 'agudos.3': 'violeta/branco',
      'freq.a1': 'verde/laranja', 'freq.a2': 'verde/vermelho', 'freq.b1': 'amarelo/branco', 'freq.b2': 'laranja/branco',
    },
    origem: obp3,
    observacao: 'Chave dos médios fechada: 400 Hz. Aberta, ou com os quatro fios soltos: 800 Hz.',
  },
  {
    modelo: 'EMG BQC',
    marca: 'EMG',
    entradas: 1,
    tensoes: [9, 18],
    aceita: 'ambos',
    controles: [placa('graves', 'Graves'), placa('medios', 'Médios'), placa('freq', 'Freq. médios'), placa('agudos', 'Agudos')],
    cores: { entrada: 'branco', ...CORES_EMG },
    origem: bqc,
    observacao: 'O manual recomenda 18 V. Os controles já vêm montados.',
  },
  {
    modelo: 'EMG B118 (balanço para ativos)',
    marca: 'EMG',
    entradas: 2,
    tensoes: [9, 18],
    aceita: 'ativo',
    controles: [placa('balanco', 'Balanço')],
    cores: { entrada1: 'branco', entrada2: 'branco', ...CORES_EMG },
    origem: b118,
    observacao: 'Para captador passivo, o manual indica o B125.',
  },
  {
    modelo: 'EMG B125 (balanço ativo)',
    marca: 'EMG',
    entradas: 2,
    tensoes: [9, 18],
    aceita: 'ambos',
    controles: [placa('balanco', 'Balanço')],
    cores: { entrada1: 'branco', entrada2: 'branco', ...CORES_EMG },
    origem: b125,
    observacao: 'Não use os pinos V+ dos captadores com captador passivo. Eles não aparecem aqui.',
  },
]

/** Uma entrada, uma saída, terra e +. Sem tensão nem controles: a pessoa ajusta no cadastro. */
export const PREAMP_GENERICO: PreampDoCatalogo = {
  modelo: 'Preamp genérico',
  entradas: 1,
  tensoes: [],
  controles: [],
  origem: { selo: 'Aproximado', fonte: 'Ponto de partida. Cadastre o seu para o teste conferir a tensão e os controles' },
}

export function preampDoCatalogo(modelo: string, id: string, nome: string): Preamp {
  const p = [PREAMP_GENERICO, ...PREAMPS].find((x) => x.modelo === modelo)
  if (!p) throw new Error(`Preamp fora do catálogo: ${modelo}`)
  return { tipo: 'preamp', ...p, id, nome }
}
