import { NOTES, SCORES, SERVICES, spanById } from "../trace.ts";

export default function Scores({ onOpen }: { onOpen: (id: string) => void }) {
  return (
    <>
      <div className="table-wrap">
        <table className="t t--scores">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col" className="num">
                Value
              </th>
              <th scope="col">Condition</th>
              <th scope="col">Span</th>
            </tr>
          </thead>
          {SCORES.map((g) => (
            <tbody key={g.group}>
              <tr className="t__group">
                <th scope="rowgroup" colSpan={4}>
                  {g.group}
                </th>
              </tr>
              {g.rows.map((r) => {
                const s = r.span ? spanById(r.span) : undefined;
                return (
                  <tr key={r.key}>
                    <th scope="row">
                      {r.metric}
                      <code className="t__key">{r.key}</code>
                    </th>
                    <td className="num">
                      <strong>{r.value}</strong> <span className="unit">{r.unit}</span>
                      {r.note && (
                        <a className="fn" href={`#note-${r.note}`} aria-label={`Note ${r.note}`}>
                          {r.note}
                        </a>
                      )}
                    </td>
                    <td>{r.cond}</td>
                    <td>
                      {s && (
                        <button type="button" className="spanlink" onClick={() => onOpen(s.id)}>
                          <span className="swatch" style={{ background: SERVICES[s.service].color }} aria-hidden="true" />
                          {s.name}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ))}
        </table>
      </div>
      <ol className="notes">
        {NOTES.map((n, i) => (
          <li key={n} id={`note-${i + 1}`}>
            {n}
          </li>
        ))}
      </ol>
    </>
  );
}
