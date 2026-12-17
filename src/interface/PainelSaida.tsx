import type { ResultadoTeste } from '../motor/tipos.ts'
import { useLoja } from '../projeto/loja.ts'
import { descreverAtivas, formatarOhms } from '../projeto/textos.ts'
import type { Selecao } from './Bancada.tsx'
import { useOhmimetro } from './ohmimetro.ts'
import { PainelOhmimetro } from './PainelOhmimetro.tsx'
import { Propriedades } from './Propriedades.tsx'
import { useTeste } from './teste.tsx'

function veredito(r: ResultadoTeste): { texto: string; problema: boolean } {
  const tem = (g: string) => r.diagnosticos.some((d) => d.gravidade === g)
  if (tem('erro')) return { texto: 'Tem erro na ligação', problema: true }
  if (tem('aviso')) return { texto: 'Confira a ligação', problema: true }
  if (tem('info')) return { texto: 'Sem som agora', problema: false }
  return { texto: 'Funciona', problema: false }
}

interface Props {
  selecao: Selecao
  aoMostrar: (alvos: string[]) => void
}

export function PainelSaida({ selecao, aoMostrar }: Props) {
  const { resultado } = useTeste()
  const pecas = useLoja((s) => s.projeto.pecas)
  const medindo = useOhmimetro((s) => s.ligado)
  const v = resultado && veredito(resultado)

  return (
    <aside className="overflow-y-auto border-l border-baquelite/20 bg-camada">
      {medindo && <PainelOhmimetro />}
      <section aria-label="Saída" className="px-4 py-4">
        <h2 className="text-sm font-semibold">Leitura no jack</h2>
        {resultado && v ? (
          <>
            <output className="block text-[40px] leading-tight font-semibold whitespace-nowrap">
              {formatarOhms(resultado.leitura)}
            </output>
            <p className="text-base">{descreverAtivas(pecas, resultado.bobinas, resultado.unioes)}</p>
            <p
              className={`mt-3 border-l-4 pl-2.5 text-lg font-semibold ${v.problema ? 'border-orange-drop' : 'border-baquelite'}`}
            >
              {v.texto}
            </p>
            <ul className="mt-1 space-y-1">
              {resultado.diagnosticos.map((d) => (
                <li key={d.codigo}>
                  <button
                    type="button"
                    onClick={() => aoMostrar(d.alvos)}
                    title="Mostrar na bancada"
                    className="w-full rounded-md px-3.5 py-1.5 text-left text-sm hover:bg-escudo"
                  >
                    {d.mensagem}
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="pt-1 text-sm">
            {pecas.some((p) => p.tipo === 'jack')
              ? 'Ligue os fios para testar.'
              : 'Coloque um jack na bancada para testar a ligação.'}
          </p>
        )}
      </section>
      <Propriedades selecao={selecao} />
    </aside>
  )
}
