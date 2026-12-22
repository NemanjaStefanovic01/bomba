import '@fontsource-variable/rubik'
import '@fontsource/rubik-mono-one'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App.tsx'
import './ui/stil.css'

createRoot(document.getElementById('root')!).render(<App />)
