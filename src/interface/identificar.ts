import { DIELETRICOS, modeloPelaFonte, resumirPreamp } from '../catalogo/pecas.ts'
import type { Captador, Chave, Peca } from '../motor/tipos.ts'
import { cordasDe, ehPiezo, FORMATOS, formatoDe, instrumentoDoFormato } from '../projeto/formatos.ts'
import { formatarCapacitancia, formatarResistencia, valorDoCaptador } from '../projeto/textos.ts'
import { formatoDaChave } from './medidas.ts'

const FUNCOES = { volume: 'Volume', tone: 'Tone', outro: 'Outra função' }
const CURVAS = { audio10: 'curva áudio 10%', linear: 'curva linear' }
const CHAVES: Record<NonNullable<Chave['formato']>, string> = {
  lamina: 'Chave seletora de lâmina',
  super: 'Chave seletora Super Switch',
  toggle: 'Chave seletora toggle',
  mini: 'Mini toggle on-on',
  'push-pull': 'Chave push-pull',
}

const fiosDe = (c: Captador) => `${c.condutores ?? c.bobinas.length * 2} fios${c.bobinas.length > 1 && !c.semShield ? ' e shield' : ''}`

/** O que a peça é, qualquer que seja o nome dado a ela. */
export function identificar(p: Peca): { tipo: string; variacao: string } {
  switch (p.tipo) {
    case 'captador': {
      const f = formatoDe(p)
      const modelo = p.modelo ?? modeloPelaFonte(p) ?? p.marca ?? 'Modelo não informado'
      if (ehPiezo(f)) return { tipo: FORMATOS[f], variacao: `${modelo}. ${valorDoCaptador(p)}, 2 fios` }
      if (p.ativo) return { tipo: `Captador ${FORMATOS[f]} ativo`, variacao: `${modelo}. 3 fios: sinal, terra e +` }
      return {
        tipo: instrumentoDoFormato(f) === 'violao' ? `Captador de ${FORMATOS[f].toLowerCase()}` : `Captador ${FORMATOS[f]}`,
        variacao: `${modelo}. ${p.bobinas.length > 1 ? `${p.bobinas.length} bobinas` : '1 bobina'}, ${fiosDe(p)}`,
      }
    }
    case 'potenciometro':
      return {
        tipo: p.pushPull ? 'Potenciômetro push-pull' : 'Potenciômetro',
        variacao: `${FUNCOES[p.funcao]}, ${formatarResistencia(p.resistencia)}, ${CURVAS[p.curva]}`,
      }
    case 'chave': {
      const polos = new Set(p.terminais.map((t) => t[0])).size
      return {
        tipo: CHAVES[formatoDaChave(p)],
        variacao: `${p.posicoes.length} posições, ${polos === 1 ? '1 polo' : `${polos} polos`}, ${p.terminais.length} terminais`,
      }
    }
    case 'capacitor': {
      const t = p.tolerancia
      return {
        tipo: p.dieletrico ? `Capacitor, ${DIELETRICOS[p.dieletrico].toLowerCase()}` : 'Capacitor',
        variacao: [
          formatarCapacitancia(p.capacitancia),
          p.tensao && `${p.tensao.valor.toLocaleString('pt-BR')} V`,
          t && (t.menos === t.mais ? `±${t.mais}%` : `−${t.menos}% a +${t.mais}%`),
        ]
          .filter(Boolean)
          .join(', '),
      }
    }
    case 'resistor':
      return { tipo: 'Resistor', variacao: formatarResistencia(p.resistencia) }
    case 'jack':
      return p.estereo
        ? { tipo: 'Jack estéreo', variacao: '3 terminais: ponta, anel e manga' }
        : { tipo: 'Jack', variacao: 'Mono, 2 terminais: ponta e manga' }
    case 'bateria':
      return { tipo: 'Bateria', variacao: p.tensao === 18 ? '18 V: duas de 9 V em série' : '9 V' }
    case 'preamp':
      return { tipo: 'Preamp', variacao: `${p.modelo ?? p.marca ?? 'Modelo não informado'}. ${resumirPreamp(p)}` }
    case 'ponto':
      if (p.formato === 'ponte') return { tipo: 'Ponte das cordas', variacao: `${cordasDe(p)} cordas, ligada ao terra` }
      return p.aterramento
        ? { tipo: 'Terra', variacao: 'Carcaça e blindagem' }
        : { tipo: 'Emenda', variacao: 'Junta fios no ar' }
  }
}
