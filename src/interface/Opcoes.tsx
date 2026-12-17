import { useId } from 'react'

interface Props<T extends string | number> {
  titulo: string
  opcoes: [T, string][]
  valor: T
  aoMudar: (v: T) => void
}

/** Uma escolha entre poucas, lado a lado. */
export function Opcoes<T extends string | number>({ titulo, opcoes, valor, aoMudar }: Props<T>) {
  // Os dois menus podem mostrar a mesma escolha: cada grupo precisa do próprio nome.
  const grupo = useId()
  return (
    <fieldset>
      <legend className="pb-1 font-semibold">{titulo}</legend>
      <div className="flex overflow-hidden rounded-md border border-baquelite/40">
        {opcoes.map(([v, rotulo]) => (
          <label
            key={v}
            className="relative flex-1 cursor-pointer px-1 py-1 text-center hover:bg-escudo has-checked:bg-baquelite has-checked:text-camada has-focus-visible:outline-2 has-focus-visible:-outline-offset-2"
          >
            <input type="radio" name={grupo} className="sr-only" checked={v === valor} onChange={() => aoMudar(v)} />
            {rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
