import type { ReactNode } from 'react'
import type { Captador, Chave, Peca, Seletor } from '../motor/tipos.ts'
import { seletorDe } from '../motor/testar.ts'
import { formatarCapacitancia, formatarResistencia } from '../projeto/textos.ts'
import { Alavanca } from './Alavanca.tsx'
import { CAPACITOR, corDoCapacitor, TINTA } from './cores.ts'
import { Giro } from './Giro.tsx'
import { Puxador } from './Puxador.tsx'
import { comum, formatoDaChave, FURO, medidas, PINO, SUPER, type Lugar, type Medidas } from './medidas.ts'

interface Props {
  peca: Peca
  porTras: boolean
  posicao: number
  giro: number
  /** `captador.bobina` das bobinas que soam. */
  ativas: Set<string>
}

/**
 * Desenho de uma peça, em coordenadas próprias. Por trás, as posições espelham e
 * os textos continuam legíveis. Os pinos ficam onde `medidas` manda.
 */
export function Desenho(props: Props) {
  const { peca, porTras } = props
  const m = medidas(peca, porTras)
  const valor = valorNoNome(peca)
  return (
    <>
      <Corpo {...props} m={m} />
      <text x={m.w / 2} y={m.nome ?? 15} textAnchor="middle" className="rotulo fill-baquelite text-[15px]">
        {cortar(peca.nome, m.w - valor.length * 7)}
        {valor && (
          <tspan dx={6} className="font-normal">
            {valor}
          </tspan>
        )}
      </text>
    </>
  )
}

const NENHUMA = new Set<string>()

/** Só a figura, sem nome nem valor, para a lista de peças. */
export function Miniatura({ peca, altura }: { peca: Peca; altura: number }) {
  const m = medidas(peca)
  const topo = m.nome ? 0 : peca.tipo === 'chave' ? 14 : 20
  return (
    // Alavancas e botões do desenho não funcionam aqui.
    <span inert aria-hidden className="pointer-events-none flex justify-center">
      <svg height={altura} viewBox={`0 ${topo} ${m.w} ${m.h - topo}`} className="max-w-full">
        <Corpo peca={peca} porTras={false} posicao={1} giro={1} ativas={NENHUMA} m={m} />
      </svg>
    </span>
  )
}

/** Valor ao lado do nome. Capacitor e resistor trazem o valor no próprio corpo. */
function valorNoNome(p: Peca): string {
  if (p.tipo === 'potenciometro') return formatarResistencia(p.resistencia)
  if (p.tipo === 'captador') return formatarResistencia(p.bobinas.reduce((s, b) => s + b.resistencia, 0))
  return ''
}

const cortar = (nome: string, w: number) => {
  const cabem = Math.floor((w + 50) / 7)
  return nome.length > cabem ? `${nome.slice(0, cabem - 1)}…` : nome
}

