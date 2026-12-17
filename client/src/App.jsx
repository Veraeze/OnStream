import { useState } from 'react'
import { ApiError, runAnalysis } from './api/onStreamApi.js'
import TrendCharts from './charts/TrendCharts.jsx'
import AppHeader from './components/AppHeader.jsx'
import EmptyState from './components/EmptyState.jsx'
import ErrorMessage from './components/ErrorMessage.jsx'
import MeasurementsTable from './components/MeasurementsTable.jsx'
import RecoverySummary from './components/RecoverySummary.jsx'
import RestartEventForm from './components/RestartEventForm.jsx'
import StabilityPanel from './components/StabilityPanel.jsx'
import { buildEventFields, checkEventForm, EMPTY_EVENT_FORM } from './eventForm.js'

export default function App() {
  const [form, setForm] = useState(EMPTY_EVENT_FORM)
  const [file, setFile] = useState(null)
  const [fieldErrors, setFieldErrors] = useState({})
  const [requestError, setRequestError] = useState(null)
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event) {
    event.preventDefault()
    setRequestError(null)

    const errors = checkEventForm(form, file)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    setBusy(true)
    try {
      setResult(await runAnalysis(buildEventFields(form), file))
    } catch (error) {
      setResult(null)
      if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        setFieldErrors(error.fields)
      } else {
        setRequestError(error)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <AppHeader />
      <main className="sheet">
        <RestartEventForm
          form={form}
          file={file}
          errors={fieldErrors}
          busy={busy}
          onChange={setForm}
          onFileChange={setFile}
          onSubmit={handleSubmit}
        />
        {requestError && <ErrorMessage error={requestError} />}
        {!result && !requestError && <EmptyState />}
        {result && (
          <>
            <RecoverySummary result={result} />
            <StabilityPanel stability={result.stability} offsetMinutes={result.event.restartOffsetMinutes} />
            <TrendCharts result={result} />
            <MeasurementsTable result={result} />
          </>
        )}
      </main>
    </>
  )
}
