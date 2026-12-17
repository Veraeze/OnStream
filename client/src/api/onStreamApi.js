// All communication with the OnStream API. Components call these functions
// and never build requests themselves.

export class ApiError extends Error {
  constructor(code, message, fields, details) {
    super(message)
    this.code = code
    this.fields = fields ?? {}
    this.details = details ?? null
  }
}

function buildForm(fields, file) {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  body.append('file', file)
  return body
}

async function readError(response) {
  try {
    const body = await response.json()
    return new ApiError(body.error.code, body.error.message, body.error.fields, body.error.details)
  } catch {
    return new ApiError('NETWORK_ERROR', `The server responded with status ${response.status}.`)
  }
}

// POST /api/analyses. Resolves with the analysis result.
export async function runAnalysis(fields, file) {
  let response
  try {
    response = await fetch('/api/analyses', { method: 'POST', body: buildForm(fields, file) })
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Cannot reach the OnStream API. Is the server running?')
  }
  if (!response.ok) throw await readError(response)
  return response.json()
}

// POST /api/reports. The server re-runs the analysis from the same inputs
// and returns a CSV file, which is handed to the browser as a download.
export async function downloadReport(fields, file) {
  let response
  try {
    response = await fetch('/api/reports', { method: 'POST', body: buildForm(fields, file) })
  } catch {
    throw new ApiError('NETWORK_ERROR', 'Cannot reach the OnStream API. Is the server running?')
  }
  if (!response.ok) throw await readError(response)

  const disposition = response.headers.get('content-disposition') ?? ''
  const fileName = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? 'onstream_report.csv'
  const url = URL.createObjectURL(await response.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  URL.revokeObjectURL(url)
}

export async function checkApiHealth() {
  try {
    const response = await fetch('/api/health')
    return response.ok
  } catch {
    return false
  }
}
