"""Convert the PQC research artifact's <main> sections into JSX for the native post.

Usage: python3 scripts/convert-pqc-report.py <artifact index.html> \
    src/posts/avalanche-post-quantum-signatures/Sections.tsx \
    src/posts/avalanche-post-quantum-signatures/footer.ts
The artifact HTML is data: only known structural classes are mapped, scripts
and inline handlers are dropped.
"""
import html as htmllib
import json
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
    # 1797176879-6168 wording ("Which throughput figure is which" table).
    ("Measured: gas from running Ava Labs' code; padding from Icicle", "Measured: gas from running Ava Labs' code; padding from L1Beat data"),
    ("Our arithmetic on Icicle's Q2 data", "Our arithmetic on L1Beat's Q2 data"),
    # 1797171620-ae7f wording (readability rewrite).
    ('Figures marked "Icicle" come from our own indexer, queried 10–12 December 2026.',
     'Figures marked "L1Beat data" come from L1Beat\'s own data, queried 10–12 December 2026.'),
    # 1797104257-3252 wording (infrastructure details removed upstream).
    ('figures marked "Icicle" come from our own indexer, Icicle, queried 10–12 December 2026.',
     'figures marked "L1Beat data" come from L1Beat\'s own data, queried 10–12 December 2026.'),
    ("from our Icicle indexer, public documentation", "from L1Beat data, public documentation"),
    ("Our indexer, Icicle; query definitions are part of the validation package. Anyone with an archive node or a public indexer can re-run equivalent queries",
     "L1Beat's database; query definitions are part of the validation package. Anyone with an archive node or a public data provider can re-run equivalent queries"),
    ('C-Chain activity, gas, address, P-Chain, ICM, L1 and archive-size figures marked "Icicle" come from our own indexer (api.l1beat.io, archive node plus ClickHouse), queried 10 December 2026.',
     'C-Chain activity, gas, address, P-Chain, ICM, L1 and archive-size figures marked "L1Beat data" come from our own archive node and database, queried 10 December 2026.'),
    ("from our Icicle indexer (api.l1beat.io),", "from L1Beat data,"),
    # 1797190367-ae53 wording (report renamed Icicle to "L1Beat data").
    ('Figures marked "L1Beat data" come from our own indexer, queried 10–12 December 2026,',
     'Figures marked "L1Beat data" come from L1Beat\'s own data, queried 10–12 December 2026,'),
    ('Figures marked "L1Beat data" come from our own indexer, queried 10–12 December 2026;',
     'Figures marked "L1Beat data" come from L1Beat\'s own data, queried 10–12 December 2026;'),
    ('Figures marked "L1Beat data" come from our own indexer, queried 10–12 December 2026.',
     'Figures marked "L1Beat data" come from L1Beat\'s own data, queried 10–12 December 2026.'),
    ("Our indexer (L1Beat data); query definitions are part of the validation package. Anyone with an archive node or a public indexer can re-run equivalent queries",
     "L1Beat's database; query definitions are part of the validation package. Anyone with an archive node or a public data provider can re-run equivalent queries"),
    ("from L1Beat data (our own indexer), public documentation", "from L1Beat data, public documentation"),
    # Reproduce table, tiered version.
    ("Our indexer (L1Beat data). Anyone with an archive node or a public indexer can re-run equivalent queries; ours will be published with the package",
     "L1Beat's database. Anyone with an archive node or a public data provider can re-run equivalent queries; ours will be published with the package"),
    # The blog puts the simulator after DB growth (see the section reorder below).
    ("C-Chain growth for both from the simulator above,", "C-Chain growth for both from the simulator below,"),
    ("Our indexer shows", "Our data shows"),
    ("Q2 gas-use distribution from our indexer", "Q2 gas-use distribution from L1Beat data"),
    ("Balance query on our indexer; a public series", "Balance query on L1Beat data; a public series"),
    ("(Icicle indexer)", "(L1Beat data)"),
    ("is not supported by the indexer", "is not supported by our data"),
    ("the same disk also holds our ClickHouse", "the same disk also holds our analytics database"),
    ("shared with the indexer", "shared with our analytics database"),
    ("Icicle's daily counts", "Our daily counts"),
    ("Icicle's measured block sizes", "Our measured block sizes"),
    ("Icicle's measured log payload", "our measured log payload"),
    ("Icicle's transaction mix", "Our transaction data"),
    ("Icicle shows", "Our data shows"),
    ("As of 10 December 2026, Icicle counts", "As of 10 December 2026, our data counts"),
    # 1797190205-ce98 wording (simulator notes).
    ("starting archive are measured from Icicle.", "starting archive are measured from L1Beat data."),
    ("Receipts use Icicle's measured log payload", "Receipts use L1Beat's measured log payload"),
    ("Icicle counts", "Our data counts"),
    ("from Icicle data", "from L1Beat data"),
    ("Activity levels from Icicle.", "Activity levels from L1Beat data."),
    ("Icicle, read-only scan", "L1Beat data, a read-only scan"),
    ("Icicle: eth_getBalance", "L1Beat data: eth_getBalance"),
    ("(Icicle, 10 December 2026)", "(L1Beat data, 10 December 2026)"),
    ("(Icicle)", "(L1Beat data)"),
    # 12 December revision
    ("read from our indexer, a live RPC", "read from L1Beat data, a live RPC"),
    ("Our data counts on this page", "L1Beat counts on this page"),
    ("(Icicle, distinct senders", "(L1Beat data, distinct senders"),
    ("C-Chain dominant; Icicle for the gas rate)", "C-Chain dominant; L1Beat data for the gas rate)"),
    ("from host disk metrics that also counted our ClickHouse.", "from host disk metrics that also counted other services on the same disk."),
    ("paired with the window's gas rate from Icicle;", "paired with the window's gas rate from L1Beat data;"),
    ("Icicle's Q2 average", "our Q2 average"),
    ("Icicle's full Q2 histogram", "our full Q2 histogram"),
    ("mainnet padding from Icicle;", "mainnet padding from L1Beat data;"),
    ("on Icicle's Q2 histogram", "on our Q2 histogram"),
    ("<td>Indexer queries</td>", "<td>Database queries</td>"),
    ("Icicle (ClickHouse over an archive node); SQL is part of the validation package. Anyone with an archive node or a public indexer can re-run equivalent queries",
     "L1Beat's database over an archive node; SQL is part of the validation package. Anyone with an archive node or a public data provider can re-run equivalent queries"),
]

