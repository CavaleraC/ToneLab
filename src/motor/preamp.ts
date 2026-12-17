/**
 * Regras da energia, comuns ao preamp e ao captador ativo, e do preamp: entrada e saída, e fios dos controles. O circuito de dentro não
 * é simulado. O que o preamp pede vem do cadastro dele.
 */
import { agruparFios, falha, listar, positivo, terminaisDe, unirFios, variarChaves } from './nos.ts'
import type { Captador, Circuito, CodigoDiagnostico, ControleDePreamp, Diagnostico, Jack, Peca, Potenciometro, Preamp } from './tipos.ts'

/** Diferença que ainda conta como o mesmo valor: a tolerância comum de um potenciômetro é 20%. */
export const TOLERANCIA = 0.25

const PONTAS: Record<ControleDePreamp['tipo'], string[]> = {
  placa: [''],
  pot: ['1,2', '2,3', '1,3', '1,2,3'],
  chave: ['a1,a2', 'a1,a2,b1,b2'],
}

export function validarPreamp(p: Preamp): void {
  if (p.entradas !== 1 && p.entradas !== 2) falha(`O preamp "${p.nome}" deve ter uma ou duas entradas.`)
  const ids = new Set<string>()
  for (const c of p.controles) {
    if (c.id === '' || c.id.includes('.') || ids.has(c.id)) falha(`O preamp "${p.nome}" tem um controle com id vazio, repetido ou com ponto: "${c.id}".`)
    ids.add(c.id)
    if (!PONTAS[c.tipo].includes([...c.fios].sort().join(','))) falha(`Os fios do controle "${c.nome}" do preamp "${p.nome}" não são válidos.`)
    if (c.resistencia !== undefined && !positivo(c.resistencia)) falha(`A resistência do controle "${c.nome}" deve ser um número maior que zero.`)
  }
  const fios = new Set(p.controles.flatMap((c) => c.fios.map((f) => `${c.id}.${f}`)))
  for (const f of (p.iguais ?? []).flat()) if (!fios.has(f)) falha(`O preamp "${p.nome}" não tem o fio "${f}".`)
}

export const entradasDe = (p: Preamp) => (p.entradas === 2 ? ['entrada1', 'entrada2'] : ['entrada']).map((e) => `${p.id}.${e}`)

// ------------------------------------------------------------------ energia

interface Forca {
  /** Volts de `a` em relação a `b`. `null` se nenhuma bateria os une. */
  tensao: (a: string, b: string) => number | null
  unidos: (a: string, b: string) => boolean
  /** Baterias em curto. */
  curto: string[]
}

/** Só fios, chaves e baterias levam energia. O plugue une o anel à manga. */
function medirForca(circuito: Circuito, jack: Jack, chaves: Record<string, number>, plugue: boolean): Forca {
  const { no } = unirFios(circuito, chaves, jack.estereo && plugue ? [[`${jack.id}.anel`, `${jack.id}.manga`]] : [])
  const baterias = circuito.pecas
    .filter((p) => p.tipo === 'bateria')
    .map((p) => ({ id: p.id, mais: no(`${p.id}.mais`), menos: no(`${p.id}.menos`), volts: p.tensao as number }))

  const potencial = new Map<number, { grupo: number; volts: number }>()
  for (const inicio of baterias.map((b) => b.menos)) {
    if (potencial.has(inicio)) continue
    potencial.set(inicio, { grupo: inicio, volts: 0 })
    const fila = [inicio]
    while (fila.length > 0) {
      const atual = fila.pop()!
      const { volts } = potencial.get(atual)!
      for (const b of baterias) {
        for (const [de, para, soma] of [[b.menos, b.mais, b.volts], [b.mais, b.menos, -b.volts]] as const) {
          if (de !== atual || potencial.has(para)) continue
          potencial.set(para, { grupo: inicio, volts: volts + soma })
          fila.push(para)
        }
      }
    }
  }
  return {
    tensao: (a, b) => {
      const [x, y] = [potencial.get(no(a)), potencial.get(no(b))]
      return x && y && x.grupo === y.grupo ? x.volts - y.volts : null
    },
    unidos: (a, b) => no(a) === no(b),
    // Baterias que não concordam sobre a tensão de um ponto estão uma contra a outra.
    curto: baterias.filter((b) => potencial.get(b.mais)!.volts - potencial.get(b.menos)!.volts !== b.volts).map((b) => b.id),
  }
}

