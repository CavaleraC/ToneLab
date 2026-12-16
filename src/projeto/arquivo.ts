import { gravarProjeto, lerProjeto, type Projeto } from './esquema.ts'

/** Parte da File System Access API que usamos. Existe no Chrome e no Edge. */
interface Alca {
  name: string
  getFile: () => Promise<File>
  createWritable: () => Promise<{ write: (t: string) => Promise<void>; close: () => Promise<void> }>
}
interface ComSeletor {
  showSaveFilePicker?: (o: object) => Promise<Alca>
  showOpenFilePicker?: (o: object) => Promise<Alca[]>
}
const types = [{ description: 'Projeto do Tone Lab', accept: { 'application/json': ['.tonelab'] } }]

/** Arquivo de cada documento aberto. Salvar de novo grava nele, sem perguntar. */
const alcas = new Map<number, Alca>()

const cancelou = (e: unknown) => e instanceof DOMException && e.name === 'AbortError'
const nomeDeArquivo = (nome: string) => `${nome.replace(/[<>:"/\\|?*]/g, ' ').trim() || 'projeto'}.tonelab`

/** Devolve o nome do arquivo, ou `null` se a pessoa cancelou. */
export async function salvarArquivo(p: Projeto, documento: number): Promise<string | null> {
  const janela = window as unknown as ComSeletor
  const texto = gravarProjeto(p)
  if (janela.showSaveFilePicker) {
    try {
      const destino = alcas.get(documento) ?? (await janela.showSaveFilePicker({ suggestedName: nomeDeArquivo(p.nome), types }))
      const saida = await destino.createWritable()
      await saida.write(texto)
      await saida.close()
      alcas.set(documento, destino)
      return destino.name
    } catch (e) {
      if (cancelou(e)) return null
      // O arquivo pode ter sido movido ou apagado: a próxima tentativa pergunta de novo.
      alcas.delete(documento)
      throw e
    }
  }
  const nome = nomeDeArquivo(p.nome)
  baixar(texto, nome)
  return nome
}

export function baixar(texto: string, nome: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** Conteúdo do arquivo escolhido, ou `null` se a pessoa cancelou. */
export async function escolherTexto(extensao: string): Promise<string | null> {
  const arquivo = await new Promise<File | null>((resolver) => {
    const entrada = document.createElement('input')
    entrada.type = 'file'
    entrada.accept = extensao
    entrada.onchange = () => resolver(entrada.files?.[0] ?? null)
    entrada.oncancel = () => resolver(null)
    entrada.click()
  })
  return arquivo ? arquivo.text() : null
}

/**
 * Pergunta o arquivo e entrega o projeto a `carregar`, que devolve o número do
 * documento. Devolve `null` se a pessoa cancelou e lança ErroDeArquivo se o
 * conteúdo não servir.
 */
export async function abrirArquivo(carregar: (p: Projeto) => number): Promise<Projeto | null> {
  const janela = window as unknown as ComSeletor
  if (janela.showOpenFilePicker) {
    try {
      const [escolhido] = await janela.showOpenFilePicker({ types })
      if (!escolhido) return null
      const p = lerProjeto(await (await escolhido.getFile()).text())
      alcas.set(carregar(p), escolhido)
      return p
    } catch (e) {
      if (cancelou(e)) return null
      throw e
    }
  }
  const texto = await escolherTexto('.tonelab')
  if (texto === null) return null
  const p = lerProjeto(texto)
  carregar(p)
  return p
}