# SVG presentation attributes are camelCase in JSX.
SVG_ATTRS = ["marker-end", "stroke-width", "stroke-dasharray", "font-family", "font-size", "font-weight", "text-anchor", "fill-opacity", "stroke-linecap", "dominant-baseline"]


def svg_to_jsx(html: str) -> str:
    """Make inline diagrams valid JSX: camelCase attributes, no inline style, scroll on phones."""
    def one(m):
        svg = m.group(0)
        for a in SVG_ATTRS:
            head, *rest = a.split("-")
            svg = svg.replace(f' {a}="', f' {head + "".join(w.title() for w in rest)}="')
        svg = re.sub(r'<svg([^>]*?)\sstyle="[^"]*"', r'<svg\1 className="block h-auto w-full min-w-[760px] max-w-[980px]"', svg, count=1)
        svg = svg.replace(' xmlns="http://www.w3.org/2000/svg"', "")
        return f'<div className="overflow-x-auto my-4">{svg}</div>'
    return re.sub(r"<svg[^>]*viewBox.*?</svg>", one, html, flags=re.S)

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
                # A full-width row is a group heading: no column label.
                if "colspan" in cm.group(1):
                    attrs = re.sub(r'colspan="(\d+)"', r'colSpan={\1}', cm.group(1))
                    return f'<td{attrs} className="group">'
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
    html = html.replace("<details>", '<details className="report-more">')
    # The migration diagram's last account box is 165 units wide; in the blog's
    # font this line runs past it and the SVG edge, so fit it to the box.
    html = html.replace('<text x="825" y="74">some dApps need ERC-1271;</text>',
                        '<text x="825" y="74" textLength="145" lengthAdjust="spacingAndGlyphs">some dApps need ERC-1271;</text>')
    html = svg_to_jsx(html)
    html = html.replace("<br>", "<br />")
    # Public API calls open in the site's own playground, with the query filled in and run.
    def playground(m):
        metric, query = m.group(1), m.group(2).replace('&amp;', '&')
        q = dict(kv.split('=', 1) for kv in query.split('&') if '=' in kv)
        if 'to' in q:
            q['to'] = q['to'][:10]  # the API reads a bare date as the whole day
        qs = '&amp;'.join(f'{k}={v}' for k, v in
                          [('endpoint', 'metrics-timeseries-data'), ('chainId', '43114'), ('metric', metric)]
                          + list(q.items()) + [('autorun', '1')])
        return f'<a href="/api?{qs}">'
    html = re.sub(r'<a href="https://api\.l1beat\.io/api/v1/metrics/evm/43114/timeseries/([a-z_]+)\?([^"]+)">', playground, html)
    html = re.sub(r'<a href="(https?://[^"]+)">', r'<a href="\1" target="_blank" rel="noopener noreferrer">', html)
    return html


