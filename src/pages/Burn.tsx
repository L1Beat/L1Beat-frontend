import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Volume2, VolumeX } from 'lucide-react';
import { SEO } from '../components/SEO';
import { PAGE_SEO } from '../utils/pageSeo';
import { format, parseISO } from 'date-fns';
import { SegmentedControl, Sparkline, StatStrip } from '../components/instrument';
import type { StatItem } from '../components/instrument';
import { getBurnedTotal, getEvmFeesBurned, getEvmFeesBurnedSpan, getNetworkBurnSeries, getStakingSummary, getTreasuries, nAvaxToAvax } from '../api';
import type { FeeBurnPoint } from '../api';
import { chartPointerProps } from '../utils/chartPointer';

// --- websocket types -------------------------------------------------------
interface WsBlock {
  chain_id: number;
  block_number: number;
  block_time: string; // ISO8601
  gas_used: number;
  base_fee_per_gas: number;
  tx_count: number;
  burned: { total: string; base_fee: string; priority_fee: string }; // nAVAX strings
}
type WsMessage = { type: 'initial'; data: WsBlock[] } | { type: 'new_block'; data: WsBlock };

// A block with its derived numbers computed once at ingest, so render-time
// (and the per-second feed tick) never re-parses BigInt/Date for every row.
interface FeedBlock extends WsBlock {
  avax: number; // burned.total in AVAX
  navaxNum: number; // burned.total as a plain number (nAVAX)
  tsMs: number; // block_time parsed to epoch ms
}

const WS_URL = 'wss://api.l1beat.io/ws/blocks/43114';
const FEED_CAP = 50; // internal buffer kept for the burn-rate stat
const FEED_VISIBLE = 10; // rows actually shown in the live feed
const NAVAX = 1e9; // 1 AVAX = 1e9 nAVAX

const navaxToAvax = (n: string | bigint): number => Number(typeof n === 'bigint' ? n : BigInt(n)) / NAVAX;

function toFeedBlock(b: WsBlock): FeedBlock {
  let navaxNum = 0;
  try { navaxNum = Number(BigInt(b.burned.total)); } catch { /* ignore */ }
  return { ...b, avax: navaxNum / NAVAX, navaxNum, tsMs: new Date(b.block_time).getTime() };
}