function Corpo({ peca, porTras, posicao, giro, ativas, m }: Props & { m: Medidas }) {
  const meio = m.w / 2
  switch (peca.tipo) {
    case 'captador':
      return <CorpoCaptador peca={peca} ativas={ativas} m={m} />
    case 'chave':
      return <CorpoChave peca={peca} posicao={posicao} porTras={porTras} m={m} />
    case 'potenciometro': {
      const seletor = seletorDe(peca)
      const centro = m.lugares.find((l) => l.rotulo === '2')!.x
      const dele = (l: Lugar) => ['1', '2', '3'].includes(l.rotulo)
      const lados = [m.lugares.filter((l) => !dele(l) && l.x < centro), m.lugares.filter((l) => !dele(l) && l.x > centro)]
      return (
        <>
          <Pinos m={m} />
          {seletor && (
            <>
              {/* A chave fica atrás do potenciômetro: o suporte une os dois. */}
              <rect x={6} y={80} width={m.w - 12} height={30} rx={4} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
              {lados.map(
                (l, i) =>
                  l.length > 0 && (
                    <rect
                      key={i}
                      x={Math.min(...l.map((p) => p.x)) - 14}
                      y={88}
                      width={Math.max(...l.map((p) => p.x)) - Math.min(...l.map((p) => p.x)) + 28}
                      height={46}
                      rx={3}
                      className="fill-fenolite stroke-baquelite"
                      strokeWidth={1.5}
                    />
                  ),
              )}
              <Contatos peca={seletor} posicao={posicao} m={m} />
            </>
          )}
          <rect x={centro - 44} y={96} width={88} height={38} rx={3} className="fill-fenolite stroke-baquelite" strokeWidth={1.5} />
          <NomesDosPinos m={m} />
          <circle cx={centro} cy={68} r={45} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          <Giro id={peca.id} nome={peca.nome} giro={giro} porTras={porTras} cx={centro} cy={68} puxado={!!seletor && posicao > 1} />
          {seletor && <Puxador seletor={seletor} posicao={posicao} x={centro + 54} y={42} />}
        </>
      )
    }
    case 'capacitor': {
      const [a, b] = m.lugares as [Lugar, Lugar]
      const [esquerda, direita] = [Math.min(a.x, b.x), Math.max(a.x, b.x)]
      const cor = corDoCapacitor(peca)
      const { corpo, texto } = cor ? CAPACITOR[cor] : { corpo: 'var(--color-marfim)', texto: 'var(--color-baquelite)' }
      const oleo = peca.dieletrico === 'papel-oleo'
      const perna = oleo
        ? `M${esquerda} ${a.y + 4}V52Q${esquerda} 44 ${esquerda + 8} 44H${direita - 8}Q${direita} 44 ${direita} 52V${b.y + 4}`
        : `M${a.x} 70V${a.y + 4}M${b.x} 70V${b.y + 4}`
      return (
        <>
          <path d={perna} fill="none" className="stroke-baquelite" strokeWidth={5.5} strokeLinecap="round" />
          <path d={perna} fill="none" className="stroke-metal" strokeWidth={3} strokeLinecap="round" />
          {oleo ? (
            <>
              <rect x={27} y={25} width={96} height={38} rx={6} fill={corpo} className="stroke-baquelite" strokeWidth={1.5} />
              {/* Tampas de metal nas pontas. */}
              <path d="M36 25H33Q27 25 27 31V57Q27 63 33 63H36Z" className="fill-chapa stroke-baquelite" strokeWidth={1.2} />
              <path d="M114 25H117Q123 25 123 31V57Q123 63 117 63H114Z" className="fill-chapa stroke-baquelite" strokeWidth={1.2} />
            </>
          ) : peca.dieletrico === 'ceramico' ? (
            // Disco, com a resina escorrida nas pernas.
            <path
              d="M22 74Q14 64 14 51A31 31 0 0 1 76 51Q76 64 68 74L65 82H57L54 79H36L33 82H25Z"
              fill={corpo}
              className="stroke-baquelite"
              strokeWidth={1.5}
              strokeLinejoin="round"
            />
          ) : (
            <rect x={9} y={24} width={72} height={56} rx={12} fill={corpo} className="stroke-baquelite" strokeWidth={1.5} />
          )}
          <path
            d={oleo ? 'M43 31H98' : 'M24 42Q29 30 41 27'}
            fill="none"
            className="stroke-camada"
            opacity={0.55}
            strokeWidth={3}
            strokeLinecap="round"
          />
          <text x={meio} y={oleo ? 51 : 58} textAnchor="middle" fill={texto} className="rotulo text-[17px]">
            {formatarCapacitancia(peca.capacitancia)}
          </text>
          <NomesDasPernas a={a} b={b} />
        </>
      )
    }
    case 'resistor': {
      const [a, b] = m.lugares as [Lugar, Lugar]
      const [esquerda, direita] = [Math.min(a.x, b.x), Math.max(a.x, b.x)]
      const perna = `M${esquerda} ${a.y + 4}V56Q${esquerda} 48 ${esquerda + 8} 48H${direita - 8}Q${direita} 48 ${direita} 56V${b.y + 4}`
      return (
        <>
          <path d={perna} fill="none" className="stroke-baquelite" strokeWidth={5.5} strokeLinecap="round" />
          <path d={perna} fill="none" className="stroke-metal" strokeWidth={3} strokeLinecap="round" />
          <path
            d="M24 42Q24 35 31 35H36Q40 35 42 38H68Q70 35 74 35H79Q86 35 86 42V54Q86 61 79 61H74Q70 61 68 58H42Q40 61 36 61H31Q24 61 24 54Z"
            className="fill-marfim stroke-baquelite"
            strokeWidth={1.5}
          />
          <text x={meio} y={54} textAnchor="middle" className="rotulo fill-baquelite text-[16px]">
            {formatarResistencia(peca.resistencia)}
          </text>
          <NomesDasPernas a={a} b={b} />
        </>
      )
    }
    case 'jack':
      return (
        <>
          <Pinos m={m} />
          <rect x={8} y={84} width={94} height={24} rx={3} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          <NomesDosPinos m={m} escuro />
          <circle cx={meio} cy={54} r={32} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          <path d={sextavado(meio, 54, 24)} className="fill-chapa stroke-baquelite" strokeWidth={1.5} />
          <circle cx={meio} cy={54} r={15} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          <circle cx={meio} cy={54} r={9.5} className="fill-baquelite" />
        </>
      )
    case 'ponto': {
      if (peca.formato === 'ponte') return <PonteDasCordas m={m} />
      const l = m.lugares[0]!
      const largo = l.largura + 10
      return (
        <>
          <rect x={meio - largo / 2} y={50} width={largo} height={32} rx={5} className="fill-metal stroke-baquelite" strokeWidth={1.2} />
          <rect x={meio - l.largura / 2 - 1} y={l.y - 4} width={l.largura + 2} height={8} rx={4} className="fill-baquelite" />
          {peca.aterramento ? (
            <>
              <rect x={4} y={23} width={m.w - 8} height={36} rx={5} className="fill-chapa stroke-baquelite" strokeWidth={1.5} />
              <Parafuso x={17} y={41} />
              <Parafuso x={m.w - 17} y={41} />
              <path
                d={`M${meio} 27V36M${meio - 14} 36H${meio + 14}M${meio - 9} 43H${meio + 9}M${meio - 4} 50H${meio + 4}`}
                className="stroke-baquelite"
                strokeWidth={2.5}
              />
            </>
          ) : (
            <>
              <ellipse cx={meio} cy={42} rx={26} ry={17} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
              <path
                d={`M${meio - 15} 38Q${meio - 8} 30 ${meio + 3} 31`}
                fill="none"
                className="stroke-camada"
                strokeWidth={3}
                strokeLinecap="round"
              />
            </>
          )}
        </>
      )
    }
  }
}

