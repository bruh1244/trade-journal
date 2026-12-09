import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

// Scale the whole interface with the screen: a 1440px-wide laptop is the reference size,
// so a big monitor shows the same layout, just larger (up to 3x).
function applyScale() {
  const scale = Math.min(3, Math.max(1, window.innerWidth / 1440))
  document.documentElement.style.fontSize = `${16 * scale}px`
  document.documentElement.style.setProperty('--ui-scale', String(scale))
}
applyScale()
window.addEventListener('resize', applyScale)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
