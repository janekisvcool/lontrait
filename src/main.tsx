import { createRoot } from 'react-dom/client'
import { App } from './App'
import './index.css'
import { init } from './lib/store'

if (import.meta.env.PROD && import.meta.env.MODE !== 'podglad') void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))
void init()
createRoot(document.getElementById('root')!).render(<App />)
