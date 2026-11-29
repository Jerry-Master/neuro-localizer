import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewApp } from './ReviewApp'
import '../styles/tokens.css'
import '../styles/app.css'
import '@fontsource/barlow-semi-condensed/400.css'
import '@fontsource/barlow-semi-condensed/500.css'
import '@fontsource/barlow-semi-condensed/600.css'
import '@fontsource/barlow-semi-condensed/700.css'
import '@fontsource/barlow-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '../styles/ux.css'
import '../styles/cota.css'
import './review.css'

try { const th = localStorage.getItem('nl-theme'); if (th === 'dark' || th === 'light') document.documentElement.dataset.theme = th } catch { /* private mode */ }
createRoot(document.getElementById('root')!).render(<StrictMode><ReviewApp /></StrictMode>)