/** O que precisa de bateria para o sinal passar. */
const precisaDeBateria = (p: Peca): p is Preamp | Captador => p.tipo === 'preamp' || (p.tipo === 'captador' && p.ativo !== undefined)

/** Preamps e captadores ativos com energia e terra, com o plugue no jack. */
export function pecasLigadas(circuito: Circuito, jack: Jack, chaves: Record<string, number>): Set<string> {
  const forca = medirForca(circuito, jack, chaves, true)
  const ligado = (p: Peca) =>
    forca.curto.length === 0 && forca.unidos(`${p.id}.terra`, `${jack.id}.manga`) && (forca.tensao(`${p.id}.mais`, `${p.id}.terra`) ?? 0) > 0
  return new Set(circuito.pecas.flatMap((p) => (precisaDeBateria(p) && ligado(p) ? [p.id] : [])))
}

// ------------------------------------------------------------------ controles

type Defeito = 'controle-solto' | 'controle-errado' | 'controle-invertido' | 'controle-valor'

interface ControleConferido {
  controle: ControleDePreamp
  /** Potenciômetro ligado a ele. */
  pot?: Potenciometro
  defeitos: Defeito[]
}

/** Terminal em que cada fio cai quando o 1 e o 3 estão trocados. */
const ESPELHO: Record<string, string> = { '1': '3', '2': '2', '3': '1' }

