import type { SVGProps } from "react";

/** Gavel glyph used in the logo badge and the "Reveal Santa's verdict" button. */
export function GavelGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true" {...props}>
      <g transform="rotate(-40 12 12)" fill="currentColor">
        <rect x="6.2" y="3.2" width="11.6" height="5.4" rx="1.1" />
        <rect x="10.9" y="8.2" width="2.2" height="10" rx="1" />
      </g>
      <rect x="4.5" y="19.3" width="11" height="2" rx="1" fill="currentColor" />
    </svg>
  );
}

export function LogoBadge({ size = 40, tone = "dark" }: { size?: number; tone?: "dark" | "lime" }) {
  const bg = tone === "dark" ? "var(--green)" : "var(--lime)";
  const fg = tone === "dark" ? "var(--cream)" : "var(--green)";
  return (
    <span className="logo-badge" style={{ width: size, height: size, background: bg, color: fg }} aria-hidden="true">
      <GavelGlyph width={size * 0.6} height={size * 0.6} />
    </span>
  );
}

export function PawGlyph(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" {...props}>
      <g fill="currentColor">
        <ellipse cx="5.2" cy="10.2" rx="2.1" ry="2.6" transform="rotate(-18 5.2 10.2)" />
        <ellipse cx="9.3" cy="6" rx="2.2" ry="2.8" transform="rotate(-6 9.3 6)" />
        <ellipse cx="14.7" cy="6" rx="2.2" ry="2.8" transform="rotate(6 14.7 6)" />
        <ellipse cx="18.8" cy="10.2" rx="2.1" ry="2.6" transform="rotate(18 18.8 10.2)" />
        <path d="M12 11.2c-2.6 0-5.6 3.4-5.6 6 0 1.8 1.4 2.8 3 2.8 1.1 0 1.7-.5 2.6-.5s1.5.5 2.6.5c1.6 0 3-1 3-2.8 0-2.6-3-6-5.6-6z" />
      </g>
    </svg>
  );
}

/** "NORTH POLE · PET COURT" rubber-stamp seal. */
export function CourtSeal({ size = 120, className, style }: { size?: number; className?: string; style?: React.CSSProperties }) {
  const id = `seal-${size}`;
  return (
    <svg
      className={className}
      style={style}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      role="img"
      aria-label="North Pole Pet Court seal"
    >
      <defs>
        <path id={`${id}-top`} d="M 22 60 A 38 38 0 0 1 98 60" />
        <path id={`${id}-bot`} d="M 98 60 A 38 38 0 0 1 22 60" />
      </defs>
      <circle cx="60" cy="60" r="58" fill="var(--seal-fill, #FFF9E8)" />
      <circle cx="60" cy="60" r="53" fill="none" stroke="var(--red)" strokeWidth="3.2" strokeDasharray="1.1 2.1" />
      <circle cx="60" cy="60" r="49" fill="none" stroke="var(--red)" strokeWidth="1" />
      <circle cx="60" cy="60" r="25" fill="none" stroke="var(--red)" strokeWidth="1" />
      <text fill="var(--red)" fontFamily="var(--font-mono), monospace" fontSize="10.5" letterSpacing="2.2">
        <textPath href={`#${id}-top`} startOffset="50%" textAnchor="middle">NORTH POLE</textPath>
      </text>
      <text fill="var(--red)" fontFamily="var(--font-mono), monospace" fontSize="10.5" letterSpacing="2.2">
        <textPath href={`#${id}-bot`} startOffset="50%" textAnchor="middle">PET COURT</textPath>
      </text>
      <g transform="translate(48 48)" color="var(--red)">
        <PawGlyph width="24" height="24" />
      </g>
    </svg>
  );
}

type IconName =
  | "arrow-right" | "arrow-left" | "arrow-up-right" | "check" | "pencil" | "lock" | "download" | "share"
  | "copy" | "doc" | "plus" | "play" | "pause" | "globe" | "chevron-down" | "film" | "wallet" | "card"
  | "building" | "scales" | "volume" | "mute" | "replay" | "cc" | "expand" | "flag" | "x" | "clock";

