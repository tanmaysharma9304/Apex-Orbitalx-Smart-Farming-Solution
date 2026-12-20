import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Original Apex OrbitalX design (verbatim), then React-only additions.
// The Vite template's index.css is no longer imported: its global rules
// (#root width 1126px, colour variables) clash with the dashboard design.
import './styles/dashboard.css'
import './styles/dashboard-react.css'
import App from './App.jsx'
// The farmer-first look: green and white. Last, so that it can restyle the rest.
import './styles/farmer.css'
import { LanguageProvider } from './i18n/LanguageContext.jsx'
import { PreferencesProvider } from './context/PreferencesContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <PreferencesProvider>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </PreferencesProvider>
  </StrictMode>,
)