out = []
sections = re.findall(r'<section class="band" id="([^"]+)"><div class="wrap">(.*?)</div></section>', main, re.S)
# On the post, the simulator comes after DB growth, once a reader knows what
# an archive node and the gas target are. The artifact keeps its own order.
_ids = [s for s, _ in sections]
if "simulate" in _ids and "growth" in _ids:
    _sim = sections.pop(_ids.index("simulate"))
    sections.insert([s for s, _ in sections].index("growth") + 1, _sim)
TERM_RE = re.compile(r'<span class="term" tabindex="0" data-tip="([^"]*)">(.*?)</span>', re.S)


def rewrap_terms(jsx: str, terms) -> str:
    """Put glossary tooltips back on, in order, skipping text inside tags."""
    pos = 0
    for text, tip in terms:
        i = pos
        while True:
            i = jsx.find(text, i)
            if i < 0:
                sys.exit(f"Glossary term not found after wording rules: {text!r}")
            # Skip text inside a tag, and the places the report never marks:
            # links, code, headings, bold lead-ins, table headers, buttons, SVG,
            # and the glossary's own term names (in italics).
            inside_tag = jsx.rfind('<', 0, i) > jsx.rfind('>', 0, i)
            if inside_tag or any(
                max(jsx.rfind(f'<{t}>', 0, i), jsx.rfind(f'<{t} ', 0, i)) > jsx.rfind(f'</{t}>', 0, i)
                for t in ('a', 'code', 'b', 'i', 'strong', 'th', 'h2', 'h3', 'h4', 'button', 'svg', 'summary')
            ):
                i += len(text)
                continue
            break
        tag = f'<Term tip={{{json.dumps(htmllib.unescape(tip), ensure_ascii=False)}}}>{text}</Term>'
        jsx = jsx[:i] + tag + jsx[i + len(text):]
        pos = i + len(tag)
    return jsx


nav = []
term_count = 0
for sid, body in sections:
    # Tooltip markup splits phrases the wording rules match, so take it off
    # first and put it back on after.
    terms = [(m.group(2), m.group(1)) for m in TERM_RE.finditer(body)]
    body = TERM_RE.sub(r'\2', body)
    for a, b in WORDING:
        body = body.replace(a, b)
    title_m = re.search(r"<h2>(.*?)</h2>", body, re.S)
    title = re.sub(r"<[^>]+>", "", title_m.group(1)).strip()
    body = body.replace(title_m.group(0), "", 1)
    if sid == "simulate":
        body = re.sub(r'<div class="sim">.*?(?=<p class="note">Model:|<div class="cols">)', "<Simulator />\n  ", body, count=1, flags=re.S)
    jsx = rewrap_terms(to_jsx(body).strip(), terms)
    term_count += len(terms)
    title = title.replace("&amp;", "&")
    # The simulator needs the full width, so its title stays on top.
    wide = (' wide' if sid in WIDE_SECTIONS else '') + (' flow' if sid in FLOW_SECTIONS else '')
    out.append(f'      <ReportSection id="{sid}" title={{{title!r}}}{wide}>\n        {jsx}\n      </ReportSection>')

footer = TERM_RE.sub(r'\2', footer)
for a, b in WORDING:
    footer = footer.replace(a, b)
footer_text = re.sub(r"<[^>]+>", "", footer).strip()

tsx = f"""// Generated from the PQC research artifact by scripts/convert-pqc-report.py. Edit the artifact
// and re-run the converter rather than editing this file by hand.
import {{ ReportSection }} from '../../components/report/Report';
import {{ Simulator }} from './Simulator';
import {{ GrowthTableBody }} from './GrowthTable';
import {{ Term }} from '../../components/report/Term';

export function Sections() {{
  return (
    <>
{chr(10).join(out)}
    </>
  );
}}
"""
# Internal system names must never reach public copy: fail instead of leaking.
leaks = re.findall(r"[^.<>]{0,60}(?:Icicle|[Ii]ndexer|ClickHouse)[^.<>]{0,60}", tsx + footer_text)
if leaks:
    sys.exit("Unmapped internal names; add WORDING rules for:\n  " + "\n  ".join(leaks))
# JSX collapses newlines and indentation in text, so code blocks become a
# string literal that keeps the command exactly as printed in the report.
import html as _html, json as _json
def _pre(m):
    code = _html.unescape(m.group(1).replace("&#123;", "{").replace("&#125;", "}"))
    return "<pre><code>{" + _json.dumps(code, ensure_ascii=False) + "}</code></pre>"
tsx = re.sub(r"<pre><code>(.*?)</code></pre>", _pre, tsx, flags=re.S)
open(sys.argv[2], "w", encoding="utf-8").write(tsx)
open(sys.argv[3], "w", encoding="utf-8").write(
    "// Generated from the PQC research artifact by scripts/convert-pqc-report.py.\n"
    f"export const FOOTER = {footer_text!r};\n"
)
print("sections:", [s for s, _ in sections], "terms:", term_count)
