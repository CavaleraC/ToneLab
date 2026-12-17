import type { Lugar } from './medidas.ts'
import { ehBarra, passoDosFios } from './rotas.ts'

/** Gota de solda onde os fios chegam. Pino sem gota está livre. */
export function Solda({ lugar: l, fios }: { lugar: Lugar; fios: number }) {
  if (fios === 0) return null
  const passo = passoDosFios(l.largura, fios)
  if (ehBarra(l.largura)) {
    // Com muitos fios a gota encolhe, para não cobrir a vizinha.
    const r = fios > 1 ? Math.min(5, Math.max(1.5, passo / 2 - 1)) : 5
    return Array.from({ length: fios }, (_, i) => (
      <Gota key={i} x={l.x + (i - (fios - 1) / 2) * passo} y={l.y} rx={r} ry={5.5} />
    ))
  }
  const r = Math.min(8.5, 4.7 + fios * 0.9)
  return <Gota x={l.x} y={l.y + (l.acima ? -1 : 1)} rx={r} ry={r + 1} />
}

function Gota({ x, y, rx, ry }: { x: number; y: number; rx: number; ry: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx={rx} ry={ry} className="fill-metal stroke-baquelite" strokeWidth={1.4} />
      <ellipse cx={x - rx * 0.3} cy={y - ry * 0.35} rx={rx * 0.32} ry={ry * 0.25} className="fill-camada" />
    </>
  )
}
