"""Convert the PQC research artifact's <main> sections into JSX for the native post.

Usage: python3 scripts/convert-pqc-report.py <artifact index.html> \
    src/posts/avalanche-post-quantum-signatures/Sections.tsx \
    src/posts/avalanche-post-quantum-signatures/footer.ts
The artifact HTML is data: only known structural classes are mapped, scripts
and inline handlers are dropped.
"""
import re
import sys

src = open(sys.argv[1], encoding="utf-8").read()
main = re.search(r"<main>(.*)</main>", src, re.S).group(1)
footer = re.search(r"<footer[^>]*>(.*?)</footer>", src, re.S).group(1)

# --- public wording: no indexer names in public copy ------------------------
WIDE_SECTIONS = {'simulate'}
# Text-only sections whose paragraphs flow into two columns on wide screens.
FLOW_SECTIONS = {'summary', 'limits'}

WORDING = [
    ('C-Chain activity, gas, address, P-Chain, ICM, L1 and archive-size figures marked "Icicle" come from our own indexer (api.l1beat.io, archive node plus ClickHouse), queried 10 December 2026.',
     'C-Chain activity, gas, address, P-Chain, ICM, L1 and archive-size figures marked "L1Beat data" come from our own archive node and database, queried 10 December 2026.'),
    ("Research compiled 10 December 2026 from our Icicle indexer (api.l1beat.io),",
     "Research compiled 10 December 2026 from L1Beat data,"),
    ("Our indexer shows", "Our data shows"),
    ("(Icicle indexer)", "(L1Beat data)"),
    ("is not supported by the indexer", "is not supported by our data"),
    ("the same disk also holds our ClickHouse", "the same disk also holds our analytics database"),
    ("shared with the indexer", "shared with our analytics database"),
    ("Icicle's daily counts", "Our daily counts"),
    ("Icicle's measured block sizes", "Our measured block sizes"),
    ("Icicle's measured log payload", "our measured log payload"),
    ("Icicle's transaction mix", "Our transaction data"),
    ("Icicle shows", "Our data shows"),
    ("Icicle counts", "Our data counts"),
    ("from Icicle data", "from L1Beat data"),
    ("Activity levels from Icicle.", "Activity levels from L1Beat data."),
    ("Icicle, read-only scan", "L1Beat data, a read-only scan"),
    ("Icicle: eth_getBalance", "L1Beat data: eth_getBalance"),
    ("(Icicle, 10 December 2026)", "(L1Beat data, 10 December 2026)"),
    ("(Icicle)", "(L1Beat data)"),
]

# --- section-level structure -------------------------------------------------
CLASS_MAP = {
    "cols": "report-cols",
    "call": "report-callout",
    "note": "report-note",
    "scroll": "overflow-x-auto",
    "recs": "report-recs",
    "legend": "report-legend",
    "hl": "hl",
    "n": "n",
    "stack": "stack",
}


def map_classes(html: str) -> str:
    def repl(m):
        names = [CLASS_MAP[c] for c in m.group(1).split() if c in CLASS_MAP]
        return f' className="{" ".join(names)}"' if names else ""

    return re.sub(r'\sclass="([^"]*)"', repl, html)


def stack_labels(html: str) -> str:
    """Give each cell of a stacked table its column header, for the phone layout."""

    def table(m):
        t = m.group(0)
        heads = [re.sub(r"<[^>]+>", "", h).strip() for h in re.findall(r"<th[^>]*>(.*?)</th>", t, re.S)]
        body = re.search(r"<tbody>(.*?)</tbody>", t, re.S)
        if not body or not heads:
            return t

        def row(rm):
            i = [0]

            def cell(cm):
                label = heads[i[0]] if i[0] < len(heads) else ""
                i[0] += 1
                return f'<td{cm.group(1)} data-l="{label}">'

            return re.sub(r"<td([^>]*)>", cell, rm.group(0))

        new_body = re.sub(r"<tr[^>]*>.*?</tr>", row, body.group(1), flags=re.S)
        return t.replace(body.group(1), new_body)

    return re.sub(r'<table class="stack">.*?</table>', table, html, flags=re.S)