export function Icon({ name, size = 20, className }: { name: IconName; size?: number; className?: string }) {
  const common = {
    width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
    "aria-hidden": true, className,
  };
  switch (name) {
    case "arrow-right": return <svg {...common}><path d="M4 12h16M14 6l6 6-6 6" /></svg>;
    case "arrow-left": return <svg {...common}><path d="M20 12H4M10 6l-6 6 6 6" /></svg>;
    case "arrow-up-right": return <svg {...common}><path d="M7 17 17 7M8 7h9v9" /></svg>;
    case "check": return <svg {...common}><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>;
    case "pencil": return <svg {...common}><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>;
    case "lock": return <svg {...common}><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2.5" /></svg>;
    case "download": return <svg {...common}><path d="M12 4v11M7 10.5 12 15.5l5-5M5 19.5h14" /></svg>;
    case "share": return <svg {...common}><path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M6 11H5v9h14v-9h-1" /></svg>;
    case "copy": return <svg {...common}><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></svg>;
    case "doc": return <svg {...common}><path d="M6 3.5h8l4 4V20.5H6z M14 3.5v4h4M9 12h6M9 15.5h6" /></svg>;
    case "plus": return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
    case "play": return <svg {...common} fill="currentColor" stroke="none"><path d="M7 4.5v15l13-7.5z" /></svg>;
    case "pause": return <svg {...common} fill="currentColor" stroke="none"><rect x="6" y="4.5" width="4" height="15" rx="1" /><rect x="14" y="4.5" width="4" height="15" rx="1" /></svg>;
    case "globe": return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.3 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.3-3.5-8.5s1-5.9 3.5-8.5z" /></svg>;
    case "chevron-down": return <svg {...common}><path d="m6 9.5 6 6 6-6" /></svg>;
    case "film": return <svg {...common}><rect x="4.5" y="3.5" width="15" height="17" rx="2" /><path d="M8.5 3.5v17M15.5 3.5v17M4.5 8h4M4.5 12h4M4.5 16h4M15.5 8h4M15.5 12h4M15.5 16h4" /></svg>;
    case "wallet": return <svg {...common}><path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" /><rect x="4" y="8" width="16" height="11" rx="2" /><path d="M16 13.5h.01" strokeWidth="2.6" /></svg>;
    case "card": return <svg {...common}><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M3.5 9.5h17M7 15h4" /></svg>;
    case "building": return <svg {...common}><path d="M3.5 9 12 4.5 20.5 9M5 9h14M6.5 9v8M10 9v8M14 9v8M17.5 9v8M4 17.5h16M3.5 20h17" /></svg>;
    case "scales": return <svg {...common}><path d="M12 4v15M7 19h10M5 7h14M5 7l-2.5 6a2.5 2.5 0 0 0 5 0zM19 7l-2.5 6a2.5 2.5 0 0 0 5 0z" /></svg>;
    case "volume": return <svg {...common}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" /></svg>;
    case "mute": return <svg {...common}><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9.5l5 5M21 9.5l-5 5" /></svg>;
    case "replay": return <svg {...common}><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4.5 4.5v4h4" /></svg>;
    case "cc": return <svg {...common}><rect x="3.5" y="5.5" width="17" height="13" rx="2.5" /><path d="M10.5 10.2a2.2 2.2 0 1 0 0 3.6M17 10.2a2.2 2.2 0 1 0 0 3.6" /></svg>;
    case "clock": return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>;
    case "expand": return <svg {...common}><path d="M4.5 9V4.5H9M15 4.5h4.5V9M19.5 15v4.5H15M9 19.5H4.5V15" /></svg>;
    case "flag": return <svg {...common}><path d="M5.5 21V4M5.5 4.5h11l-2 4 2 4h-11" /></svg>;
    case "x": return <svg {...common}><path d="M6 6l12 12M18 6 6 18" /></svg>;
  }
}
