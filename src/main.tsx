import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import { StoreProvider } from './lib/store'
import { requestPersistence } from './lib/persist'
import App from './App'

registerSW({ immediate: true })
void requestPersistence()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <App />
    </StoreProvider>
  </StrictMode>,
)
