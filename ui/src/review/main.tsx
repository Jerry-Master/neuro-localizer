import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewApp } from './ReviewApp'
import '../styles/tokens.css'
import '../styles/app.css'
import '@fontsource/barlow-semi-condensed/400.css'
import '@fontsource/barlow-semi-condensed/600.css'
import '@fontsource/barlow-condensed/700.css'
import '../styles/ux.css'
import '../styles/cota.css'
import './review.css'

createRoot(document.getElementById('root')!).render(<StrictMode><ReviewApp /></StrictMode>)
