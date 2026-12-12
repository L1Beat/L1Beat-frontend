import { GROWTH_ROWS, fmtGb } from './data';

const HEADS = ['Added history, GB/month', '0.33M/day (Nov–Dec 2026)', '2.59M/day (Q2 2026 avg)', '4.06M/day (6 Jul peak, if sustained)'];

/** Rows of the database growth table, from the same numbers as the lead chart. */
export function GrowthTableBody() {
  return (
    <tbody>
      {GROWTH_ROWS.map((r) => (
        <tr key={`${r.name}-${r.sub}`} className={r.name === 'ML-DSA-44' && r.sub === 'key in tx' ? 'hl' : undefined}>
          <td data-l={HEADS[0]}>
            {r.name}, {r.sub}
          </td>
          {r.v.map((v, i) => (
            <td key={i} className="n" data-l={HEADS[i + 1]}>
              {fmtGb(v)}
              {r.over?.includes(i) ? '*' : ''}
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}
