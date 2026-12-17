import './EmptyState.css'

const COLUMNS = [
  ['timestamp', 'ISO 8601 with UTC offset', '2026-03-14T08:00+01:00'],
  ['oil_rate', 'STB/d', '578'],
  ['water_rate', 'STB/d', '355'],
  ['gas_rate', 'scf/d', '1123000'],
  ['flowing_pressure', 'psig (blank if not read)', '631'],
]

// Shown before the first analysis: what to upload and what comes back.
export default function EmptyState() {
  return (
    <section className="section empty" aria-labelledby="empty-title">
      <h2 id="empty-title" className="label">How to use OnStream</h2>
      <div className="empty__grid">
        <div>
          <p className="empty__lead">
            Enter the restart event and pre-shut-in baseline above, then upload the readings taken after the
            well was returned to production.
          </p>
          <ol className="empty__steps">
            <li>Each reading is checked: bad rows are listed with the reason and left out of the calculations.</li>
            <li>Recovery % and rate shortfall are calculated against the baseline for oil, water and gas.</li>
            <li>The oil rate is tested against the stability criterion you set.</li>
          </ol>
        </div>
        <div>
          <p className="label">Required CSV columns</p>
          <table className="empty__schema">
            <thead>
              <tr>
                <th scope="col">Column</th>
                <th scope="col">Unit</th>
                <th scope="col">Example</th>
              </tr>
            </thead>
            <tbody>
              {COLUMNS.map(([name, unit, example]) => (
                <tr key={name}>
                  <td className="num">{name}</td>
                  <td>{unit}</td>
                  <td className="num">{example}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="empty__note">
            Extra columns are kept but not checked. Sample files are in <span className="num">sample-data/</span>.
          </p>
        </div>
      </div>
    </section>
  )
}
