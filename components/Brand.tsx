import type { CSSProperties } from "react";

/** Six traced petals around a coral core. Shapes and fills are original artwork: never recolor. */
export const petals = [
  { d: "M17 15V6l4-6 4 6v10Z", fill: "#3AAC6B" },
  { d: "m27 16 10-4 3 9-13 5Z", fill: "#FEBC4A" },
  { d: "m26 28 8 8-1 6-12-9Z", fill: "#C44681" },
  { d: "m15 28-9 12-6-6 12-11Z", fill: "#FE8126" },
  { d: "m12 20-12-5 3-7 13 7Z", fill: "#1D9EFE" },
];

export function BrandMark({ className = "" }: { className?: string }) {
  return <svg className={`brand-mark ${className}`} width="32" height="34" viewBox="0 0 40 42" fill="none" aria-hidden="true">
    {/* The petals rotate as one group around the core, so the silhouette never distorts. */}
    <g className="brand-petals">
      {petals.map((petal, index) => <path key={petal.fill} className="brand-petal" style={{ "--i": index } as CSSProperties} d={petal.d} fill={petal.fill} />)}
    </g>
    <circle className="brand-core" cx="20" cy="23" r="6" fill="#FF5543" />
  </svg>;
}

export function Brand() {
  return <span className="brand-lockup"><BrandMark /><span>4pointO</span></span>;
}