function NomesDasPernas({ a, b }: { a: Lugar; b: Lugar }) {
  return [a, b].map((l) => (
    <text
      key={l.rotulo}
      x={l.x === Math.min(a.x, b.x) ? l.x + 10 : l.x - 10}
      y={l.y - 6}
      textAnchor="middle"
      className="rotulo fill-baquelite text-[12px]"
    >
      {l.rotulo}
    </text>
  ))
}

/** Barra com seis selas e as cordas, que vêm de cima. O fio de terra sai de baixo. */
function PonteDasCordas({ m }: { m: Medidas }) {
  const l = m.lugares[0]!
  const x = (i: number) => m.w / 2 + (i - 2.5) * 24
  return (
    <>
      <rect x={l.x - l.largura / 2 - 5} y={54} width={l.largura + 10} height={28} rx={5} className="fill-metal stroke-baquelite" strokeWidth={1.2} />
      <rect x={l.x - l.largura / 2 - 1} y={l.y - 4} width={l.largura + 2} height={8} rx={4} className="fill-baquelite" />
      <rect x={4} y={30} width={m.w - 8} height={32} rx={5} className="fill-chapa stroke-baquelite" strokeWidth={1.5} />
      {Array.from({ length: 6 }, (_, i) => (
        <g key={i}>
          <rect x={x(i) - 8} y={35} width={16} height={21} rx={2.5} className="fill-metal stroke-baquelite" strokeWidth={1.2} />
          <path d={`M${x(i)} 21V45`} className="stroke-baquelite" strokeWidth={2.6 - i * 0.3} />
          <circle cx={x(i)} cy={48} r={2.8} className="fill-baquelite" />
        </g>
      ))}
    </>
  )
}

