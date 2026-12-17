import { UTC_OFFSETS } from '../eventForm.js'
import './RestartEventForm.css'

// The restart "ticket": event details, pre-shut-in baseline, stability
// settings and the measurements file, laid out as ruled boxes.
export default function RestartEventForm({ form, file, errors, busy, onChange, onFileChange, onSubmit }) {
  const update = (key) => (event) => onChange({ ...form, [key]: event.target.value })

  return (
    <form className="ticket" onSubmit={onSubmit} noValidate aria-labelledby="ticket-title">
      <div className="ticket__head">
        <h1 id="ticket-title">Restart event</h1>
        <p>All times are entered in one UTC offset. Units are fixed as shown.</p>
      </div>

      <fieldset className="ticket__row ticket__row--event">
        <legend className="visually-hidden">Well and restart times</legend>
        <Box label="Well ID" htmlFor="well_id" error={errors.well_id}>
          <input id="well_id" value={form.wellId} onChange={update('wellId')} autoComplete="off" placeholder="e.g. OKN-07" />
        </Box>
        <Box label="Shut-in" htmlFor="shut_in_at" error={errors.shut_in_at}>
          <input id="shut_in_at" type="datetime-local" value={form.shutInLocal} onChange={update('shutInLocal')} />
        </Box>
        <Box label="Restart" htmlFor="restart_at" error={errors.restart_at}>
          <input id="restart_at" type="datetime-local" value={form.restartLocal} onChange={update('restartLocal')} />
        </Box>
        <Box label="UTC offset" htmlFor="utc_offset" error={errors.utc_offset}>
          <select id="utc_offset" value={form.utcOffset} onChange={update('utcOffset')}>
            <option value="">Select…</option>
            {UTC_OFFSETS.map((offset) => (
              <option key={offset} value={offset}>
                UTC{offset.replace('-', '−')}
              </option>
            ))}
          </select>
        </Box>
      </fieldset>

      <fieldset className="ticket__row">
        <legend className="ticket__legend label">Pre-shut-in baseline</legend>
        <Box label="Oil rate" unit="STB/d" htmlFor="baseline_oil_rate" error={errors.baseline_oil_rate} accent="oil">
          <NumberInput id="baseline_oil_rate" value={form.baselineOilRate} onChange={update('baselineOilRate')} />
        </Box>
        <Box label="Water rate" unit="STB/d" htmlFor="baseline_water_rate" error={errors.baseline_water_rate} accent="water">
          <NumberInput id="baseline_water_rate" value={form.baselineWaterRate} onChange={update('baselineWaterRate')} />
        </Box>
        <Box label="Gas rate" unit="scf/d" htmlFor="baseline_gas_rate" error={errors.baseline_gas_rate} accent="gas">
          <NumberInput id="baseline_gas_rate" value={form.baselineGasRate} onChange={update('baselineGasRate')} />
        </Box>
        <Box
          label="Flowing pressure"
          unit="psig"
          optional
          htmlFor="baseline_flowing_pressure"
          error={errors.baseline_flowing_pressure}
        >
          <NumberInput
            id="baseline_flowing_pressure"
            value={form.baselineFlowingPressure}
            onChange={update('baselineFlowingPressure')}
          />
        </Box>
      </fieldset>

      <fieldset className="ticket__row ticket__row--run">
        <legend className="ticket__legend label">Stability criterion and data</legend>
        <Box label="Tolerance" unit="± %" htmlFor="tolerance_percent" error={errors.tolerance_percent}>
          <NumberInput id="tolerance_percent" value={form.tolerancePercent} onChange={update('tolerancePercent')} />
        </Box>
        <Box label="Consecutive readings" htmlFor="consecutive_observations" error={errors.consecutive_observations}>
          <NumberInput
            id="consecutive_observations"
            value={form.consecutiveObservations}
            onChange={update('consecutiveObservations')}
            step="1"
          />
        </Box>
        <Box label="Post-restart measurements" unit=".csv" htmlFor="file" error={errors.file} wide>
          <input
            id="file"
            className="ticket__file-input"
            type="file"
            accept=".csv,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel"
            onChange={(event) => onFileChange(event.target.files[0] ?? null)}
          />
          <label htmlFor="file" className="ticket__file-button">
            Choose CSV
          </label>
          <span className="ticket__file-name num">{file ? file.name : 'No file chosen'}</span>
        </Box>
        <div className="ticket__action">
          <button type="submit" disabled={busy}>
            {busy ? 'Analysing…' : 'Analyse restart'}
          </button>
        </div>
      </fieldset>
      <p className="ticket__note">
        Stability settings are analytical choices (defaults ±5%, 4 readings), not industry standards.
      </p>
    </form>
  )
}

function Box({ label, unit, optional, htmlFor, error, accent, wide, children }) {
  const classes = ['box', accent && `box--${accent}`, wide && 'box--wide', error && 'box--error']
  return (
    <div className={classes.filter(Boolean).join(' ')}>
      <label className="label box__label" htmlFor={htmlFor}>
        {label}
        {unit && <span className="box__unit">{unit}</span>}
        {optional && <span className="box__optional">optional</span>}
      </label>
      <div className="box__control">{children}</div>
      {error && (
        <p className="box__error" id={`${htmlFor}-error`}>
          {error}
        </p>
      )}
    </div>
  )
}

function NumberInput({ id, value, onChange, step = 'any' }) {
  return <input id={id} className="num" type="number" inputMode="decimal" min="0" step={step} value={value} onChange={onChange} />
}