// --- reduced-motion --------------------------------------------------------
function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(mq.matches);
    const handler = () => setReduced(mq.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

// Animate a number toward `target` with an easeOut tween (rAF). Reduced motion → instant.
function useTween(target: number, duration = 700, reduced = false) {
  const [val, setVal] = useState(target);
  const fromRef = useRef(target);
  const rafRef = useRef<number>();
  useEffect(() => {
    if (reduced) {
      fromRef.current = target;
      setVal(target);
      return;
    }
    const from = fromRef.current;
    if (Math.abs(target - from) < 1e-12) return;
    let start: number | null = null;
    const step = (ts: number) => {
      if (start == null) start = ts;
      const p = Math.min(1, (ts - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = from + (target - from) * eased;
      fromRef.current = cur;
      setVal(cur);
      if (p < 1) rafRef.current = requestAnimationFrame(step);
    };
    rafRef.current = requestAnimationFrame(step);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [target, duration, reduced]);
  return reduced ? target : val;
}

// --- fireplace sound (real looped recording) -------------------------------
// Plays a real fireplace loop behind an off-by-default toggle. The audio file
// is only fetched when the user enables it (not on page load).
const FIRE_SRC = '/sounds/king_of_the_christmas-fireplace-loop-original-noise-178209.mp3';
const FIRE_VOLUME = 0.55;

function useFireplaceSound() {
  const [enabled, setEnabled] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRef = useRef<ReturnType<typeof setInterval>>();
  const watchdogRef = useRef<ReturnType<typeof setInterval>>();
  const wantPlayingRef = useRef(false);

  const ensureAudio = () => {
    if (!audioRef.current) {
      const audio = new Audio(FIRE_SRC);
      audio.loop = true;
      audio.preload = 'auto';
      // Some browsers don't honor `loop` for every encoding and let the clip end
      // once. Restart it ourselves as a fallback.
      audio.addEventListener('ended', () => {
        if (wantPlayingRef.current) {
          audio.currentTime = 0;
          void audio.play().catch(() => {});
        }
      });
      audioRef.current = audio;
    }
    return audioRef.current;
  };

  const fadeTo = (target: number, onDone?: () => void) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (fadeRef.current) clearInterval(fadeRef.current);
    fadeRef.current = setInterval(() => {
      const step = 0.06;
      if (Math.abs(audio.volume - target) <= step) {
        audio.volume = target;
        if (fadeRef.current) clearInterval(fadeRef.current);
        onDone?.();
      } else {
        audio.volume = Math.min(1, Math.max(0, audio.volume + (audio.volume < target ? step : -step)));
      }
    }, 45);
  };

  const start = () => {
    const audio = ensureAudio();
    wantPlayingRef.current = true;
    audio.volume = 0;
    void audio.play().catch(() => {});
    fadeTo(FIRE_VOLUME);
    // Watchdog: if the clip ever stalls or stops while we want it on, nudge it back.
    if (watchdogRef.current) clearInterval(watchdogRef.current);
    watchdogRef.current = setInterval(() => {
      const a = audioRef.current;
      if (wantPlayingRef.current && a && a.paused) void a.play().catch(() => {});
    }, 2000);
  };

  const stop = () => {
    wantPlayingRef.current = false;
    if (watchdogRef.current) clearInterval(watchdogRef.current);
    const audio = audioRef.current;
    if (!audio) return;
    fadeTo(0, () => audio.pause());
  };

  const toggle = () => setEnabled((e) => { e ? stop() : start(); return !e; });

  useEffect(() => () => {
    wantPlayingRef.current = false;
    if (fadeRef.current) clearInterval(fadeRef.current);
    if (watchdogRef.current) clearInterval(watchdogRef.current);
    audioRef.current?.pause();
  }, []);

  return { enabled, toggle };
}

// --- live stream hook ------------------------------------------------------
function useBurnStream() {
  const [blocks, setBlocks] = useState<FeedBlock[]>([]);
  const [totalNavax, setTotalNavax] = useState<bigint | null>(null); // REST seed + new-block deltas
  const [sessionNavax, setSessionNavax] = useState<bigint>(0n);
  const [connected, setConnected] = useState(false);
  const [lastBlock, setLastBlock] = useState<FeedBlock | null>(null);

  const seedRef = useRef<bigint | null>(null);
  const deltaRef = useRef<bigint>(0n);
  const seenRef = useRef<Set<number>>(new Set());

  // Seed the authoritative cumulative from REST.
  useEffect(() => {
    let alive = true;
    getBurnedTotal().then((t) => {
      if (!alive || !t) return;
      try {
        seedRef.current = BigInt(t.total_burned);
        setTotalNavax(seedRef.current + deltaRef.current);
      } catch { /* ignore */ }
    });
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    let stopped = false;
    let ws: WebSocket | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let attempt = 0;

    const ingest = (incoming: WsBlock[], isNew: boolean) => {
      // De-dup by block_number; only new_block events advance the counter.
      const fresh: FeedBlock[] = [];
      for (const b of incoming) {
        if (seenRef.current.has(b.block_number)) continue;
        seenRef.current.add(b.block_number);
        fresh.push(toFeedBlock(b));
        if (isNew) {
          try {
            const v = BigInt(b.burned.total);
            deltaRef.current += v;
            setSessionNavax((s) => s + v);
          } catch { /* ignore */ }
        }
      }
      if (fresh.length === 0) return;
      // Keep the seen-set from growing unbounded.
      if (seenRef.current.size > 4000) {
        seenRef.current = new Set([...seenRef.current].slice(-2000));
      }
      setBlocks((prev) => fresh.concat(prev).sort((a, b) => b.block_number - a.block_number).slice(0, FEED_CAP));
      if (isNew) {
        setLastBlock(fresh[fresh.length - 1]);
        if (seedRef.current != null) setTotalNavax(seedRef.current + deltaRef.current);
      }
    };

    const connect = () => {
      ws = new WebSocket(WS_URL);
      ws.onopen = () => { setConnected(true); attempt = 0; };
      ws.onmessage = (ev) => {
        let msg: WsMessage;
        try { msg = JSON.parse(ev.data as string); } catch { return; }
        if (msg.type === 'initial') ingest(msg.data, false);
        else if (msg.type === 'new_block') ingest([msg.data], true);
      };
      ws.onclose = () => {
        setConnected(false);
        if (stopped) return;
        const delay = Math.min(1000 * 2 ** attempt, 15000);
        attempt += 1;
        retryTimer = setTimeout(connect, delay);
      };
      ws.onerror = () => { ws?.close(); };
    };

    connect();
    return () => {
      stopped = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (ws) { ws.onclose = null; ws.close(); }
    };
  }, []);

  return { blocks, totalNavax, sessionNavax, connected, lastBlock };
}

// --- ember particle canvas -------------------------------------------------
interface Ember { x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; bucket: number; }

// Pre-rendered glow sprites, one per hue bucket. Baking the soft glow into an
// offscreen canvas once lets the loop draw each ember with a single drawImage
// instead of a per-frame shadowBlur + radial gradient (both very expensive).
const SPRITE_SIZE = 32;
const HUE_MIN = 12;
const HUE_SPAN = 32;
const HUE_BUCKETS = 8;
let emberSprites: HTMLCanvasElement[] | null = null;
function getEmberSprites(): HTMLCanvasElement[] {
  if (emberSprites) return emberSprites;
  emberSprites = Array.from({ length: HUE_BUCKETS }, (_, i) => {
    const hue = HUE_MIN + (HUE_SPAN * i) / (HUE_BUCKETS - 1);
    const c = document.createElement('canvas');
    c.width = c.height = SPRITE_SIZE;
    const g = c.getContext('2d')!;
    const r = SPRITE_SIZE / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, `hsla(${hue}, 100%, 65%, 1)`);
    grad.addColorStop(0.4, `hsla(${hue}, 100%, 55%, 0.55)`);
    grad.addColorStop(1, `hsla(${hue}, 100%, 50%, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, SPRITE_SIZE, SPRITE_SIZE);
    return c;
  });
  return emberSprites;
}

function EmberCanvas({ burst, reduced }: { burst: FeedBlock | null; reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const embers = useRef<Ember[]>([]);
  const size = useRef({ w: 0, h: 0, dpr: 1 });

  const spawn = (n: number) => {
    const { w, h } = size.current;
    if (!w) return;
    for (let i = 0; i < n; i++) {
      const max = 1400 + Math.random() * 1600;
      embers.current.push({
        x: w * (0.15 + Math.random() * 0.7),
        y: h + Math.random() * 20,
        vx: (Math.random() - 0.5) * 0.25,
        vy: -(0.25 + Math.random() * 0.7),
        life: 0,
        max,
        size: 1 + Math.random() * 2.5,
        bucket: Math.floor(Math.random() * HUE_BUCKETS),
      });
    }
    if (embers.current.length > 240) embers.current = embers.current.slice(-240);
  };

  // Burst on each new block, sized by burn magnitude (log scale — burns are tiny).
  useEffect(() => {
    if (reduced || !burst) return;
    const n = 6 + Math.min(34, Math.round(Math.log10(burst.navaxNum + 10) * 5));
    spawn(n);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [burst?.block_number, reduced]);

  useEffect(() => {
    if (reduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sprites = getEmberSprites();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      size.current = { w: rect.width, h: rect.height, dpr };
      canvas.width = Math.floor(rect.width * dpr);
      canvas.height = Math.floor(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let raf = 0;
    let running = false;
    let last = performance.now();
    let spawnAcc = 0;
    const loop = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      const { w, h } = size.current;
      ctx.clearRect(0, 0, w, h);
      // Gentle baseline embers so it always smolders.
      spawnAcc += dt;
      if (spawnAcc > 140) { spawnAcc = 0; spawn(1); }
      // Additive glow only reads on the dark stage; on light it would wash out to white.
      ctx.globalCompositeOperation = document.documentElement.classList.contains('dark') ? 'lighter' : 'source-over';
      const arr = embers.current;
      for (let i = arr.length - 1; i >= 0; i--) {
        const e = arr[i];
        e.life += dt;
        if (e.life >= e.max || e.y < -10) { arr.splice(i, 1); continue; }
        const t = e.life / e.max;
        e.vy -= 0.0006 * dt; // buoyancy
        e.x += e.vx * dt * 0.06;
        e.y += e.vy * dt * 0.06;
        ctx.globalAlpha = (1 - t) * 0.85;
        const d = e.size * (1 + t * 0.6) * 6; // glow diameter
        ctx.drawImage(sprites[e.bucket], e.x - d / 2, e.y - d / 2, d, d);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(loop);
    };

    // Only burn CPU while the hero is on-screen and the tab is visible.
    const startLoop = () => { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); };
    const stopLoop = () => { running = false; cancelAnimationFrame(raf); };
    const sync = (onScreen: boolean) => {
      if (onScreen && !document.hidden) startLoop();
      else stopLoop();
    };

    let visible = true;
    const io = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(visible); }, { threshold: 0 });
    io.observe(canvas);
    const onVisibility = () => sync(visible);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      stopLoop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [reduced]);

  if (reduced) return null;
  return <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden />;
}

// --- big counter -----------------------------------------------------------
function BurnCounter({ avax, reduced }: { avax: number; reduced: boolean }) {
  const v = useTween(avax, 900, reduced);
  const intPart = Math.floor(v).toLocaleString('en-US');
  const frac = (v - Math.floor(v)).toFixed(6).slice(1); // ".520617"
  return (
    <div className="flex items-baseline justify-center leading-none">
      <span
        className="num text-5xl sm:text-7xl lg:text-8xl font-medium bg-gradient-to-b from-orange-400 via-orange-500 to-orange-700 dark:from-orange-200 dark:via-orange-400 dark:to-orange-600 bg-clip-text text-transparent"
      >
        {intPart}
      </span>
      <span className="num text-xl sm:text-3xl lg:text-4xl text-orange-600/70 dark:text-orange-400/70 ml-0.5">{frac}</span>
    </div>
  );
}

// --- live feed -------------------------------------------------------------
function timeAgo(tsMs: number, now: number): string {
  const s = Math.max(0, Math.floor((now - tsMs) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  return `${Math.floor(s / 3600)}h ago`;
}

// memo: with the clock isolated to LiveFeed, a per-second tick only re-renders
// rows whose `now` bucket actually changed the label (props are otherwise stable).
const BlockRow = memo(function BlockRow({
  block,
  now,
  reduced,
  isNewest,
  maxAvax,
}: {
  block: FeedBlock;
  now: number;
  reduced: boolean;
  isNewest: boolean;
  maxAvax: number;
}) {
  const pct = maxAvax > 0 ? Math.max(1, (block.avax / maxAvax) * 100) : 0;
  return (
    <tr
      className="h-10 border-b border-border/50"
      style={!reduced && isNewest ? { animation: 'burnIgnite 900ms ease-out' } : undefined}
    >
      <td className="num text-[12px] text-foreground">{block.block_number.toLocaleString('en-US')}</td>
      <td className="num text-[12px] text-muted-foreground">{timeAgo(block.tsMs, now)}</td>
      <td className="num text-[12px] text-muted-foreground text-right">{block.tx_count}</td>
      <td className="text-right">
        <span className="inline-flex items-center justify-end gap-2.5">
          <span aria-hidden className="hidden sm:block w-24 h-[3px] rounded-sm bg-muted/60 overflow-hidden">
            <span className="block h-full rounded-sm bg-orange-400/80" style={{ width: `${pct}%` }} />
          </span>
          <span className="num text-[12px] text-foreground w-28 inline-block">{block.avax.toFixed(8)}</span>
        </span>
      </td>
    </tr>
  );
});

// Owns the 1s clock so the "Xs ago" labels stay live without re-rendering the
// hero, counter, ember canvas or stat cards every second.
function LiveFeed({ blocks, reduced, connected }: { blocks: FeedBlock[]; reduced: boolean; connected: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const shown = blocks.slice(0, FEED_VISIBLE);
  const maxAvax = shown.reduce((m, b) => Math.max(m, b.avax), 0);

  // Oldest first, for the trend line over every block still in the buffer.
  const trail = blocks.map((b) => b.avax).reverse();
  return (
    <Card
      title="Live C-Chain block burns"
      sub={`The last ${FEED_VISIBLE} blocks as they land; the line shows the last ${blocks.length || FEED_CAP}.`}
      aside={
        <span className="inline-flex items-center gap-2 text-[11px] text-muted-foreground shrink-0">
          <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-up' : 'bg-amber-500'} ${connected && !reduced ? 'animate-pulse' : ''}`} />
          {connected ? 'Live' : 'Reconnecting'}
        </span>
      }
    >
      <div className="px-4 sm:px-5 pb-3">
        <div className="h-10">{trail.length > 1 && <Sparkline data={trail} width={600} height={40} color={BASE} fill className="w-full h-10" />}</div>
      </div>
      <div className="px-4 sm:px-5 pb-2">
      <table className="w-full text-[12px] border-t border-border">
        <thead>
          <tr className="h-9 border-b border-border text-[11px] font-medium text-muted-foreground">
            <th className="text-left font-medium">Block</th>
            <th className="text-left font-medium">Age</th>
            <th className="text-right font-medium">Txs</th>
            <th className="text-right font-medium">Burned, AVAX</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0
            ? Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} className="h-10 border-b border-border/50">
                  <td><div className="h-3 w-24 rounded bg-muted animate-pulse" /></td>
                  <td><div className="h-3 w-12 rounded bg-muted animate-pulse" /></td>
                  <td className="text-right"><div className="ml-auto h-3 w-8 rounded bg-muted animate-pulse" /></td>
                  <td className="text-right"><div className="ml-auto h-3 w-28 rounded bg-muted animate-pulse" /></td>
                </tr>
              ))
            : shown.map((b, i) => (
                <BlockRow key={b.block_number} block={b} now={now} reduced={reduced} isNewest={i === 0} maxAvax={maxAvax} />
              ))}
        </tbody>
      </table>
      </div>
    </Card>
  );
}

