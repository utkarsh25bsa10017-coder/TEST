/** The figures behind a chart, for people who would rather read them. */
export function Figures({ name = "Show the figures", head, rows }: { name?: string; head: string[]; rows: string[][] }) {
  return (
    <details className="figures">
      <summary>{name}</summary>
      <div className="scroll" tabIndex={0} role="region" aria-label={head.join(", ")}>
        <table>
          <thead>
            <tr>
              {head.map((x) => (
                <th key={x} scope="col">
                  {x}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r[0]}>
                {r.map((x, i) => (i ? <td key={i}>{x}</td> : <th key={i} scope="row">{x}</th>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
