import { Report } from '../../components/report/Report';
import { getNativePost } from '../registry';
import { meta as rawMeta } from './meta';
import { LeadChart } from './LeadChart';
import { Sections } from './Sections';
import { FOOTER } from './footer';

const SLUG = 'avalanche-post-quantum-signatures';

export default function Post() {
  const meta = getNativePost(SLUG, true) ?? { ...rawMeta, slug: SLUG };
  return (
    <Report
      meta={meta}
      figures={[
        { value: '2–35×', label: 'larger C-Chain transactions (Falcon-512 to SLH-DSA)' },
        {
          value: '32–99%',
          label:
            'of Q2 2026 traffic would still fit the gas target with ML-DSA-44, depending on which transactions are priced out (uniform: 66–72%; simple transfers via a smart wallet: ~14–29%)',
        },
        { value: '+20–45%', label: 'archive if all 1.61B past txs were ML-DSA-44, not the 22× often quoted' },
        { value: '66%', label: 'of C-Chain AVAX (127M) sits in 21M accounts whose public key is already on-chain' },
      ]}
      lead={<LeadChart />}
      sections={[
        { id: 'summary', label: 'Summary' },
        { id: 'simulate', label: 'Simulator' },
        { id: 'baseline', label: 'Baseline' },
        { id: 'exposure', label: 'Exposure' },
        { id: 'tx', label: 'Per-tx size' },
        { id: 'growth', label: 'DB growth' },
        { id: 'warp', label: 'Warp & TLS' },
        { id: 'cpu', label: 'CPU & bandwidth' },
        { id: 'roadmap', label: 'Roadmap & peers' },
        { id: 'do', label: 'What to do' },
        { id: 'limits', label: 'Limitations' },
        { id: 'end', label: 'Conclusion' },
      ]}
      method={<p>{FOOTER}</p>}
    >
      <Sections />
    </Report>
  );
}