// --- context: totals over days and months -----------------------------------
function compact(v: number): string {
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '');
  const a = Math.abs(v);
  if (a >= 1e9) return `${trim(v / 1e9)}B`;
  if (a >= 1e6) return `${trim(v / 1e6)}M`;
  if (a >= 1e3) return `${trim(v / 1e3)}K`;
  if (a > 0 && a < 1) return v.toFixed(2);
  return a >= 100 ? v.toFixed(0) : trim(v);
}

/** One period's burn across the network, in AVAX. */
interface BurnRow {
  /** UTC date the period starts, date only so every time zone shows the same day. */
  period: string;
  total: number;
  /** The two parts of C-Chain transaction fees. */
  base: number;
  tip: number;
  /** Everything else: the four sources below, together. */
  other: number;
  l1: number;
  io: number;
  p: number;
  /** null until the X-Chain's history is counted. */
  x: number | null;
}
interface BurnRows {
  rows: BurnRow[];
  /** Last complete UTC day counted, e.g. 2026-12-29. */
  through: string;
}
const DAY_MS = 86_400_000;
const dayOf = (iso: string) => iso.slice(0, 10);
const sumOf = (rows: BurnRow[], pick: (r: BurnRow) => number) => rows.reduce((s, r) => s + pick(r), 0);

