import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/zcool-kuaile/chinese-simplified-400.css'
import '@fontsource/zcool-kuaile/latin-400.css'
import './index.css'
import './grug.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
