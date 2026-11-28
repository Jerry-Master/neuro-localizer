import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ReviewApp } from './ReviewApp'
import '../styles/tokens.css'
import '../styles/app.css'
import '../styles/ux.css'
import './review.css'

createRoot(document.getElementById('root')!).render(<StrictMode><ReviewApp /></StrictMode>)
