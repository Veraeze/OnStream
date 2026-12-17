import { formatHours, formatPercent, formatPressure, formatRate, formatShortfall, formatTimestamp } from '../format.js'
import { PHASES } from '../phases.js'
import SectionHeading from './SectionHeading.jsx'
import './RecoverySummary.css'

const UNAVAILABLE_NOTE = {
  BASELINE_ZERO: 'Baseline was 0, so recovery % is not defined.',
}

// Latest recovery per phase plus the data-quality counts.
export default function RecoverySummary({ result }) {
  const { summary, event } = result
  const { latest } = summary

  return (
    <section className="section" aria-labelledby="recovery-title">
      <SectionHeading
        id="recovery-title"
        title="Recovery at latest reading"
        note={`${formatHours(latest.elapsedHours)} h after restart · ${formatTimestamp(latest.timestamp, event.restartOffsetMinutes)}`}
      />
      <div className="phases">
        {PHASES.map((phase) => (
          <PhaseCard
            key={phase.key}
            phase={phase}
            values={latest[phase.key]}
            baseline={event.baseline[`${phase.key}Rate`]}
          />
        ))}
        <div className="phase phase--pressure">
          <p className="label">Flowing pressure</p>
          <p className="phase__rate num">
            {formatPressure(latest.flowingPressure)}
            <span className="unit">psig</span>
          </p>
          <dl className="phase__facts">
            <div>
              <dt>Baseline</dt>
              <dd className="num">
                {event.baseline.flowingPressure === null ? 'not entered' : `${formatPressure(event.baseline.flowingPressure)} psig`}
              </dd>
            </div>
          </dl>
        </div>
      </div>
      <DataQuality summary={summary} />
    </section>
  )
}

function PhaseCard({ phase, values, baseline }) {
  const percent = values.recoveryPercent
  return (
    <div className={`phase phase--${phase.key}`}>
      <p className="label">{phase.label} recovery</p>
      <p className="phase__percent num">{formatPercent(percent)}</p>
      {percent === null && <p className="phase__note">{UNAVAILABLE_NOTE[values.recoveryUnavailable]}</p>}
      {percent !== null && <RecoveryScale percent={percent} />}
      <dl className="phase__facts">
        <div>
          <dt>Rate</dt>
          <dd className="num">
            {formatRate(values.rate)} <span className="unit">{phase.unit}</span>
          </dd>
        </div>
        <div>
          <dt>Baseline</dt>
          <dd className="num">
            {formatRate(baseline)} <span className="unit">{phase.unit}</span>
          </dd>
        </div>
        <div>
          <dt title="Baseline minus measured rate. Negative means above baseline.">Rate shortfall</dt>
          <dd className="num">
            {formatShortfall(values.shortfall)} <span className="unit">{phase.unit}</span>
          </dd>
        </div>
      </dl>
    </div>
  )
}

// A 0-125% scale with a tick at 100% (baseline).
function RecoveryScale({ percent }) {
  const position = Math.min(Math.max(percent, 0), 125) / 125
  return (
    <div className="scale" aria-hidden="true">
      <div className="scale__fill" style={{ width: `${position * 100}%` }} />
      <div className="scale__baseline" style={{ left: `${(100 / 125) * 100}%` }} />
    </div>
  )
}

function DataQuality({ summary }) {
  return (
    <p className="quality">
      <span className="label">Readings</span>
      <span className="num">{summary.totalRows}</span> in file ·{' '}
      <span className="num">{summary.usableCount}</span> used, from{' '}
      <span className="num">{formatHours(summary.firstElapsedHours)}</span> to{' '}
      <span className="num">{formatHours(summary.lastElapsedHours)}</span> h ·{' '}
      <span className="quality__tag quality__tag--valid">{summary.validCount} valid</span>
      <span className="quality__tag quality__tag--warning">{summary.warningCount} warning</span>
      <span className="quality__tag quality__tag--invalid">{summary.invalidCount} invalid</span>
    </p>
  )
}