function sextavado(x: number, y: number, r: number): string {
  const cantos = Array.from(
    { length: 6 },
    (_, i) => `${x + r * Math.cos((i * Math.PI) / 3)} ${y + r * Math.sin((i * Math.PI) / 3)}`,
  )
  return `M${cantos.join('L')}Z`
}

function Parafuso({ x, y }: { x: number; y: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={7} className="fill-camada stroke-baquelite" strokeWidth={1.2} />
      <path d={`M${x - 4.5} ${y}H${x + 4.5}`} className="stroke-baquelite" strokeWidth={2} />
    </>
  )
}

/** Pinos de metal com furo. `cor` é a do fio que sai do captador. */
function Pinos({ m, cor }: { m: Medidas; cor?: (l: Lugar) => string | undefined }) {
  return m.lugares.map((l) => {
    const c = cor?.(l)
    return (
      <g key={l.terminal} transform={l.acima ? `translate(${l.x} ${l.y + FURO}) scale(1 -1)` : `translate(${l.x} ${m.base})`}>
        <path d={`M-6 -2H6V${PINO - 6}A6 6 0 0 1 -6 ${PINO - 6}Z`} className="fill-metal stroke-baquelite" strokeWidth={1.2} />
        {c && <rect x={-6} y={1} width={12} height={9} fill={c} className="stroke-baquelite" strokeWidth={1.2} />}
        <circle cy={FURO} r={3} className="fill-baquelite" />
      </g>
    )
  })
}

/** O nome fica no corpo, logo acima do pino: o fio sai por baixo e nunca o cobre. */
function NomesDosPinos({ m, escuro = false }: { m: Medidas; escuro?: boolean }) {
  return m.lugares.map((l) => (
    <text
      key={l.terminal}
      x={l.x}
      y={l.acima ? l.y + FURO + 15 : m.base - 7}
      textAnchor="middle"
      className={`rotulo text-[13px] ${escuro ? 'fill-baquelite' : 'fill-marfim'}`}
    >
      {l.rotulo}
    </text>
  ))
}

function CorpoCaptador({ peca, ativas, m }: { peca: Captador; ativas: Set<string>; m: Medidas }) {
  const duplo = peca.bobinas.length > 1
  const p90 = peca.formato === 'p90'
  const corDoPino = (l: Lugar): string | undefined => {
    const cor = peca.cores?.[l.terminal.slice(peca.id.length + 1)]
    return cor && cor in TINTA ? TINTA[cor as keyof typeof TINTA] : undefined
  }
  return (
    <>
      <Pinos m={m} cor={corDoPino} />
      {duplo ? (
        <>
          <rect x={2} y={46} width={206} height={34} rx={5} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          <circle cx={9} cy={63} r={3} className="fill-baquelite" />
          <circle cx={201} cy={63} r={3} className="fill-baquelite" />
          <rect x={16} y={24} width={178} height={96} rx={8} className="fill-chapa stroke-baquelite" strokeWidth={1.5} />
        </>
      ) : (
        <>
          <path d="M48 86H162V114Q162 120 156 120H54Q48 120 48 114Z" className="fill-fenolite stroke-baquelite" strokeWidth={1.5} />
          <rect
            x={6}
            y={p90 ? 26 : 30}
            width={198}
            height={p90 ? 74 : 66}
            rx={p90 ? 10 : 33}
            className="fill-marfim stroke-baquelite"
            strokeWidth={1.5}
          />
          {!p90 && (
            <>
              <circle cx={16} cy={63} r={3} className="fill-baquelite" />
              <circle cx={194} cy={63} r={3} className="fill-baquelite" />
            </>
          )}
        </>
      )}
      {peca.bobinas.map((b, i) => {
        const ativa = ativas.has(`${peca.id}.${b.id}`)
        const y = duplo ? 28 + i * 37 : p90 ? 36 : 46
        const h = p90 ? 54 : 34
        return (
          <g
            key={b.id}
            role="img"
            aria-label={`${peca.nome}, ${b.nome}: ${ativa ? 'ativa' : 'apagada'}`}
            data-ativa={ativa}
          >
            <rect
              x={24}
              y={y}
              width={162}
              height={h}
              rx={p90 ? 6 : 17}
              strokeWidth={ativa ? 2.5 : 1.5}
              className={`stroke-baquelite ${ativa ? 'fill-viva' : 'fill-bobina'}`}
            />
            {Array.from({ length: 6 }, (_, n) => (
              <circle key={n} cx={43 + n * 24.8} cy={y + h / 2} r={6} className="fill-metal stroke-baquelite" />
            ))}
            {/* O P90 soapbar é preso por dois parafusos entre os polos. */}
            {p90 &&
              [80.2, 129.8].map((x) => (
                <circle key={x} cx={x} cy={y + h / 2} r={3.5} className="fill-chapa stroke-baquelite" />
              ))}
          </g>
        )
      })}
      <NomesDosPinos m={m} escuro={duplo} />
    </>
  )
}

