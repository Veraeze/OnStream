import './ErrorMessage.css'

// A request-level error (file problem, server unreachable). Field errors are
// shown beside their inputs instead.
export default function ErrorMessage({ error }) {
  return (
    <div className="error-message" role="alert">
      <p className="error-message__title">
        <span aria-hidden="true">■</span> Analysis not run
      </p>
      <p>{error.message}</p>
    </div>
  )
}
