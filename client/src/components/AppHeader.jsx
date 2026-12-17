import { useEffect, useState } from 'react'
import { checkApiHealth } from '../api/onStreamApi.js'
import './AppHeader.css'

const HEALTH_POLL_MS = 15_000

export default function AppHeader() {
  const [apiOnline, setApiOnline] = useState(null)

  useEffect(() => {
    let active = true
    const check = () => checkApiHealth().then((ok) => active && setApiOnline(ok))
    check()
    const timer = setInterval(check, HEALTH_POLL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [])

  const apiLabel = apiOnline === null ? 'checking' : apiOnline ? 'online' : 'offline'

  return (
    <header className="masthead">
      <div className="masthead__brand">
        <svg className="masthead__mark" viewBox="0 0 32 32" aria-hidden="true">
          <path d="M3 26 H9 V24 C13 12 16 9 29 9" />
          <path className="masthead__baseline" d="M3 9 H29" />
        </svg>
        <div>
          <p className="masthead__name">OnStream</p>
          <p className="masthead__tagline">Well restart and production recovery analysis</p>
        </div>
      </div>
      <p className={`masthead__api masthead__api--${apiLabel}`} role="status">
        <span className="masthead__lamp" aria-hidden="true" />
        API {apiLabel}
      </p>
    </header>
  )
}