function conferirControles(circuito: Circuito, preamp: Preamp, chaves: Record<string, number>): ControleConferido[] {
  const ilhas = agruparFios(circuito)
  const pontos = new Set(circuito.pecas.flatMap((p) => (p.tipo === 'ponto' ? [p.id] : [])))
  /** Onde um fio de controle nunca vai: jack, bateria e os outros fios do preamp. */
  const proibidos = new Set([preamp, ...circuito.pecas.filter((p) => p.tipo === 'jack' || p.tipo === 'bateria')].flatMap(terminaisDe))

  const iguais = (preamp.iguais ?? []).map((par) => par.map((f) => `${preamp.id}.${f}`))
  /** O fio e os que são o mesmo ponto que ele por dentro. */
  const grupo = (fio: string) => {
    const g = new Set([fio])
    for (let antes = 0; antes !== g.size; ) {
      antes = g.size
      for (const par of iguais) if (par.some((f) => g.has(f))) par.forEach((f) => g.add(f))
    }
    return [...g]
  }
  const isolado = (t: string) => [...ilhas(t)].every((x) => x === t || pontos.has(x))

  const conferirPot = (controle: ControleDePreamp): ControleConferido => {
    const fios = controle.fios.map((lugar) => {
      const fio = `${preamp.id}.${controle.id}.${lugar}`
      const juntos = grupo(fio)
      return { lugar, proprioSolto: isolado(fio), solto: juntos.some(isolado), juntos, alcance: new Set(juntos.flatMap((f) => [...ilhas(f)])) }
    })
    if (fios.every((f) => f.proprioSolto)) return { controle, defeitos: controle.opcional ? [] : ['controle-solto'] }

    const certos = (p: Potenciometro, espelho: boolean) =>
      fios.filter(({ lugar, alcance }) => alcance.has(`${p.id}.${espelho ? ESPELHO[lugar] : lugar}`)).length
    const melhor = circuito.pecas
      .filter((p): p is Potenciometro => p.tipo === 'potenciometro')
      .map((pot) => ({ pot, acertos: Math.max(certos(pot, false), certos(pot, true)) }))
      .filter((c) => c.acertos > 0)
      .sort((a, b) => b.acertos - a.acertos)[0]

    if (fios.some((f) => [...f.alcance].some((t) => proibidos.has(t) && !f.juntos.includes(t)))) {
      // Unido ao terra, o alcance inclui potenciômetros que não são dele: um acerto só não basta.
      return { controle, ...(melhor && melhor.acertos > 1 && { pot: melhor.pot }), defeitos: ['controle-errado'] }
    }
    if (!melhor) return { controle, defeitos: ['controle-errado'] }

    const { pot } = melhor
    const defeitos: Defeito[] = []
    const ligados = fios.filter((f) => !f.solto || f.alcance.has(`${pot.id}.${f.lugar}`))
    if (ligados.length < fios.length) defeitos.push('controle-solto')
    const todosEm = (espelho: boolean) => ligados.every(({ lugar, alcance }) => alcance.has(`${pot.id}.${espelho ? ESPELHO[lugar] : lugar}`))
    if (!todosEm(false)) defeitos.push(todosEm(true) ? 'controle-invertido' : 'controle-errado')
    const { resistencia, curva } = controle
    const outroValor = resistencia !== undefined && Math.abs(pot.resistencia / resistencia - 1) > TOLERANCIA
    if (outroValor || (curva !== undefined && curva !== pot.curva)) defeitos.push('controle-valor')
    return { controle, pot, defeitos }
  }

  const redes = variarChaves(circuito, chaves).map((c) => unirFios(circuito, c))
  const conferirChave = (controle: ControleDePreamp): ControleConferido => {
    const fio = (f: string) => `${preamp.id}.${controle.id}.${f}`
    const soltos = controle.fios.filter((f) => isolado(fio(f)))
    if (soltos.length === controle.fios.length && controle.opcional) return { controle, defeitos: [] }
    if (soltos.length > 0) return { controle, defeitos: ['controle-solto'] }

    const pares = ['a', 'b'].filter((l) => controle.fios.includes(`${l}1`)).map((l) => [fio(`${l}1`), fio(`${l}2`)] as const)
    let fecha = false
    for (const { no } of redes) {
      const unidos = pares.map(([x, y]) => no(x) === no(y))
      fecha ||= unidos[0]!
      const cruzado = pares.some((par) => {
        const aceitos = par.flatMap(grupo)
        return [...proibidos].some((t) => !aceitos.includes(t) && par.some((x) => no(x) === no(t)))
      })
      if (cruzado || unidos.some((u) => u !== unidos[0])) return { controle, defeitos: ['controle-errado'] }
    }
    return { controle, defeitos: fecha ? [] : ['controle-errado'] }
  }

  return preamp.controles.flatMap((c) => (c.tipo === 'placa' ? [] : [c.tipo === 'pot' ? conferirPot(c) : conferirChave(c)]))
}

/** Potenciômetros que são controle de um preamp: não se espera deles o que se espera de um volume. */
export function potsDeControle(circuito: Circuito, chaves: Record<string, number>): Set<string> {
  return new Set(
    circuito.pecas.flatMap((p) => (p.tipo === 'preamp' ? conferirControles(circuito, p, chaves).flatMap((c) => (c.pot ? [c.pot.id] : [])) : [])),
  )
}

// ------------------------------------------------------------------ diagnósticos

/** O que o teste mede para estas regras, com os botões no meio para nenhum cortar o som. */
export interface Sonda {
  /** Algum captador chega ao terminal, com os preamps funcionando. */
  sinal: (terminal: string) => boolean
  /** O mesmo, sem passar por nenhum preamp. Com `de`, só de captador desse tipo. */
  sinalDireto: (terminal: string, de?: 'ativo' | 'passivo') => boolean
  /** Há caminho entre os dois que não passa pela manga. */
  caminho: (a: string, b: string) => boolean
}

