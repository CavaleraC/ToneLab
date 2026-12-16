import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { toast } from 'sonner'
import { App } from './App.tsx'
import './estilo.css'
import { iniciarSalvamentoAutomatico } from './projeto/loja.ts'

const problema = iniciarSalvamentoAutomatico({
  aoFalhar: () => toast.error('O salvamento automático falhou. Use Salvar para guardar em um arquivo.'),
  aoPerderVez: (retomar) =>
    toast.warning('O Tone Lab está em uso em outra aba. Esta parou de salvar sozinha.', {
      id: 'outra-aba',
      duration: Infinity,
      action: { label: 'Usar esta aba', onClick: retomar },
    }),
})

createRoot(document.getElementById('raiz')!).render(
  <StrictMode>
    <App problema={problema} />
  </StrictMode>,
)