SHARE_BAR = """<div className="flex h-12 my-2 mb-3 rounded-[2px] overflow-hidden text-[12px] font-semibold" role="img" aria-label="C-Chain AVAX by account class: exposed EOAs 66.3%, never-sent EOAs 18.1%, contracts 15.7%">
    <div className="flex items-center px-3 bg-foreground text-background whitespace-nowrap overflow-hidden" style={{ width: '66.3%' }}>Exposed EOAs 127.3M · 66%</div>
    <div className="bg-yellow-500/80" style={{ width: '18.1%' }} />
    <div className="bg-muted-foreground/50" style={{ width: '15.7%' }} />
  </div>
  <p className="report-legend"><span><i className="bg-foreground" />Exposed EOAs 127.3M (66%)</span><span><i className="bg-yellow-500/80" />Never-sent EOAs 34.7M (18%)</span><span><i className="bg-muted-foreground/50" />Contracts 30.1M (16%)</span></p>"""


def to_jsx(html: str) -> str:
    html = re.sub(r"<script.*?</script>", "", html, flags=re.S)
    html = re.sub(r'\son\w+="[^"]*"', "", html)
    # Braces would open JSX expressions.
    html = html.replace("{", "&#123;").replace("}", "&#125;")
    # The exposure share bar uses inline styles; replace it with a styled copy.
    html = re.sub(r'<div class="share".*?</p>', SHARE_BAR, html, count=1, flags=re.S)
    html = stack_labels(html)
    html = map_classes(html)
    html = re.sub(r'<tbody id="gtab"></tbody>', "<GrowthTableBody />", html)
    html = html.replace("<br>", "<br />")
    html = re.sub(r'<a href="(https?://[^"]+)">', r'<a href="\1" target="_blank" rel="noopener noreferrer">', html)
    return html


out = []
sections = re.findall(r'<section class="band" id="([^"]+)"><div class="wrap">(.*?)</div></section>', main, re.S)
nav = []
for sid, body in sections:
    for a, b in WORDING:
        body = body.replace(a, b)
    title_m = re.search(r"<h2>(.*?)</h2>", body, re.S)
    title = re.sub(r"<[^>]+>", "", title_m.group(1)).strip()
    body = body.replace(title_m.group(0), "", 1)
    if sid == "simulate":
        body = re.sub(r'<div class="sim">.*?(?=<p class="note">Model:)', "<Simulator />\n  ", body, count=1, flags=re.S)
    jsx = to_jsx(body).strip()
    title = title.replace("&amp;", "&")
    # The simulator needs the full width, so its title stays on top.
    wide = (' wide' if sid in WIDE_SECTIONS else '') + (' flow' if sid in FLOW_SECTIONS else '')
    out.append(f'      <ReportSection id="{sid}" title={{{title!r}}}{wide}>\n        {jsx}\n      </ReportSection>')

for a, b in WORDING:
    footer = footer.replace(a, b)
footer_text = re.sub(r"<[^>]+>", "", footer).strip()

tsx = f"""// Generated from the PQC research artifact by scripts/convert-pqc-report.py. Edit the artifact
// and re-run the converter rather than editing this file by hand.
import {{ ReportSection }} from '../../components/report/Report';
import {{ Simulator }} from './Simulator';
import {{ GrowthTableBody }} from './GrowthTable';

export function Sections() {{
  return (
    <>
{chr(10).join(out)}
    </>
  );
}}
"""
open(sys.argv[2], "w", encoding="utf-8").write(tsx)
open(sys.argv[3], "w", encoding="utf-8").write(
    "// Generated from the PQC research artifact by scripts/convert-pqc-report.py.\n"
    f"export const FOOTER = {footer_text!r};\n"
)
print("sections:", [s for s, _ in sections])
