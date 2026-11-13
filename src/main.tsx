import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/press-start-2p/400.css'
import '@fontsource/atkinson-hyperlegible-next/400.css'
import '@fontsource/atkinson-hyperlegible-next/600.css'
import '@fontsource/atkinson-hyperlegible-next/700.css'
import './ui/tema/tokens.css'
import './ui/tema/global.css'
import App from './App.tsx'
import { aplicarTema, temaInicial } from './ui/tema/tema'

// Antes de desenhar a primeira tela, para não piscar branco no tema escuro.
aplicarTema(temaInicial())

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
