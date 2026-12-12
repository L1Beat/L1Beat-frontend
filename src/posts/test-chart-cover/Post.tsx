import { useState } from 'react';
import { Report, ReportSection, ChartPanel, Cols } from '../../components/report/Report';
import { BarList } from '../../components/report/BarList';
import { SegmentedControl } from '../../components/instrument';
import { getNativePost } from '../registry';
import { meta as rawMeta } from './meta';
import { TEST_ROWS } from './data';

const SLUG = 'test-chart-cover';

export default function Post() {
  const meta = getNativePost(SLUG, true) ?? { ...rawMeta, slug: SLUG };
  const [view, setView] = useState<'0' | '1'>('0');
  const i = +view;
  return (
    <Report
      meta={meta}
      figures={[
        { value: '7', label: 'test rows in the chart' },
        { value: '2', label: 'test views to switch between' },
        { value: '340', label: 'largest test value' },
        { value: '0', label: 'real numbers on this page' },
      ]}
      lead={
        <ChartPanel
          title="Test chart with a view switch"
          sub="Placeholder bars. Switch the view to check the transition."
          controls={
            <SegmentedControl<'0' | '1'>
              value={view}
              onChange={setView}
              ariaLabel="Test view"
              options={[
                { value: '0', label: 'View one' },
                { value: '1', label: 'View two' },
              ]}
            />
          }
          source="Test data."
        >
          <BarList rows={TEST_ROWS.map((r) => ({ key: r.key, label: r.label, sub: r.sub, value: r.v[i], display: String(r.v[i]) }))} />
        </ChartPanel>
      }
      sections={[
        { id: 'chart', label: 'Chart' },
        { id: 'columns', label: 'Columns' },
      ]}
      method={<p>Test article. All numbers are placeholders.</p>}
    >
      <ReportSection id="chart" title="The lead chart switches between two views">
        <p>This test post checks the lead chart, its toggle and the chart cover shown in the /blog list.</p>
      </ReportSection>
      <ReportSection id="columns" title="Two columns sit side by side on wide screens">
        <Cols>
          <p>Left column placeholder text. On a phone the two columns stack.</p>
          <p>Right column placeholder text, kept short on purpose.</p>
        </Cols>
      </ReportSection>
    </Report>
  );
}
