import { formatHours, formatPercent, formatRate, formatTimestamp } from '../format.js'
import SectionHeading from './SectionHeading.jsx'
import './StabilityPanel.css'

const STAMP = {
  CRITERION_MET: { text: 'Criterion met', mark: '✓' },
  CRITERION_NOT_MET: { text: 'Criterion not met', mark: '✕' },
  INSUFFICIENT_DATA: { text: 'Insufficient data', mark: '–' },
}

export default function StabilityPanel({ stability, offsetMinutes }) {
  const stamp = STAMP[stability.result]
  const { window } = stability

  return (
    <section className="section" aria-labelledby="stability-title">
      <SectionHeading id="stability-title" title="Stability assessment" note={`Oil rate, ${stability.criterion}`} />
      <div className={`stability stability--${stability.result.toLowerCase().replaceAll('_', '-')}`}>
        <p className="stability__stamp">
          <span aria-hidden="true">{stamp.mark}</span> {stamp.text}
        </p>
        <div className="stability__body">
          <p className="stability__message">{stability.message}</p>
          {window && (
            <dl className="stability__facts">
              <Fact label="Time to stability" value={`${formatHours(window.timeToStabilityHours)} h`} detail={formatTimestamp(window.startTimestamp, offsetMinutes)} />
              <Fact label="Confirmed at" value={`${formatHours(window.confirmedAtHours)} h`} detail={formatTimestamp(window.confirmedTimestamp, offsetMinutes)} />
              <Fact label="Window span" value={`${formatHours(window.windowSpanHours)} h`} detail={`rows ${window.rowNumbers.join(', ')}`} />
              <Fact
                label="Stabilised oil rate"
                value={`${formatRate(window.meanOilRate)} STB/d`}
                detail={`${formatPercent(window.meanOilRecoveryPercent)} of baseline`}
              />
            </dl>
          )}
          <p className="stability__caveat">{stability.caveat}</p>
        </div>
      </div>
    </section>
  )
}

function Fact({ label, value, detail }) {
  return (
    <div>
      <dt className="label">{label}</dt>
      <dd>
        <span className="num stability__value">{value}</span>
        <span className="stability__detail">{detail}</span>
      </dd>
    </div>
  )
}
