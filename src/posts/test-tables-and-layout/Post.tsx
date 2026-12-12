import { Report, ReportSection, Callout, Note } from '../../components/report/Report';
import { getNativePost } from '../registry';
import { meta as rawMeta } from './meta';

const SLUG = 'test-tables-and-layout';
const HEADS = ['Item', 'Value A', 'Value B', 'Value C', 'Note'];
const ROWS = [
  ['Test item one', '1,024', '12.5%', '3.2 KB', 'placeholder'],
  ['Test item two', '512', '6.1%', '1.6 KB', 'placeholder'],
  ['Test item three', '96', '0.9%', '210 B', 'placeholder'],
];

export default function Post() {
  const meta = getNativePost(SLUG, true) ?? { ...rawMeta, slug: SLUG };
  return (
    <Report
      meta={meta}
      figures={[
        { value: '3', label: 'test table rows' },
        { value: '5', label: 'test table columns' },
        { value: '1', label: 'test callout' },
        { value: '2', label: 'test cards' },
      ]}
      lead={
        <div className="h-full min-h-[160px] flex items-center justify-center rounded-md border border-dashed border-border text-[12px] text-muted-foreground">
          No lead chart in this test post
        </div>
      }
      sections={[
        { id: 'table', label: 'Table' },
        { id: 'callout', label: 'Callout' },
        { id: 'cards', label: 'Cards' },
      ]}
      method={<p>Test article. All numbers are placeholders.</p>}
    >
      <ReportSection id="table" title="Wide tables become one card per row on phones">
        <div className="overflow-x-auto">
          <table className="stack">
            <thead>
              <tr>
                {HEADS.map((h, i) => (
                  <th key={h} className={i > 0 && i < 4 ? 'n' : undefined}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((r, ri) => (
                <tr key={r[0]} className={ri === 0 ? 'hl' : undefined}>
                  {r.map((c, i) => (
                    <td key={i} className={i > 0 && i < 4 ? 'n' : undefined} data-l={HEADS[i]}>
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Note>Placeholder table. The first row is highlighted.</Note>
      </ReportSection>
      <ReportSection id="callout" title="A callout holds the one claim a reader should not miss">
        <Callout>
          <p>
            <b>Test callout.</b> This box stands in for a correction to a widely quoted figure.
          </p>
        </Callout>
        <ul>
          <li>
            <b>First test point.</b> A list item with a bold lead.
          </li>
          <li>
            <b>Second test point.</b> Another list item.
          </li>
        </ul>
      </ReportSection>
      <ReportSection id="cards" title="Recommendations sit in two cards">
        <div className="report-recs">
          <div>
            <h3>Test audience one</h3>
            <p>Placeholder advice for the first audience.</p>
          </div>
          <div>
            <h3>Test audience two</h3>
            <p>Placeholder advice for the second audience.</p>
          </div>
        </div>
      </ReportSection>
    </Report>
  );
}