/** Um diagnóstico por código, com todos os envolvidos. */
export function conferirPreamps(
  circuito: Circuito,
  jack: Jack,
  chaves: Record<string, number>,
  sondar: (chaves: Record<string, number>) => Sonda,
  /** A saída de um preamp ou de um captador ativo vai ao jack na posição atual. */
  ativo: boolean,
): Diagnostico[] {
  const preamps = circuito.pecas.filter((p) => p.tipo === 'preamp')
  const achados = new Map<CodigoDiagnostico, { gravidade: 'erro' | 'aviso'; itens: { nome: string; id: string }[] }>()
  const achar = (codigo: CodigoDiagnostico, gravidade: 'erro' | 'aviso', nome: string, id: string) => {
    const a = achados.get(codigo) ?? { gravidade, itens: [] }
    achados.set(codigo, { gravidade: gravidade === 'erro' ? 'erro' : a.gravidade, itens: [...a.itens, { nome, id }] })
  }
  const ponta = `${jack.id}.ponta`
  const manga = `${jack.id}.manga`

  const cenarios = variarChaves(circuito, chaves)
  const forcas = cenarios.map((c) => medirForca(circuito, jack, c, true))
  const semPlugue = cenarios.map((c) => medirForca(circuito, jack, c, false))
  const curto = new Set([...forcas, ...semPlugue].flatMap((f) => f.curto))
  for (const p of circuito.pecas) if (curto.has(p.id)) achar('bateria-em-curto', 'erro', p.nome, p.id)

  const sondas = preamps.length > 0 ? cenarios.map(sondar) : []
  const jackEmCurto = forcas.every((f) => f.unidos(ponta, manga))

  for (const p of circuito.pecas.filter(precisaDeBateria)) {
    const [mais, terra] = [`${p.id}.mais`, `${p.id}.terra`]
    const semTerra = !forcas[0]!.unidos(terra, manga)
    if (semTerra) achar('sem-terra', 'erro', p.nome, terra)
    if (curto.size === 0) {
      // Sem o terra, a tensão é julgada pela manga: o defeito dele já está dito.
      const tensoes = forcas.map((f) => f.tensao(mais, semTerra ? manga : terra) ?? 0)
      if (tensoes.some((v) => v < 0)) achar('bateria-invertida', 'erro', p.nome, mais)
      else if (tensoes[0] === 0 && (ativo || !tensoes.some((v) => v > 0))) achar('sem-energia', 'erro', p.nome, mais)
      if (p.tipo === 'captador') {
        const maxima = p.ativo?.tensaoMaxima
        const alta = tensoes.find((v) => maxima !== undefined && v > maxima)
        if (alta !== undefined) achar('tensao-errada', 'aviso', `${p.nome} aceita até ${maxima} V e recebe ${alta} V`, mais)
      }
      const errada = tensoes.find((v) => p.tipo === 'preamp' && v > 0 && p.tensoes.length > 0 && !p.tensoes.some((t) => t === v))
      if (p.tipo === 'preamp' && errada !== undefined) achar('tensao-errada', 'aviso', `${p.nome} pede ${p.tensoes.join(' ou ')} V e recebe ${errada} V`, mais)
      if (semPlugue.every((f) => (f.tensao(mais, terra) ?? 0) > 0)) achar('bateria-sempre-ligada', 'aviso', p.nome, mais)
    }
  }

  for (const p of preamps) {
    const saida = `${p.id}.saida`
    const entradas = entradasDe(p)
    if (entradas.some((e) => forcas.every((f) => f.unidos(e, saida)))) {
      achar('preamp-unido', 'erro', p.nome, saida)
    } else {
      const mudas = entradas.filter((e) => !sondas.some((s) => s.sinal(e)))
      if (sondas.some((s) => s.sinalDireto(saida) && mudas.some((e) => s.caminho(e, ponta)))) {
        achar('preamp-trocado', 'erro', p.nome, saida)
      } else {
        for (const e of mudas) {
          const qual = entradas.length > 1 ? `${p.nome}, entrada ${e.slice(-1)}` : p.nome
          achar('preamp-sem-entrada', mudas.length === entradas.length ? 'erro' : 'aviso', qual, e)
        }
        const destinos = [ponta, ...preamps.filter((x) => x !== p).flatMap(entradasDe)]
        if (!jackEmCurto && !sondas.some((s) => destinos.some((d) => s.caminho(saida, d)))) achar('preamp-sem-saida', 'erro', p.nome, saida)
      }
      const errado = p.aceita === 'ativo' ? 'passivo' : p.aceita === 'passivo' ? 'ativo' : undefined
      if (errado && entradas.some((e) => sondas.some((s) => s.sinalDireto(e, errado)))) {
        achar('captador-incompativel', 'aviso', `${p.nome} só aceita captador ${p.aceita} e recebe um ${errado}`, p.id)
      }
    }

    for (const { controle, pot, defeitos } of conferirControles(circuito, p, chaves)) {
      const primeiro = `${p.id}.${controle.id}.${controle.fios[0]}`
      for (const d of defeitos) {
        if (d === 'controle-valor') achar(d, 'aviso', `${controle.nome} pede ${pedido(controle)}`, pot!.id)
        else achar(d, d === 'controle-errado' ? 'erro' : 'aviso', controle.nome, primeiro)
      }
    }
  }

  const mensagens: [CodigoDiagnostico, (quem: string) => string][] = [
    ['bateria-em-curto', (q) => `Bateria em curto: ${q}. Separe os fios do + e do −.`],
    ['bateria-invertida', (q) => `Bateria ao contrário: ${q}. Troque os fios do + e do − antes de ligar.`],
    ['sem-energia', (q) => `Sem energia: ${q}. Leve o + da bateria ao + da peça e o − ao anel ${jack.estereo ? 'do jack' : 'de um jack estéreo'}.`],
    ['sem-terra', (q) => `O terra não chega à manga do jack: ${q}.`],
    ['tensao-errada', (q) => `Tensão diferente da indicada: ${q}.`],
    ['bateria-sempre-ligada', (q) =>
      `Gasta a bateria mesmo sem o cabo: ${q}. ${jack.estereo ? 'Ligue o − da bateria só ao anel do jack.' : 'Use um jack estéreo, com o − da bateria no anel.'}`],
    ['preamp-unido', (q) => `Entrada e saída no mesmo ponto: ${q}. Separe os dois fios.`],
    ['preamp-trocado', (q) => `Entrada e saída trocadas: ${q}. Troque os dois fios.`],
    ['preamp-sem-entrada', (q) => `Nenhum captador chega à entrada: ${q}.`],
    ['preamp-sem-saida', (q) => `A saída do preamp não chega à ponta do jack: ${q}.`],
    ['captador-incompativel', (q) => `Captador que o preamp não aceita: ${q}.`],
    ['controle-errado', (q) => `Fio do controle no lugar errado: ${q}. Confira o terminal de cada fio.`],
    ['controle-solto', (q) => `Falta ligar fio do controle: ${q}.`],
    ['controle-invertido', (q) => `Gira ao contrário: ${q}. Troque os fios dos terminais 1 e 3.`],
    ['controle-valor', (q) => `Potenciômetro diferente do indicado: ${q}.`],
  ]
  return mensagens.flatMap(([codigo, mensagem]) => {
    const a = achados.get(codigo)
    return a ? [{ codigo, gravidade: a.gravidade, mensagem: mensagem(listar(a.itens)), alvos: a.itens.map((i) => i.id) }] : []
  })
}

/** "25 kΩ áudio". */
function pedido({ resistencia, curva }: ControleDePreamp): string {
  const partes = [resistencia !== undefined && `${(resistencia / 1000).toLocaleString('pt-BR')} kΩ`, curva && (curva === 'linear' ? 'linear' : 'áudio')]
  return partes.filter(Boolean).join(' ')
}
