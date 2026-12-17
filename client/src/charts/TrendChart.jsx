import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { formatHours } from '../format.js'
import './TrendChart.css'

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
const INK_2 = '#5a5f66'
const RULE = '#d9d2c1'

// One time series against elapsed hours since restart. The X axis is
// numeric, so irregular measurement intervals keep their true spacing.
export default function TrendChart({ title, unit, color, data, baseline, window, formatValue, emptyMessage }) {
  const titleId = `chart-${title.toLowerCase().replaceAll(' ', '-')}`

  return (
    <figure className="trend" aria-labelledby={titleId}>
      <figcaption className="trend__caption">
        <span className="trend__swatch" style={{ background: color }} aria-hidden="true" />
        <span id={titleId} className="trend__title">{title}</span>
        <span className="unit">{unit}</span>
        {baseline !== null && baseline !== undefined && (
          <span className="trend__baseline">
            <span className="trend__baseline-key" aria-hidden="true" />
            Baseline <span className="num">{formatValue(baseline)}</span>
          </span>
        )}
      </figcaption>
      {data.length === 0 ? (
        <p className="trend__empty">{emptyMessage}</p>
      ) : (
        <div className="trend__plot">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 14, right: 18, bottom: 18, left: 4 }}>
              <CartesianGrid stroke={RULE} strokeDasharray="2 3" />
              {window && (
                <ReferenceArea
                  x1={window.start}
                  x2={window.end}
                  fill={color}
                  fillOpacity={0.1}
                  stroke={color}
                  strokeOpacity={0.35}
                  strokeDasharray="3 3"
                  label={{ value: 'Stability window', position: 'insideBottomLeft', fill: INK_2, fontSize: 11 }}
                />
              )}
              <XAxis
                type="number"
                dataKey="elapsedHours"
                domain={[0, 'dataMax']}
                tick={{ fill: INK_2, fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: '#8f8775' }}
                label={{ value: 'Elapsed time since restart (h)', position: 'insideBottom', offset: -10, fill: INK_2, fontSize: 11 }}
              />
              <YAxis
                width={52}
                tick={{ fill: INK_2, fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value) => compact.format(value)}
                domain={[0, 'auto']}
              />
              {baseline !== null && baseline !== undefined && (
                <ReferenceLine
                  y={baseline}
                  stroke="#23272c"
                  strokeDasharray="6 4"
                  strokeWidth={1.25}
                  ifOverflow="extendDomain"
                />
              )}
              <Tooltip
                content={<ChartTooltip unit={unit} formatValue={formatValue} label={title} />}
                cursor={{ stroke: '#8f8775', strokeDasharray: '3 3' }}
              />
              <Line
                type="linear"
                dataKey="value"
                stroke={color}
                strokeWidth={2}
                dot={{ r: 2.5, fill: color, stroke: color }}
                activeDot={{ r: 5, stroke: '#f8f6f0', strokeWidth: 2 }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </figure>
  )
}

function ChartTooltip({ active, payload, unit, formatValue, label }) {
  if (!active || !payload?.length) return null
  const point = payload[0].payload
  return (
    <div className="trend__tooltip">
      <p className="num">{formatHours(point.elapsedHours)} h</p>
      <p>
        {label}: <strong className="num">{formatValue(point.value)}</strong> {unit}
      </p>
      {point.recoveryPercent !== undefined && point.recoveryPercent !== null && (
        <p className="num">{point.recoveryPercent.toFixed(1)}% of baseline</p>
      )}
    </div>
  )
}
