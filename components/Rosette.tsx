/** The engraved rosette of a banknote: one wavy ring, turned a little each time. */
function ring(r: number, depth: number, petals: number): string {
  const n = petals * 14;
  let d = "";
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / n;
    const q = r * (1 + depth * Math.cos(petals * a));
    d += `${k ? "L" : "M"}${(50 + q * Math.cos(a)).toFixed(1)} ${(50 + q * Math.sin(a)).toFixed(1)}`;
  }
  return `${d}Z`;
}
const RINGS = [
  { r: 38, depth: 0.2, petals: 12, turns: 8 },
  { r: 24, depth: 0.34, petals: 12, turns: 6 },
  { r: 11, depth: 0.42, petals: 6, turns: 6 },
];

/** Drawn once per page. <Rosette /> reuses it. */
export function RosettePlate() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true" focusable="false">
      <symbol id="rosette" viewBox="0 0 100 100">
        <defs>
          {RINGS.map((x, i) => (
            <path key={i} id={`ring${i}`} d={ring(x.r, x.depth, x.petals)} />
          ))}
        </defs>
        <g fill="none" stroke="currentColor" strokeWidth=".45">
          {RINGS.flatMap((x, i) => Array.from({ length: x.turns }, (_, k) => <use key={`${i}-${k}`} href={`#ring${i}`} transform={`rotate(${((360 / x.petals / x.turns) * k).toFixed(3)} 50 50)`} />))}
        </g>
      </symbol>
    </svg>
  );
}

export function Rosette({ className = "" }: { className?: string }) {
  return (
    <svg className={`rosette ${className}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <use href="#rosette" />
    </svg>
  );
}
