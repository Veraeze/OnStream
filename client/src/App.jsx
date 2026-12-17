import { useEffect, useState } from 'react'

// Milestone 1 placeholder: proves the client runs and can reach the API
// through the Vite proxy. Replaced by the analysis interface in Milestone 6.
export default function App() {
  const [apiStatus, setApiStatus] = useState('checking')

  useEffect(() => {
    fetch('/api/health')
      .then((response) => (response.ok ? response.json() : Promise.reject(response)))
      .then((body) => setApiStatus(body.status === 'ok' ? 'connected' : 'unavailable'))
      .catch(() => setApiStatus('unavailable'))
  }, [])

  return (
    <main className="setup">
      <h1>OnStream</h1>
      <p>Well restart and production recovery analysis. Project setup complete.</p>
      <p className="api-status">API: {apiStatus}</p>
    </main>
  )
}
