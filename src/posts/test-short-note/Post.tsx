import { Report, ReportSection, Note } from '../../components/report/Report';
import { getNativePost } from '../registry';
import { meta as rawMeta } from './meta';

const SLUG = 'test-short-note';

export default function Post() {
  const meta = getNativePost(SLUG, true) ?? { ...rawMeta, slug: SLUG };
  return (
    <Report
      meta={meta}
      figures={[
        { value: '42%', label: 'test figure one' },
        { value: '1.2M', label: 'test figure two' },
      ]}
      lead={
        <div className="h-full min-h-[160px] flex items-center justify-center rounded-md border border-dashed border-border text-[12px] text-muted-foreground">
          No lead chart in this test post
        </div>
      }
      sections={[
        { id: 'finding', label: 'Finding' },
        { id: 'next', label: 'Next' },
      ]}
      method={<p>Test article. All numbers are placeholders.</p>}
    >
      <ReportSection id="finding" title="Short posts keep the same header and section bar">
        <p>
          This paragraph stands in for a short finding. A note like this might be a single chart and two paragraphs,
          written in an afternoon.
        </p>
        <Note>Placeholder note under a paragraph.</Note>
      </ReportSection>
      <ReportSection id="next" title="A second section closes the post">
        <p>The method footer and newsletter box follow below.</p>
      </ReportSection>
    </Report>
  );
}
