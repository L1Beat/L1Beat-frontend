import type { ReactNode } from 'react';
import { Snowflake } from 'lucide-react';
import { toggleHolidayTheme, useHolidayTheme } from './season';
import './season.css';

// Decoration stays in the header and footer, plus one still hat on the map's
// C-Chain node. Pages are full of data, and the Overview map draws traffic as
// small moving dots that snow would imitate.
// Everything here is absolutely positioned, so nothing moves when it appears.

/** Header button, shown only in season. */
export function HolidayToggle() {
  const holiday = useHolidayTheme();
  if (holiday === 'none') return null;
  const on = holiday === 'on';
  return (
    <button
      type="button"
      onClick={toggleHolidayTheme}
      aria-pressed={on}
      aria-label="Holiday theme"
      title={on ? 'Turn off holiday theme' : 'Turn on holiday theme'}
      className={`relative tap inline-flex items-center justify-center w-7 h-7 shrink-0 rounded border border-border hover:text-foreground hover:bg-accent transition-colors ${
        on ? 'text-foreground' : 'text-muted-foreground/60'
      }`}
    >
      <Snowflake className="w-3.5 h-3.5" />
    </button>
  );
}

/** A string of lights along the header's top edge, behind its content. */
export function HolidayHeader() {
  if (useHolidayTheme() !== 'on') return null;
  return (
    <div aria-hidden className="holiday-layer">
      <svg className="absolute inset-x-0 top-0 h-3 w-full">
        {/* Shifted so the hat on the logo falls in a gap between bulbs. */}
        <defs>
          <pattern id="holiday-wire" x="-16" width="144" height="12" patternUnits="userSpaceOnUse">
            <path d="M0 0Q36 9 72 0Q108 9 144 0" className="holiday-wire" />
          </pattern>
          <pattern id="holiday-bulbs-a" x="-16" width="144" height="12" patternUnits="userSpaceOnUse">
            <Bulb x={18} color="gold" />
            <Bulb x={54} color="ice" />
            <Bulb x={108} color="pine" low />
          </pattern>
          <pattern id="holiday-bulbs-b" x="-16" width="144" height="12" patternUnits="userSpaceOnUse">
            <Bulb x={36} color="pine" low />
            <Bulb x={90} color="gold" />
            <Bulb x={126} color="ice" />
          </pattern>
        </defs>
        <rect width="100%" height="12" fill="url(#holiday-wire)" />
        <rect width="100%" height="12" fill="url(#holiday-bulbs-a)" className="holiday-twinkle" />
        <rect width="100%" height="12" fill="url(#holiday-bulbs-b)" className="holiday-twinkle holiday-twinkle--late" />
      </svg>
    </div>
  );
}

function Bulb({ x, color, low }: { x: number; color: 'gold' | 'ice' | 'pine'; low?: boolean }) {
  return <ellipse cx={x} cy={low ? 6.9 : 5.8} rx="1.7" ry="2.3" className={`holiday-${color}`} />;
}

function Hat({ className }: { className: string }) {
  return (
    <svg aria-hidden viewBox="0 0 20 16" className={`pointer-events-none absolute ${className}`}>
      <path d="M3 12C4 6 8 1.5 12.5 2c3 .3 4.7 3 5 6.5-1.5-1.6-2.7-2.2-3.8-2 .8 1.5 1.3 3.3 1.5 5.5z" fill="#e84142" />
      <rect x="1" y="11" width="16" height="4" rx="2" className="holiday-fur" />
      <circle cx="17.6" cy="9" r="2" className="holiday-fur" />
    </svg>
  );
}

/** Puts a small hat on the logo. Red is fine here: the logo is where the site already uses it. */
export function HolidayHat({ children }: { children: ReactNode }) {
  const holiday = useHolidayTheme();
  return (
    <span className="relative">
      {children}
      {holiday === 'on' && <Hat className="left-[27px] -top-[5px] h-[13px] w-[16px] -rotate-[14deg]" />}
    </span>
  );
}

/** The same hat on the map's C-Chain node, clear of the activity dot at its top right. Scales with the node. */
export function HolidayNodeHat() {
  return useHolidayTheme() === 'on' ? <Hat className="-left-[4%] -top-[31%] z-10 w-[72%] -rotate-[20deg]" /> : null;
}

/** One fir outline in the footer pulse's line style: centre, height, half width. */
function fir(x: number, h: number, w: number) {
  const right = [[1.5, 0], [1.5, 3], [w, 3], [w * 0.5, h * 0.42], [w * 0.75, h * 0.42], [w * 0.3, h * 0.72], [w * 0.5, h * 0.72]];
  const points = [...right.map(([dx, y]) => [-dx, y]), [0, h], ...right.slice().reverse()];
  return points.map(([dx, y], i) => `${i ? 'L' : 'M'}${(x + dx).toFixed(1)} ${(32 - y).toFixed(1)}`).join('');
}

const TREELINE = [fir(24, 14, 6), fir(52, 22, 9), fir(78, 12, 5), fir(116, 29, 11), fir(146, 18, 7), fir(176, 24, 9), fir(200, 13, 5)].join('');

/** Snow behind the footer links. */
export function HolidayFooterSnow() {
  if (useHolidayTheme() !== 'on') return null;
  return (
    <div aria-hidden className="holiday-layer">
      <div className="holiday-snow holiday-snow--far" />
      <div className="holiday-snow holiday-snow--near" />
    </div>
  );
}

/** A row of firs standing on the footer's last rule, in the gap already there. */
export function HolidayTreeline() {
  if (useHolidayTheme() !== 'on') return null;
  return (
    <svg aria-hidden viewBox="0 0 220 32" className="pointer-events-none absolute bottom-full right-0 h-8 w-[220px] text-muted-foreground/70" fill="none">
      <path d={TREELINE} stroke="currentColor" strokeLinejoin="round" />
      <path d="M116 0l1 2 2.2.3-1.6 1.5.4 2.2-2-1-2 1 .4-2.2-1.6-1.5 2.2-.3z" className="holiday-gold" />
      <g className="holiday-twinkle">
        <circle cx="113" cy="25" r="1.2" className="holiday-gold" />
        <circle cx="117.5" cy="14" r="1.2" className="holiday-ice" />
        <circle cx="52" cy="24" r="1.2" className="holiday-ice" />
        <circle cx="177" cy="17" r="1.2" className="holiday-gold" />
      </g>
      <g className="holiday-twinkle holiday-twinkle--late">
        <circle cx="120" cy="22" r="1.2" className="holiday-ice" />
        <circle cx="114" cy="18" r="1.2" className="holiday-gold" />
        <circle cx="53" cy="17" r="1.2" className="holiday-gold" />
        <circle cx="175" cy="24" r="1.2" className="holiday-ice" />
      </g>
    </svg>
  );
}

export function HolidayGreeting() {
  return useHolidayTheme() === 'on' ? <> · Happy holidays</> : null;
}
