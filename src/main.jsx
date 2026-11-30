import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { BRAND } from './brand.js'

// Title and tab icon follow the brand (index.html already set them before
// render from the domain; this also covers a build forced with VITE_BRAND).
document.title = BRAND.name
const icon = document.getElementById('brand-icon')
if (icon) icon.href = BRAND.key === '2tume' ? '/2tume-icon.svg' : '/parrotlogo.svg'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