// The network series has every source but not the base fee and tip split, which
// only the C-Chain series has, so the two are joined by period. The C-Chain
// series leaves out the current week or month; its days fill that in.
async function loadBurnRows(granularity: 'day' | 'week' | 'month', limit: number): Promise<BurnRows | null> {
  const yesterday = new Date(Date.now() - DAY_MS);
  const [net, tx, recent] = await Promise.all([
    getNetworkBurnSeries(granularity, limit),
    getEvmFeesBurnedSpan(
      43114,
      granularity,
      granularity === 'day' ? new Date(yesterday.getTime() - limit * DAY_MS) : new Date('2020-09-01T00:00:00Z'),
      yesterday,
    ),
    granularity === 'day' ? Promise.resolve([]) : getEvmFeesBurned(43114, { granularity: 'day', limit: 60 }).then((r) => r?.series ?? null),
  ]);
  if (!net || !tx || !recent) return null;
  const tips = new Map(tx.map((p) => [dayOf(p.period), nAvaxToAvax(p.priority_fee_burned)]));
  const through = dayOf(net.through);
  const newest = net.series.length - 1;
  const rows = net.series.map((p, i): BurnRow => {
    const key = dayOf(p.period);
    const src = p.by_source;
    const total = nAvaxToAvax(p.total_burned);
    const txFees = nAvaxToAvax(src.c_chain_tx_fees);
    // Only the newest period can be unfinished, so only it falls back to its days.
    const soFar = i === newest ? recent.filter((d) => dayOf(d.period) >= key && dayOf(d.period) <= through) : [];
    const tip = Math.min(txFees, tips.get(key) ?? soFar.reduce((s, d) => s + nAvaxToAvax(d.priority_fee_burned), 0));
    return {
      period: key,
      total,
      base: Math.max(0, txFees - tip),
      tip,
      other: Math.max(0, total - txFees),
      l1: nAvaxToAvax(src.l1_validator_fees),
      io: nAvaxToAvax(src.c_chain_import_export_fees),
      p: nAvaxToAvax(src.p_chain_tx_fees),
      x: src.x_chain_tx_fees == null ? null : nAvaxToAvax(src.x_chain_tx_fees),
    };
  });
  return { rows, through };
}
/** Whether a month's row stops before the month does. */
const monthIsPartial = (r: BurnRow, through: string) => {
  const d = parseISO(r.period);
  return through < format(new Date(d.getFullYear(), d.getMonth() + 1, 0), 'yyyy-MM-dd');
};

interface BurnFacts {
  /** C-Chain transaction fees only: no other source is counted by the hour. */
  last24h: number | null;
  latestDay: number | null;
  last30d: number | null;
  prior30d: number | null;
  busiestMonth: BurnRow | null;
  /** Total AVAX supply, for the share already burned. */
  supplyAvax: number | null;
  price: number | null;
  /** Last complete UTC day in `days` and `months`. */
  through: string | null;
  /** Oldest first: the C-Chain's last 24 hours, then 60 days and every month across the network. */
  hours: FeeBurnPoint[];
  days: BurnRow[];
  months: BurnRow[];
  /** The network series couldn't be loaded. */
  failed: boolean;
}

// Loaded once: the rolling totals, the busiest month, supply and price.
function useBurnFacts(): BurnFacts {
  const [facts, setFacts] = useState<BurnFacts>({
    last24h: null,
    latestDay: null,
    last30d: null,
    prior30d: null,
    busiestMonth: null,
    supplyAvax: null,
    price: null,
    through: null,
    hours: [],
    days: [],
    months: [],
    failed: false,
  });
  useEffect(() => {
    let alive = true;
    Promise.all([
      getEvmFeesBurned(43114, { granularity: 'hour', limit: 24 }),
      loadBurnRows('day', 60),
      loadBurnRows('month', 1000),
      getStakingSummary(),
      getTreasuries(),
    ]).then(([hours, daily, monthly, staking, treasuries]) => {
      if (!alive) return;
      const d = daily?.rows ?? [];
      const months = monthly?.rows ?? [];
      setFacts({
        last24h: hours?.series.length ? hours.series.reduce((s, p) => s + nAvaxToAvax(p.total_burned), 0) : null,
        latestDay: d.length ? d[d.length - 1].total : null,
        last30d: d.length >= 30 ? sumOf(d.slice(-30), (r) => r.total) : null,
        prior30d: d.length >= 60 ? sumOf(d.slice(-60, -30), (r) => r.total) : null,
        busiestMonth: months.reduce<BurnRow | null>((m, r) => (!m || r.total > m.total ? r : m), null),
        supplyAvax: staking ? nAvaxToAvax(staking.total_supply) : null,
        price: treasuries?.totals.avax_price_usd ?? null,
        through: monthly?.through ?? daily?.through ?? null,
        hours: hours?.series ?? [],
        days: d,
        months,
        failed: !daily || !monthly,
      });
    });
    return () => {
      alive = false;
    };
  }, []);
  return facts;
}

const BURN_RANGES = [
  { value: '30', label: '30d' },
  { value: '90', label: '90d' },
  { value: '365', label: '1y' },
  { value: 'all', label: 'All' },
] as const;
type BurnRange = (typeof BURN_RANGES)[number]['value'];
// Base fee and priority tip, the two parts of every C-Chain transaction fee.
const PARTS = [
  { key: 'base', label: 'C-Chain base fee', color: '#d95926' },
  { key: 'tip', label: 'C-Chain priority tip', color: '#d4a017' },
] as const;
// Everything that isn't a C-Chain transaction fee: under 1% of the total, so it gets a view of its own.
const OTHER_COLOR = '#3987e5';
const OTHER_SOURCES = [
  { key: 'l1', label: 'L1 validator fees', color: '#3987e5' },
  { key: 'io', label: 'C-Chain imports and exports', color: '#199e70' },
  { key: 'p', label: 'P-Chain transactions', color: '#9085e9' },
  { key: 'x', label: 'X-Chain transactions', color: '#d55181' },
] as const;
const BURN_VIEWS = [
  { value: 'all', label: 'All burned' },
  { value: 'other', label: 'Other sources' },
] as const;
type BurnView = (typeof BURN_VIEWS)[number]['value'];
const VIEW_PARTS = {
  all: [...PARTS, { key: 'other', label: 'Other sources', color: OTHER_COLOR }],
  other: OTHER_SOURCES,
} as const;
const HM = { top: 10, right: 8, bottom: 24, left: 48 };

