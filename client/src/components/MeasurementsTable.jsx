import { formatHours, formatPercent, formatPressure, formatRate, formatTimestamp, NOT_AVAILABLE } from '../format.js'
import { isIdentityMapping, REQUIRED_FIELDS } from '../columnMapping.js'
import SectionHeading from './SectionHeading.jsx'
import './MeasurementsTable.css'

const STATUS_LABEL = { VALID: 'Valid', WARNING: 'Warning', INVALID: 'Invalid' }

// Every row of the uploaded file, in time order. Invalid rows are shown with
// their reasons and no calculated values.
export default function MeasurementsTable({ result }) {
  const offset = result.event.restartOffsetMinutes
  const windowRows = new Set(result.stability.window?.rowNumbers ?? [])
  const mapping = result.columnMapping

  return (
    <section className="section" aria-labelledby="measurements-title">
      <SectionHeading
        id="measurements-title"
        title="Measurements"
        note={`Times shown in the restart event's offset. ${NOT_AVAILABLE} = not available.`}
      />
      {!isIdentityMapping(mapping) && (
        <p className="measurements__mapping">
          <span className="label">Columns used</span>{' '}
          {REQUIRED_FIELDS.map(({ field }) => (
            <span key={field} className="measurements__pair">
              <span className="num">{mapping[field]}</span> → <span className="num">{field}</span>
            </span>
          ))}
        </p>
      )}
      <div className="measurements">
        <table>
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Status</th>
              <th scope="col">Timestamp</th>
              <th scope="col" className="r">Elapsed<span>h</span></th>
              <th scope="col" className="r th--oil">Oil rate<span>STB/d</span></th>
              <th scope="col" className="r th--oil">Oil<span>% base</span></th>
              <th scope="col" className="r th--water">Water rate<span>STB/d</span></th>
              <th scope="col" className="r th--water">Water<span>% base</span></th>
              <th scope="col" className="r th--gas">Gas rate<span>scf/d</span></th>
              <th scope="col" className="r th--gas">Gas<span>% base</span></th>
              <th scope="col" className="r">Flowing pressure<span>psig</span></th>
            </tr>
          </thead>
          <tbody>
            {result.measurements.map((m) => (
              <Row key={m.rowNumber} measurement={m} mapping={mapping} offset={offset} inWindow={windowRows.has(m.rowNumber)} />
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function Row({ measurement: m, mapping, offset, inWindow }) {
  const invalid = m.status === 'INVALID'
  const classes = [`row--${m.status.toLowerCase()}`, inWindow && 'row--window'].filter(Boolean).join(' ')
  // Invalid rows show the original text so the user can see what was wrong.
  // Original cells are read through the column mapping (file headers may differ).
  const cell = (field) => m.original[mapping[field]] ?? ''
  const raw = (field) => (cell(field).trim() === '' ? '(blank)' : cell(field))

  return (
    <>
      <tr className={classes}>
        <td className="num" data-label="Row">{m.rowNumber}</td>
        <td data-label="Status">
          <span className={`status status--${m.status.toLowerCase()}`}>{STATUS_LABEL[m.status]}</span>
          {inWindow && <span className="window-tag" title="Part of the stability window">S</span>}
        </td>
        <td className="num" data-label="Timestamp">{m.timestamp ? formatTimestamp(m.timestamp, offset) : raw('timestamp')}</td>
        <td className="num r" data-label="Elapsed (h)">{formatHours(m.elapsedHours)}</td>
        <td className="num r" data-label="Oil rate (STB/d)">{invalid ? raw('oil_rate') : formatRate(m.oil.rate)}</td>
        <td className="num r" data-label="Oil (% baseline)">{invalid ? NOT_AVAILABLE : formatPercent(m.oil.recoveryPercent)}</td>
        <td className="num r" data-label="Water rate (STB/d)">{invalid ? raw('water_rate') : formatRate(m.water.rate)}</td>
        <td className="num r" data-label="Water (% baseline)">{invalid ? NOT_AVAILABLE : formatPercent(m.water.recoveryPercent)}</td>
        <td className="num r" data-label="Gas rate (scf/d)">{invalid ? raw('gas_rate') : formatRate(m.gas.rate)}</td>
        <td className="num r" data-label="Gas (% baseline)">{invalid ? NOT_AVAILABLE : formatPercent(m.gas.recoveryPercent)}</td>
        <td className="num r" data-label="Flowing pressure (psig)">
          {cell('flowing_pressure').trim() === ''
            ? 'not read'
            : invalid || m.flowingPressure === null
              ? raw('flowing_pressure')
              : formatPressure(m.flowingPressure)}
        </td>
      </tr>
      {m.issues.length > 0 && (
        <tr className={`issues issues--${m.status.toLowerCase()}`}>
          <td colSpan={11}>
            <ul>
              {m.issues.map((issue) => (
                <li key={`${issue.field}-${issue.code}`}>
                  <span className="issues__field num">{issue.field}</span> {issue.message}
                </li>
              ))}
            </ul>
          </td>
        </tr>
      )}
    </>
  )
}
