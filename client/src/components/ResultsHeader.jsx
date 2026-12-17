import { useState } from 'react'
import { formatHours, formatOffset, formatTimestamp } from '../format.js'
import './ResultsHeader.css'

// Identifies the well and restart event the results belong to, with the
// report download.
export default function ResultsHeader({ result, onDownload }) {
  const [state, setState] = useState({ busy: false, error: null })
  const { event } = result

  async function handleDownload() {
    setState({ busy: true, error: null })
    try {
      await onDownload()
      setState({ busy: false, error: null })
    } catch (error) {
      setState({ busy: false, error: error.message })
    }
  }

  return (
    <section className="results-header" aria-label="Analysis identification">
      <dl>
        <div>
          <dt className="label">Well</dt>
          <dd className="num">{event.wellId}</dd>
        </div>
        <div>
          <dt className="label">Restart</dt>
          <dd className="num">
            {formatTimestamp(event.restartAt, event.restartOffsetMinutes)}{' '}
            <span className="unit">{formatOffset(event.restartOffsetMinutes)}</span>
          </dd>
        </div>
        <div>
          <dt className="label">Shut-in duration</dt>
          <dd className="num">
            {formatHours(event.shutInDurationHours)} <span className="unit">h</span>
          </dd>
        </div>
      </dl>
      <div className="results-header__action">
        <button type="button" onClick={handleDownload} disabled={state.busy}>
          {state.busy ? 'Preparing…' : 'Download report (CSV)'}
        </button>
        {state.error && <p className="results-header__error">{state.error}</p>}
      </div>
    </section>
  )
}
