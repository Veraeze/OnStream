import { useState } from 'react'
import { ApiError, downloadReport, runAnalysis } from './api/onStreamApi.js'
import TrendCharts from './charts/TrendCharts.jsx'
import AppHeader from './components/AppHeader.jsx'
import ColumnMappingPanel from './components/ColumnMappingPanel.jsx'
import EmptyState from './components/EmptyState.jsx'
import ErrorMessage from './components/ErrorMessage.jsx'
import MeasurementsTable from './components/MeasurementsTable.jsx'
import RecoverySummary from './components/RecoverySummary.jsx'
import ResultsHeader from './components/ResultsHeader.jsx'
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
  // Column mapping confirmed by the user for the current file, and the
  // server's request for one when the file's headers don't match.
  const [columnMapping, setColumnMapping] = useState(null)
  const [mappingRequest, setMappingRequest] = useState(null)
  // The exact inputs behind the result on screen. The report is built from
  // these, so later edits to the form cannot make it disagree with the screen.
  const [analysedInput, setAnalysedInput] = useState(null)

  function handleFileChange(nextFile) {
    setFile(nextFile)
    setColumnMapping(null)
    setMappingRequest(null)
  }

  async function analyse(mapping) {
    setRequestError(null)
    const errors = checkEventForm(form, file)
    setFieldErrors(errors)
    if (Object.keys(errors).length > 0) return

    const fields = buildEventFields(form)
    if (mapping) fields.column_mapping = JSON.stringify(mapping)

    setBusy(true)
    try {
      setResult(await runAnalysis(fields, file))
      setAnalysedInput({ fields, file })
      setColumnMapping(mapping)
      setMappingRequest(null)
    } catch (error) {
      setResult(null)
      if (error instanceof ApiError && error.code === 'MISSING_COLUMNS' && error.details) {
        setMappingRequest(error.details)
      } else if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        setFieldErrors(error.fields)
      } else {
        setRequestError(error)
      }
    } finally {
      setBusy(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    analyse(columnMapping)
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
          onFileChange={handleFileChange}
          onSubmit={handleSubmit}
        />
        {requestError && <ErrorMessage error={requestError} />}
        {mappingRequest && (
          <ColumnMappingPanel
            key={file?.name}
            request={mappingRequest}
            fileName={file?.name}
            busy={busy}
            onConfirm={analyse}
            onCancel={() => setMappingRequest(null)}
          />
        )}
        {!result && !requestError && !mappingRequest && <EmptyState />}
        {result && (
          <>
            <ResultsHeader
              result={result}
              onDownload={() => downloadReport(analysedInput.fields, analysedInput.file)}
            />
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
