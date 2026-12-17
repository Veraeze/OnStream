import './SectionHeading.css'

// Section title with an optional note on the right, ruled underneath like
// a heading on a printed report sheet.
export default function SectionHeading({ id, title, note }) {
  return (
    <div className="section-heading">
      <h2 id={id}>{title}</h2>
      {note && <p className="section-heading__note">{note}</p>}
    </div>
  )
}
