import type { Circuito, Origem } from '../motor/tipos.ts'
import { blade5 } from './chaves.ts'

const uiuc = (modelo: string): Origem => ({
  selo: 'Medido',
  fonte: `UIUC Physics 406, ${modelo}. Bobinas supostas iguais`,
})
const dimarzio: Origem = { selo: 'Fabricante', fonte: 'Diagrama HSH da DiMarzio, 10/2023' }

// O diagrama diz só "custom taper", sem percentual.
const origemCurva: Origem = { selo: 'Aproximado', fonte: 'Curva A da CTS 450G, usada como referência' }

/** HSH com split nas posições 2 e 4, conforme a ligação da DiMarzio. */
export const hsh: Circuito = {
  pecas: [
    {
      tipo: 'captador',
      id: 'ponte',
      nome: 'Ponte',
      bobinas: [
        { id: 'a', nome: 'North Coil', resistencia: 8495 },
        { id: 'b', nome: 'South Coil', resistencia: 8495 },
      ],
      origem: uiuc('DiMarzio Tone Zone, 16,99 kΩ'),
    },
    {
      tipo: 'captador',
      id: 'meio',
      nome: 'Meio',
      bobinas: [{ id: 'a', nome: 'Bobina', resistencia: 6400 }],
      origem: { selo: 'Aproximado', fonte: 'Valor de exemplo, sem medição' },
    },
    {
      tipo: 'captador',
      id: 'braco',
      nome: 'Braço',
      bobinas: [
        { id: 'a', nome: 'North Coil', resistencia: 6245 },
        { id: 'b', nome: 'South Coil', resistencia: 6245 },
      ],
      origem: uiuc('DiMarzio Air Norton, 12,49 kΩ'),
    },
    blade5('chave'),
    { tipo: 'potenciometro', id: 'volume', nome: 'Volume', funcao: 'volume', resistencia: 500e3, curva: 'audio10', origem: dimarzio, origemCurva },
    { tipo: 'potenciometro', id: 'tone', nome: 'Tone', funcao: 'tone', resistencia: 500e3, curva: 'audio10', origem: dimarzio, origemCurva },
    { tipo: 'capacitor', id: 'cap', nome: 'Capacitor de tone', capacitancia: 22e-9, dieletrico: 'ceramico', origem: dimarzio },
    { tipo: 'ponto', id: 'terra', nome: 'Ponte das cordas', aterramento: true, formato: 'ponte' },
    { tipo: 'jack', id: 'jack', nome: 'Jack' },
  ],
  fios: [
    ['ponte.a.mais', 'chave.A1'],
    ['ponte.a.menos', 'ponte.b.mais'],
    ['ponte.b.mais', 'chave.B1'],
    ['ponte.b.menos', 'terra'],
    ['meio.a.mais', 'chave.A2'],
    ['meio.a.menos', 'terra'],
    ['braco.a.mais', 'chave.A3'],
    ['braco.a.menos', 'braco.b.mais'],
    ['braco.b.mais', 'chave.B3'],
    ['braco.b.menos', 'terra'],
    // B2 no terra: aterra a emenda do humbucker só nas posições 2 e 4.
    ['chave.B2', 'terra'],
    ['chave.A0', 'volume.3'],
    ['volume.2', 'jack.ponta'],
    ['volume.1', 'terra'],
    ['chave.A0', 'tone.2'],
    ['tone.1', 'cap.a'],
    ['cap.b', 'terra'],
    ['jack.manga', 'terra'],
    ['ponte.shield', 'terra'],
    ['braco.shield', 'terra'],
  ],
}
