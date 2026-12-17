import { useState } from 'react'
import { checkColumnMapping, initialMapping, REQUIRED_FIELDS } from '../columnMapping.js'
import './ColumnMappingPanel.css'

// Shown when the uploaded file's headers do not match the required names.
// The user confirms which column holds each field; nothing is guessed
// silently.
export default function ColumnMappingPanel({ request, fileName, busy, onConfirm, onCancel }) {
  const [mapping, setMapping] = useState(() => initialMapping(request.suggestedMapping))
  const [errors, setErrors] = useState({})
  const sample = request.sampleValues ?? {}

  function handleSubmit(event) {
    event.preventDefault()
    const found = checkColumnMapping(mapping)
    setErrors(found)
    if (Object.keys(found).length === 0) onConfirm(mapping)
  }

  return (
    <section className="section mapping" aria-labelledby="mapping-title">
      <form onSubmit={handleSubmit} noValidate>
        <div className="mapping__head">
          <h2 id="mapping-title">Match your columns</h2>
          <p>
            The headers in <span className="num">{fileName}</span> don't use the required names. Choose the column
            that holds each field. Suggestions are pre-filled from common names; check each one.
          </p>
        </div>
        <table className="mapping__table">
          <thead>
            <tr>
              <th scope="col">Required field</th>
              <th scope="col">Column in your file</th>
              <th scope="col">First value</th>
            </tr>
          </thead>
          <tbody>
            {REQUIRED_FIELDS.map(({ field, label, unit }) => (
              <tr key={field} className={errors[field] ? 'mapping__row--error' : undefined}>
                <th scope="row">
                  <label htmlFor={`map-${field}`}>
                    {label} <span className="unit">{unit}</span>
                  </label>
                  <span className="mapping__field num">{field}</span>
                </th>
                <td>
                  <select
                    id={`map-${field}`}
                    value={mapping[field]}
                    onChange={(event) => setMapping({ ...mapping, [field]: event.target.value })}
                  >
                    <option value="">Choose a column…</option>
                    {request.columns.filter(Boolean).map((column) => (
                      <option key={column} value={column}>
                        {column}
                      </option>
                    ))}
                  </select>
                  {errors[field] && <p className="mapping__error">{errors[field]}</p>}
                </td>
                <td className="num mapping__sample">{mapping[field] ? (sample[mapping[field]] ?? '') : ''}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="mapping__notes">
          <li>Mapping only tells OnStream where to read; it does not convert units. Values must already be in the units shown.</li>
          <li>Liquid rate (oil + water) cannot be used as oil rate.</li>
          <li>Your file is not changed. Extra columns are kept in the report.</li>
        </ul>
        <div className="mapping__actions">
          <button type="button" className="mapping__cancel" onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" disabled={busy}>
            {busy ? 'Analysing…' : 'Analyse with this mapping'}
          </button>
        </div>
      </form>
    </section>
  )
}
