import { formatPressure, formatRate } from '../format.js'
import { PHASES, PRESSURE } from '../phases.js'
import SectionHeading from '../components/SectionHeading.jsx'
import TrendChart from './TrendChart.jsx'
import './TrendCharts.css'

// Oil, water, gas and flowing pressure after restart, one chart each.
// Only VALID and WARNING readings are plotted.
export default function TrendCharts({ result }) {
  const usable = result.measurements.filter((m) => m.status !== 'INVALID')
  const { baseline } = result.event
  const stabilityWindow = result.stability.window
    ? { start: result.stability.window.timeToStabilityHours, end: result.stability.window.confirmedAtHours }
    : null

  const phaseSeries = (key) =>
    usable.map((m) => ({ elapsedHours: m.elapsedHours, value: m[key].rate, recoveryPercent: m[key].recoveryPercent }))

  const pressureSeries = usable
    .filter((m) => m.flowingPressure !== null)
    .map((m) => ({ elapsedHours: m.elapsedHours, value: m.flowingPressure }))

  return (
    <section className="section" aria-labelledby="trends-title">
      <SectionHeading
        id="trends-title"
        title="Production trends after restart"
        note="Dashed line: pre-shut-in baseline. Shaded: stability window. Hover a point for its values."
      />
      <div className="trends">
        {PHASES.map((phase) => (
          <TrendChart
            key={phase.key}
            title={`${phase.label} rate`}
            unit={phase.unit}
            color={phase.color}
            data={phaseSeries(phase.key)}
            baseline={baseline[`${phase.key}Rate`]}
            window={phase.key === 'oil' ? stabilityWindow : null}
            formatValue={formatRate}
          />
        ))}
        <TrendChart
          title={PRESSURE.label}
          unit={PRESSURE.unit}
          color={PRESSURE.color}
          data={pressureSeries}
          baseline={baseline.flowingPressure}
          window={null}
          formatValue={formatPressure}
          emptyMessage="No flowing pressure was recorded in the usable readings."
        />
      </div>
    </section>
  )
}