// Burned per day: everything together, or only what isn't a C-Chain transaction
// fee, which is too small to see beside it. All history comes as weeks, where
// daily bars would be thinner than a pixel.
function BurnHistory() {
  const [range, setRange] = useState<BurnRange>('90');
  const [view, setView] = useState<BurnView>('all');
  const [data, setData] = useState<({ range: BurnRange } & BurnRows) | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [hover, setHover] = useState<number | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(0);
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    let alive = true;
    setState('loading');
    const load = range === 'all' ? loadBurnRows('week', 5000) : loadBurnRows('day', Number(range));
    load.then((loaded) => {
      if (!alive) return;
      // On failure, drop the old range too, so the chart never shows data the control no longer describes.
      setData(loaded ? { range, ...loaded } : null);
      setState(loaded ? 'ready' : 'error');
    });
    return () => {
      alive = false;
    };
  }, [range]);

  const weekly = data?.range === 'all';
  const points = useMemo(() => data?.rows ?? [], [data]);
  // A source with nothing counted yet is left out rather than drawn as zero.
  const parts = VIEW_PARTS[view].filter((part) => part.key !== 'x' || points.some((p) => p.x != null));
  const valueOf = (p: BurnRow) => (view === 'all' ? p.total : p.other);
  const H = 240;
  const geom = useMemo(() => {
    if (!points.length || !W) return null;
    const peak = Math.max(...points.map((p) => (view === 'all' ? p.total : p.other)), 1);
    const raw = peak / 4;
    const mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const tick = ([1, 2, 2.5, 5, 10].find((k) => k * mag >= raw) ?? 10) * mag;
    const maxY = Math.ceil(peak / tick) * tick;
    const ticks = Array.from({ length: Math.round(maxY / tick) + 1 }, (_, i) => i * tick);
    const slot = (W - HM.left - HM.right) / points.length;
    const barW = Math.max(1, slot * (points.length > 120 ? 0.85 : 0.7));
    const x = (i: number) => HM.left + slot * i + (slot - barW) / 2;
    const y = (v: number) => HM.top + (H - HM.top - HM.bottom) * (1 - v / maxY);
    return { x, y, slot, barW, ticks, labelEvery: Math.ceil(points.length / (W < 600 ? 4 : 8)) };
  }, [points, W, view]);
  const active = hover != null ? points[hover] : null;
  const total = sumOf(points, valueOf);
  // The newest week usually isn't over; count the complete days it holds so far.
  const throughMs = data ? Date.parse(data.through) : 0;
  const daysIn = (p: BurnRow) => Math.min(7, Math.max(1, Math.round((throughMs - Date.parse(p.period)) / DAY_MS) + 1));
  const partial = (p: BurnRow) => weekly && daysIn(p) < 7;
  const when = (p: BurnRow) =>
    weekly
      ? `Week of ${format(parseISO(p.period), 'MMM d, yyyy')}${partial(p) ? ` (partial, ${daysIn(p)} ${daysIn(p) === 1 ? 'day' : 'days'})` : ''}`
      : format(parseISO(p.period), 'EEE, MMM d, yyyy');

  return (
    <section className="rounded-md border border-border bg-card">
      <header className="flex flex-wrap items-start justify-between gap-3 px-4 sm:px-5 pt-4">
        <div>
          <h2 className="text-[14px] font-semibold text-foreground">Burned over time</h2>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {view === 'all'
              ? `AVAX burned per ${weekly ? 'week' : 'day'} across Avalanche.`
              : `AVAX burned per ${weekly ? 'week' : 'day'} outside C-Chain transaction fees, on its own scale.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl size="xs" value={view} options={BURN_VIEWS} onChange={setView} ariaLabel="Burn sources shown" />
          <SegmentedControl size="xs" value={range} options={BURN_RANGES} onChange={setRange} ariaLabel="Burn history range" />
        </div>
      </header>
      <div className={`px-4 sm:px-5 pb-5 pt-3 transition-opacity ${state === 'loading' && data ? 'opacity-50' : ''}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2 mb-2">
          <div>
            <div className="num text-[22px] leading-7 font-medium text-foreground">
              {points.length ? `${compact(active ? valueOf(active) : total)} AVAX` : '—'}
            </div>
            <div className="text-[11px] text-muted-foreground">
              {active
                ? when(active)
                : points.length
                  ? `burned ${format(parseISO(points[0].period), 'MMM d, yyyy')} to ${format(parseISO(data!.through), 'MMM d, yyyy')}${weekly ? '; bars are weeks' : ''}`
                  : state === 'error'
                    ? "Burn history couldn't be loaded. Try again in a minute."
                    : ' '}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            {parts.map((part) => (
              <span key={part.key} className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm" style={{ background: part.color }} />
                {part.label}
                {active && <span className="num text-foreground">{compact(active[part.key] ?? 0)}</span>}
              </span>
            ))}
          </div>
        </div>
        <div ref={boxRef} className="relative" style={{ height: H }}>
          {!geom ? (
            <div className={`absolute inset-0 rounded ${state === 'loading' ? 'bg-muted/50 animate-pulse' : ''}`} />
          ) : (
            <svg
              width={W}
              height={H}
              className="absolute inset-0 block"
              {...chartPointerProps<SVGSVGElement>({
                onMove: (e) => {
                  const i = Math.floor((e.clientX - e.currentTarget.getBoundingClientRect().left - HM.left) / geom.slot);
                  setHover(i >= 0 && i < points.length ? i : null);
                },
                count: points.length,
                hover,
                setHover,
              })}
              role="img"
              aria-label={`AVAX burned per ${weekly ? 'week' : 'day'}: ${parts.map((part) => part.label).join(', ')}`}
            >
              {geom.ticks.map((t) => (
                <g key={t}>
                  <line x1={HM.left} x2={W - HM.right} y1={geom.y(t)} y2={geom.y(t)} stroke="currentColor" strokeOpacity={0.08} />
                  <text x={HM.left - 8} y={geom.y(t)} textAnchor="end" dominantBaseline="middle" className="fill-muted-foreground" fontSize={10}>
                    {t === 0 ? '0' : compact(t)}
                  </text>
                </g>
              ))}
              {points.map((p, i) => {
                let run = 0;
                return (
                  <g key={p.period} opacity={(hover != null && hover !== i ? 0.45 : 1) * (partial(p) ? 0.5 : 1)}>
                    {parts.map((part) => {
                      const v = p[part.key] ?? 0;
                      if (v <= 0) return null;
                      const y0 = geom.y(run);
                      run += v;
                      return <rect key={part.key} x={geom.x(i)} y={geom.y(run)} width={geom.barW} height={Math.max(0, y0 - geom.y(run))} fill={part.color} />;
                    })}
                    {i % geom.labelEvery === 0 && (
                      <text x={geom.x(i) + geom.barW / 2} y={H - 6} textAnchor="middle" className="fill-muted-foreground" fontSize={10}>
                        {format(parseISO(p.period), points.length > 120 ? 'MMM yyyy' : 'MMM d')}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>
    </section>
  );
}

const BASE = PARTS[0].color;
const TIP = PARTS[1].color;
const pctOf = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);

function Card({ title, sub, aside, children }: { title: string; sub?: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-md border border-border bg-card">
      <header className="px-4 sm:px-5 pt-4 pb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[14px] font-semibold text-foreground">{title}</h2>
          {sub && <p className="text-[11px] text-muted-foreground mt-0.5">{sub}</p>}
        </div>
        {aside}
      </header>
      {children}
    </section>
  );
}

const Pending = ({ rows = 3 }: { rows?: number }) => (
  <div className="px-4 sm:px-5 pb-5 space-y-2">{Array.from({ length: rows }, (_, i) => <div key={i} className="h-8 rounded bg-muted/50 animate-pulse" />)}</div>
);

const LoadFailed = () => <p className="px-4 sm:px-5 pb-5 text-[12px] text-muted-foreground">This couldn't be loaded. Try again in a minute.</p>;

/** One bar split into base fee and priority tip. */
function SplitBar({ base, tip, label }: { base: number; tip: number; label: string }) {
  const b = pctOf(base, base + tip);
  return (
    <div>
      <div className="flex items-baseline justify-between text-[11px] text-muted-foreground">
        <span>{label}</span>
        <span className="num">
          <span className="text-foreground">{b.toFixed(0)}%</span> base, <span className="text-foreground">{(100 - b).toFixed(0)}%</span> tip
        </span>
      </div>
      <div className="mt-1.5 flex h-3 rounded-sm overflow-hidden gap-px bg-muted" role="img" aria-label={`${label}: ${b.toFixed(0)}% base fee, ${(100 - b).toFixed(0)}% priority tip`}>
        <div style={{ width: `${b}%`, background: BASE }} />
        <div style={{ width: `${100 - b}%`, background: TIP }} />
      </div>
    </div>
  );
}

/** The two parts of C-Chain transaction fees, all time against the last 30 days. */
function FeeSplit({ facts }: { facts: BurnFacts }) {
  const recent = facts.days.slice(-30);
  const base30 = sumOf(recent, (r) => r.base);
  const tip30 = sumOf(recent, (r) => r.tip);
  const tipShare30 = pctOf(tip30, base30 + tip30);
  const all = facts.months.length ? { base: sumOf(facts.months, (r) => r.base), tip: sumOf(facts.months, (r) => r.tip) } : null;
  return (
    <Card title="C-Chain base fee and priority tip" sub="Both parts of every C-Chain transaction fee are burned">
      {!all || !recent.length ? (
        facts.failed ? <LoadFailed /> : <Pending />
      ) : (
        <div className="px-4 sm:px-5 pb-4 space-y-4">
          <p className="text-[12px] text-muted-foreground">
            <span className="num text-[22px] leading-7 font-medium text-foreground mr-1.5">{tipShare30.toFixed(0)}%</span>
            of the last 30 days came from tips, against {pctOf(all.tip, all.base + all.tip).toFixed(0)}% all time
          </p>
          <SplitBar label="All time" base={all.base} tip={all.tip} />
          <SplitBar label="Last 30 days" base={base30} tip={tip30} />
          <ul className="space-y-2 pt-1">
            {PARTS.map((part) => (
              <li key={part.key} className="flex items-center gap-3 text-[12px]">
                <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: part.color }} aria-hidden />
                <span className="text-foreground flex-1">{part.label}</span>
                <Sparkline data={recent.map((r) => r[part.key])} width={72} height={18} color={part.color} fill />
                <span className="num w-20 text-right text-foreground">{compact(part.key === 'base' ? base30 : tip30)} AVAX</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted-foreground">Lines and amounts cover the last 30 days.</p>
        </div>
      )}
    </Card>
  );
}

/** Every source of burned AVAX, all time and lately. */
function BySource({ facts }: { facts: BurnFacts }) {
  const recent = facts.days.slice(-30);
  const all = sumOf(facts.months, (r) => r.total);
  const sources = [
    { label: 'C-Chain transactions', color: BASE, pick: (r: BurnRow): number | null => r.base + r.tip },
    ...OTHER_SOURCES.map((o) => ({ label: o.label, color: o.color, pick: (r: BurnRow): number | null => r[o.key] })),
  ];
  const full = facts.through ? facts.months.filter((r) => !monthIsPartial(r, facts.through!)) : [];
  const share = (v: number) => {
    const s = pctOf(v, all);
    return s > 0 && s < 0.01 ? '<0.01%' : `${s.toFixed(2)}%`;
  };
  return (
    <Card title="By source" sub={facts.through ? `All AVAX burned through ${format(parseISO(facts.through), 'MMM d, yyyy')}` : 'All AVAX burned'}>
      {!facts.months.length || !recent.length ? (
        facts.failed ? <LoadFailed /> : <Pending rows={5} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-y border-border text-[11px] text-muted-foreground whitespace-nowrap">
                <th className="text-left font-normal px-4 sm:px-5 py-2">Source</th>
                <th className="text-left font-normal px-3 py-2 hidden sm:table-cell">Last 12 months</th>
                <th className="text-right font-normal px-3 py-2">30d, AVAX</th>
                <th className="text-right font-normal px-3 py-2">All time, AVAX</th>
                <th className="text-right font-normal px-4 sm:px-5 py-2 hidden sm:table-cell">Of all burned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {sources.map((src) => {
                const counted = facts.months.some((r) => src.pick(r) != null);
                const sum = (rows: BurnRow[]) => sumOf(rows, (r) => src.pick(r) ?? 0);
                return (
                  <tr key={src.label}>
                    <td className="px-4 sm:px-5 py-2.5 text-foreground">
                      <span className="inline-flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ background: src.color }} aria-hidden />
                        {src.label}
                      </span>
                    </td>
                    {counted ? (
                      <>
                        <td className="px-3 py-2.5 hidden sm:table-cell">
                          <Sparkline data={full.slice(-12).map((r) => src.pick(r) ?? 0)} width={96} height={20} color={src.color} fill />
                        </td>
                        <td className="num text-right px-3 py-2.5 text-foreground">{compact(sum(recent))}</td>
                        <td className="num text-right px-3 py-2.5 text-foreground">{compact(sum(facts.months))}</td>
                        <td className="num text-right px-4 sm:px-5 py-2.5 text-muted-foreground hidden sm:table-cell">{share(sum(facts.months))}</td>
                      </>
                    ) : (
                      <>
                        <td className="hidden sm:table-cell" />
                        <td colSpan={2} className="text-right px-3 py-2.5 text-muted-foreground">Not counted yet</td>
                        <td className="hidden sm:table-cell" />
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

/** Calendar years from the monthly series, each with its months as a line. */
function ByYear({ facts }: { facts: BurnFacts }) {
  const years = useMemo(() => {
    const out = new Map<string, { base: number; tip: number; other: number; total: number; months: number[] }>();
    for (const r of facts.months) {
      const y = r.period.slice(0, 4);
      const e = out.get(y) ?? { base: 0, tip: 0, other: 0, total: 0, months: [] };
      e.base += r.base;
      e.tip += r.tip;
      e.other += r.other;
      e.total += r.total;
      // A month still running would end the line on a false drop.
      if (!facts.through || !monthIsPartial(r, facts.through)) e.months.push(r.total);
      out.set(y, e);
    }
    return [...out].map(([year, v]) => ({ year, ...v })).reverse();
  }, [facts.months, facts.through]);
  const first = facts.months[0]?.period;
  const lastRow = facts.months[facts.months.length - 1];
  const last = lastRow?.period;
  const max = Math.max(1, ...years.map((y) => y.total));
  const all = years.reduce((s, y) => s + y.total, 0);
  const span = (year: string) => {
    const f = first?.startsWith(year) ? format(parseISO(first), 'MMM') : 'Jan';
    // The running year says how far it goes, even in December.
    if (last?.startsWith(year) && facts.through && monthIsPartial(lastRow, facts.through)) {
      const end = format(parseISO(facts.through), 'MMM d');
      return f === 'Jan' ? `to ${end}` : `${f} to ${end}`;
    }
    const l = last?.startsWith(year) ? format(parseISO(last), 'MMM') : 'Dec';
    return f === 'Jan' && l === 'Dec' ? null : f === l ? f : `${f} to ${l}`;
  };
  return (
    <Card title="By year" sub={facts.through ? `All sources, through ${format(parseISO(facts.through), 'MMM d, yyyy')}` : 'All sources'}>
      {!years.length ? (
        facts.failed ? <LoadFailed /> : <Pending rows={5} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[12px] whitespace-nowrap">
            <thead>
              <tr className="border-y border-border text-[11px] text-muted-foreground">
                <th className="text-left font-normal px-4 sm:px-5 py-2">Year</th>
                <th className="text-right font-normal px-3 py-2">Burned, AVAX</th>
                <th className="text-left font-normal px-3 py-2 w-[34%] hidden md:table-cell">Base fee, tip and other</th>
                <th className="text-left font-normal px-3 py-2 hidden sm:table-cell">By month</th>
                <th className="text-right font-normal px-4 sm:px-5 py-2">Of all burned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {years.map((y) => (
                <tr key={y.year}>
                  <td className="px-4 sm:px-5 py-2.5">
                    <span className="num text-[13px] font-medium text-foreground">{y.year}</span>
                    {span(y.year) && <span className="ml-2 text-[11px] text-muted-foreground">{span(y.year)}</span>}
                  </td>
                  <td className="num text-right px-3 py-2.5 text-foreground">{compact(y.total)}</td>
                  <td className="px-3 py-2.5 hidden md:table-cell">
                    {/* Length is the year's total against the biggest year; the split is base fee, tip, then other sources. */}
                    <div className="h-1.5 rounded-sm bg-muted overflow-hidden">
                      <div className="h-full flex" style={{ width: `${(y.total / max) * 100}%` }}>
                        <div style={{ width: `${pctOf(y.base, y.total)}%`, background: BASE }} />
                        <div style={{ width: `${pctOf(y.tip, y.total)}%`, background: TIP }} />
                        <div style={{ width: `${pctOf(y.other, y.total)}%`, background: OTHER_COLOR }} />
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 hidden sm:table-cell">
                    <Sparkline data={y.months} width={96} height={20} color={BASE} fill />
                  </td>
                  <td className="num text-right px-4 sm:px-5 py-2.5 text-muted-foreground">{pctOf(y.total, all).toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function BusiestMonths({ facts }: { facts: BurnFacts }) {
  const top = [...facts.months].sort((a, b) => b.total - a.total).slice(0, 6);
  const max = top.length ? top[0].total : 1;
  return (
    <Card title="Busiest months" sub="Most AVAX burned in a calendar month, all sources">
      {!top.length ? (
        facts.failed ? <LoadFailed /> : <Pending />
      ) : (
        <ol className="px-4 sm:px-5 pb-4 space-y-2.5">
          {top.map((p) => {
            const v = p.total;
            return (
              <li key={p.period} className="text-[12px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-foreground">{format(parseISO(p.period), 'MMMM yyyy')}{facts.through && monthIsPartial(p, facts.through) ? ' so far' : ''}</span>
                  <span className="num text-foreground">{compact(v)} AVAX</span>
                </div>
                <div className="mt-1 h-1.5 rounded-sm bg-muted overflow-hidden">
                  <div className="h-full rounded-sm" style={{ width: `${(v / max) * 100}%`, background: BASE }} />
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </Card>
  );
}

/** The last 24 hours, hour by hour, with the busiest hour named. */
function LastDay({ facts }: { facts: BurnFacts }) {
  const hours = facts.hours;
  const values = hours.map((p) => nAvaxToAvax(p.total_burned));
  const peakIdx = values.reduce((m, v, i) => (v > values[m] ? i : m), 0);
  const peak = hours[peakIdx];
  return (
    <Card title="C-Chain, last 24 hours" sub="Transaction fees burned each hour, UTC">
      {!hours.length ? (
        <Pending rows={2} />
      ) : (
        <div className="px-4 sm:px-5 pb-4">
          <div className="num text-[22px] leading-7 font-medium text-foreground">{facts.last24h != null ? `${compact(facts.last24h)} AVAX` : '—'}</div>
          <div className="text-[11px] text-muted-foreground">
            {facts.last24h != null && facts.price != null ? `about $${compact(facts.last24h * facts.price)}, ` : ''}
            {(facts.last24h ?? 0) > 0 ? `${compact((facts.last24h ?? 0) / 24)} AVAX an hour on average` : ''}
          </div>
          <div className="mt-3 h-16">
            <Sparkline data={values} width={300} height={64} color={BASE} fill className="w-full h-16" />
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-muted-foreground num">
            <span>{format(parseISO(hours[0].period), 'HH:mm')}</span>
            <span>{format(parseISO(hours[hours.length - 1].period), 'HH:mm')}</span>
          </div>
          {peak && (
            <p className="mt-3 text-[12px] text-muted-foreground">
              Busiest hour: <span className="num text-foreground">{format(parseISO(peak.period), 'HH:mm')}</span>, with{' '}
              <span className="num text-foreground">{compact(values[peakIdx])} AVAX</span>
            </p>
          )}
        </div>
      )}
    </Card>
  );
}

// --- page ------------------------------------------------------------------
export function Burn() {
  const reduced = usePrefersReducedMotion();
  const { blocks, totalNavax, connected, lastBlock } = useBurnStream();
  const sound = useFireplaceSound();
  const facts = useBurnFacts();

  const totalAvax = totalNavax != null ? navaxToAvax(totalNavax) : 0;

  const usdAbout = (avax: number | null) =>
    avax != null && facts.price != null ? `about $${compact(avax * facts.price)}` : 'AVAX';
  const change30d =
    facts.last30d != null && facts.prior30d ? ((facts.last30d - facts.prior30d) / facts.prior30d) * 100 : null;
  const burnedShare = facts.supplyAvax && totalAvax ? (totalAvax / facts.supplyAvax) * 100 : null;
  const stats: StatItem[] = [
    {
      label: facts.through ? `Burned, ${format(parseISO(facts.through), 'MMM d')}` : 'Burned, latest day',
      value: facts.latestDay != null ? `${compact(facts.latestDay)} AVAX` : '—',
      sub: usdAbout(facts.latestDay),
      tooltip: 'AVAX burned across Avalanche on the latest complete UTC day.',
    },
    {
      label: 'Burned, 30d',
      value: facts.last30d != null ? `${compact(facts.last30d)} AVAX` : '—',
      delta: change30d,
      deltaLabel: 'vs prior 30d',
      sub: change30d == null ? usdAbout(facts.last30d) : undefined,
      tooltip: 'AVAX burned across Avalanche over the last 30 complete UTC days, against the 30 days before.',
    },
    {
      label: 'Share of supply',
      value: burnedShare != null ? `${burnedShare.toFixed(2)}%` : '—',
      sub: 'burned so far',
      tooltip: 'All AVAX burned across Avalanche as a share of the total AVAX supply.',
    },
    {
      label: 'Busiest month',
      value: facts.busiestMonth ? format(parseISO(facts.busiestMonth.period), 'MMM yyyy') : '—',
      sub: facts.busiestMonth ? `${compact(facts.busiestMonth.total)} AVAX burned` : ' ',
      tooltip: 'The calendar month with the most AVAX burned across Avalanche.',
    },
  ];

  return (
    <div>
      <SEO {...PAGE_SEO.burn} />
      <style>{`
        @keyframes burnIgnite {
          0% { background-color: rgba(249,115,22,0.22); transform: translateY(-6px); opacity: 0; }
          40% { opacity: 1; }
          100% { background-color: transparent; transform: translateY(0); opacity: 1; }
        }
        @keyframes flameFlicker { 0%,100% { transform: scale(1) rotate(-1deg); opacity: .9 } 50% { transform: scale(1.12) rotate(1deg); opacity: 1 } }
      `}</style>

      {/* Hero: the running total fills the first screen, embers rise behind it. */}
      <section className="relative overflow-hidden border-b border-border bg-stage h-[520px] md:h-[min(calc(100vh-48px),1200px)] md:min-h-[560px]">
        <div
          className="absolute inset-x-0 bottom-0 h-2/3 pointer-events-none"
          style={{ background: 'radial-gradient(60% 100% at 50% 100%, rgba(249,115,22,0.16), transparent 70%)' }}
          aria-hidden
        />
        <EmberCanvas burst={lastBlock} reduced={reduced} />

        <div className="absolute top-3 left-4 sm:left-6 right-4 sm:right-6 z-30 flex items-center justify-between gap-3 pointer-events-none [&>*]:pointer-events-auto">
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="text-[15px] leading-6 font-semibold text-foreground shrink-0">AVAX burn</h1>
            <p className="hidden lg:block text-[12px] text-muted-foreground truncate">
              Transaction fees and the fees L1 validators pay are burned, which removes them from supply for good.
            </p>
          </div>
          <button
            type="button"
            onClick={sound.toggle}
            aria-pressed={sound.enabled}
            title={sound.enabled ? 'Mute fireplace' : 'Play fireplace sound'}
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded border border-border bg-background/70 text-[12px] text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          >
            {sound.enabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{sound.enabled ? 'Sound on' : 'Fireplace'}</span>
          </button>
        </div>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pb-16 pointer-events-none">
          <div className="inline-flex items-center gap-2 text-[13px] font-medium text-orange-700 dark:text-orange-200/90">
            <Flame className="w-4 h-4 text-orange-500 dark:text-orange-400" style={!reduced ? { animation: 'flameFlicker 1.4s ease-in-out infinite' } : undefined} />
            Total AVAX burned on Avalanche
          </div>
          <div className="mt-6 mb-3">
            {totalNavax == null ? (
              <div className="h-16 sm:h-24 w-72 sm:w-[28rem] mx-auto rounded-md bg-muted animate-pulse" />
            ) : (
              <BurnCounter avax={totalAvax} reduced={reduced} />
            )}
          </div>
          <div className="text-[12px] text-muted-foreground">AVAX</div>
          {burnedShare != null && (
            <p className="mt-4 text-[14px] sm:text-[15px] text-foreground/80 max-w-xl">
              That is <span className="num">{burnedShare.toFixed(2)}%</span> of all AVAX, removed from circulating supply
              {facts.price != null && (
                <>
                  , worth about <span className="num">${compact(totalAvax * facts.price)}</span> at today's price
                </>
              )}
              .
            </p>
          )}
          {facts.months.length > 0 && facts.months.every((r) => r.x == null) && (
            <p className="mt-2 text-[12px] text-muted-foreground">X-Chain fees aren't counted yet.</p>
          )}
          <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
            <span className={`w-1.5 h-1.5 rounded-full ${connected ? 'bg-up' : 'bg-amber-500'} ${connected && !reduced ? 'animate-pulse' : ''}`} />
            {connected ? 'Live, streaming C-Chain blocks' : 'Reconnecting'}
          </div>
        </div>

        <div className="hidden md:block absolute bottom-4 left-1/2 -translate-x-1/2 z-30 w-[min(960px,calc(100%-3rem))]">
          <StatStrip items={stats} floating />
        </div>
      </section>

      <div className="max-w-7xl 2xl:max-w-screen-2xl mx-auto px-4 sm:px-6 py-4 space-y-5">
        <div className="md:hidden">
          <StatStrip items={stats} />
        </div>
        <BurnHistory />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          <div className="lg:col-span-2 space-y-5 min-w-0">
            <BySource facts={facts} />
            <ByYear facts={facts} />
            <LiveFeed blocks={blocks} reduced={reduced} connected={connected} />
          </div>
          <div className="space-y-5 min-w-0">
            <FeeSplit facts={facts} />
            <LastDay facts={facts} />
            <BusiestMonths facts={facts} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default Burn;