function CorpoChave({ peca, posicao, porTras, m }: { peca: Chave; posicao: number; porTras: boolean; m: Medidas }) {
  const formato = formatoDaChave(peca)
  const xs = m.lugares.map((l) => l.x)
  const esquerda = Math.min(...xs) - 16
  const direita = Math.max(...xs) + 16
  if (formato === 'super') {
    return (
      <>
        <Pinos m={m} />
        {[SUPER.topo, SUPER.base - SUPER.placa].map((y) => (
          <rect key={y} x={10} y={y} width={m.w - 20} height={SUPER.placa} rx={3} className="fill-fenolite stroke-baquelite" strokeWidth={1.5} />
        ))}
        <Contatos peca={peca} posicao={posicao} m={m} />
        <NomesDosPinos m={m} />
        <rect x={2} y={SUPER.metal} width={m.w - 4} height={72} rx={5} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
        <Parafuso x={24} y={110} />
        <Parafuso x={m.w - 24} y={110} />
        <Alavanca peca={peca} formato={formato} posicao={posicao} porTras={porTras} w={m.w} />
      </>
    )
  }
  return (
    <>
      <Pinos m={m} />
      <rect
        x={esquerda}
        y={60}
        width={direita - esquerda}
        height={64}
        rx={3}
        className="fill-fenolite stroke-baquelite"
        strokeWidth={1.5}
      />
      <Contatos peca={peca} posicao={posicao} m={m} />
      <NomesDosPinos m={m} />
      {formato === 'lamina' && (
        <>
          <rect x={2} y={24} width={m.w - 4} height={42} rx={5} className="fill-metal stroke-baquelite" strokeWidth={1.5} />
          <Parafuso x={20} y={45} />
          <Parafuso x={m.w - 20} y={45} />
        </>
      )}
      <Alavanca peca={peca} formato={formato} posicao={posicao} porTras={porTras} w={m.w} />
    </>
  )
}

/** Liga, sobre a placa, os pinos que a posição atual une. */
function Contatos({ peca, posicao, m }: { peca: Seletor; posicao: number; m: Medidas }): ReactNode {
  const lugar = new Map(m.lugares.map((l) => [l.rotulo, l]))
  const porComum = new Map<string, string[]>()
  for (const [a, b] of peca.posicoes[posicao - 1]?.contatos ?? []) {
    const [c, via] = comum(a) ? [a, b] : [b, a]
    porComum.set(c, [...(porComum.get(c) ?? []), via])
  }
  return [...porComum].map(([c, vias]) => {
    const pontos = [c, ...vias].map((t) => lugar.get(t)!.x)
    const { acima, y: furo } = lugar.get(c)!
    // Na fila de cima, o desenho espelha: a barra fica do lado de dentro.
    const y = acima ? furo + FURO + 38 : m.base - 40
    const ate = acima ? y - 16 : y + 18
    const d = `M${Math.min(...pontos)} ${y}H${Math.max(...pontos)}${pontos.map((p) => `M${p} ${y}V${ate}`).join('')}`
    return (
      <g key={c}>
        <path d={d} fill="none" className="stroke-marfim" strokeWidth={3} strokeLinecap="round" />
        {pontos.map((p) => (
          <circle key={p} cx={p} cy={ate} r={3} className="fill-marfim" />
        ))}
      </g>
    )
  })
}
