import type { ResultadoTeste } from '../motor/tipos.ts'

export function veredito(r: ResultadoTeste): { texto: string; problema: boolean } {
  const tem = (g: string) => r.diagnosticos.some((d) => d.gravidade === g)
  if (tem('erro')) return { texto: 'Tem erro na ligação', problema: true }
  if (tem('aviso')) return { texto: 'Confira a ligação', problema: true }
  if (r.diagnosticos.some((d) => d.codigo === 'volume-fechado')) return { texto: 'Sem som agora', problema: false }
  return { texto: 'Funciona', problema: false }
}
