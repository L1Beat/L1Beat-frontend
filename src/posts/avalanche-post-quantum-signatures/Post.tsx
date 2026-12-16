import { Report } from '../../components/report/Report';
import { getNativePost } from '../registry';
import { meta as rawMeta } from './meta';
import { LeadChart } from './LeadChart';
import { Sections } from './Sections';
import { FOOTER } from './footer';
import { ReviewBar } from './ReviewBar';

// TEMPORARY: set to false (or remove) when the review highlights come off.
const REVIEW_DRAFT = true;

const SLUG = 'avalanche-post-quantum-signatures';

export default function Post() {
  const meta = getNativePost(SLUG, true) ?? { ...rawMeta, slug: SLUG };
  return (
    <>
      {REVIEW_DRAFT && <ReviewBar />}
    <Report
      meta={meta}
      figures={[
        // One line each; the details and ranges are in Key findings and Per-tx size.
        {
          value: '3–26×',
          label: (
            <>
              larger median C-Chain transaction (<a href="#tx">Per-tx size</a>)
            </>
          ),
        },
        { value: '14–29%', label: "of ECDSA's simple-transfer throughput, with ML-DSA-44" },
        { value: '+20–45%', label: 'larger archive today, had all past transactions used ML-DSA-44' },
        { value: '66%', label: 'of C-Chain AVAX sits behind already exposed public keys' },
      ]}
      lead={<LeadChart />}
      sections={[
        { id: 'summary', label: 'Findings' },
        { id: 'baseline', label: 'Baseline' },
        { id: 'exposure', label: 'Exposure' },
        { id: 'tx', label: 'Tx size' },
        { id: 'growth', label: 'DB growth' },
        { id: 'simulate', label: 'Simulator' },
        { id: 'warp', label: 'Warp' },
        { id: 'migrate', label: 'Migration' },
        { id: 'cpu', label: 'CPU' },
        { id: 'roadmap', label: 'Roadmap' },
        { id: 'direction', label: 'vs Ethereum' },
        { id: 'do', label: 'Actions' },
        { id: 'repro', label: 'Reproduce' },
        { id: 'limits', label: 'Limits' },
        { id: 'end', label: 'Conclusion' },
      ]}
      method={<p>{FOOTER}</p>}
      dekMark={REVIEW_DRAFT ? ' How nodes prove who they are is not, until staking certificates change.' : undefined}
    >
      <Sections />
    </Report>
    </>
  );
}
