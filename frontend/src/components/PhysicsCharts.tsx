// Small SVG graphs for the physics panel: ρ vs T (Fig. 3.8–3.10) and V–I curves (Fig. 3.5–3.7).

type Pt = [number, number]
function Plot({ pts, mark, xLabel, yLabel, xr, yr, extra }: {
  pts: Pt[]; mark?: Pt; xLabel: string; yLabel: string; xr: [number, number]; yr: [number, number]; extra?: Pt[]
}) {
  const W = 300, H = 170, L = 38, B = 26, T = 8, R = 8
  const sx = (x: number) => L + ((x - xr[0]) / (xr[1] - xr[0])) * (W - L - R)
  const sy = (y: number) => H - B - ((y - yr[0]) / (yr[1] - yr[0])) * (H - B - T)
  const d = (ps: Pt[]) => ps.filter(p => isFinite(p[1])).map((p, i) => `${i ? 'L' : 'M'}${sx(p[0]).toFixed(1)},${sy(Math.max(yr[0], Math.min(yr[1], p[1]))).toFixed(1)}`).join(' ')
  const zeroY = yr[0] < 0 && yr[1] > 0, zeroX = xr[0] < 0 && xr[1] > 0
  return <svg viewBox={`0 0 ${W} ${H}`} className="plot">
    <rect x={L} y={T} width={W - L - R} height={H - B - T} fill="none" stroke="var(--line)" />
    {zeroY && <line x1={L} x2={W - R} y1={sy(0)} y2={sy(0)} stroke="#475569" strokeDasharray="3 3" />}
    {zeroX && <line y1={T} y2={H - B} x1={sx(0)} x2={sx(0)} stroke="#475569" strokeDasharray="3 3" />}
    {extra && <path d={d(extra)} fill="none" stroke="#64748b" strokeWidth={1.5} strokeDasharray="5 4" />}
    <path d={d(pts)} fill="none" stroke="#f5b301" strokeWidth={2.2} />
    {mark && <circle cx={sx(mark[0])} cy={sy(Math.max(yr[0], Math.min(yr[1], mark[1])))} r={5} fill="#22d3ee" stroke="#fff" />}
    <text x={(L + W - R) / 2} y={H - 6} textAnchor="middle" className="ax">{xLabel}</text>
    <text x={11} y={(T + H - B) / 2} textAnchor="middle" className="ax" transform={`rotate(-90 11 ${(T + H - B) / 2})`}>{yLabel}</text>
    <text x={L} y={H - B + 12} className="tk">{xr[0]}</text>
    <text x={W - R} y={H - B + 12} textAnchor="end" className="tk">{xr[1]}</text>
  </svg>
}

export function RhoChart({ f, T, semi }: { f: (T: number) => number; T: number; semi: boolean }) {
  const xs = Array.from({ length: 121 }, (_, i) => -200 + i * 10)
  const ref = f(20)
  const ys = xs.map(x => f(x) / ref)
  const yMax = semi ? 3 : Math.max(1.2, Math.min(9, Math.max(...ys) * 1.05))
  return <Plot pts={xs.map((x, i) => [x, ys[i]])} mark={[T, f(T) / ref]} xLabel="temperature (°C)" yLabel="ρ / ρ(20 °C)" xr={[-200, 1000]} yr={[0, yMax]} />
}

export type DeviceKind = 'resistor' | 'diode' | 'gaas'
/** Current (A) through each device for voltage V (V). */
export function deviceI(k: DeviceKind, V: number) {
  if (k === 'resistor') return V / 10
  if (k === 'diode') return V >= 0 ? Math.min(0.5, 1e-6 * (Math.exp(V / 0.052) - 1)) : -1e-6 * (1 - Math.exp(V / 0.052)) - 0.000002 * Math.max(0, -V)
  // GaAs-like: rises, falls (negative resistance), rises again (Fig. 3.7) — same I at several V
  const a = Math.abs(V), s = Math.sign(V)
  return s * (0.3 * a * Math.exp(-((a / 1.2) ** 2)) + 0.035 * a * a)
}
export function VIChart({ kind, V }: { kind: DeviceKind; V: number }) {
  const xs = Array.from({ length: 161 }, (_, i) => -3 + i * 6 / 160)
  const ys = xs.map(x => deviceI(kind, x))
  const lim = kind === 'diode' ? 0.5 : Math.max(...ys.map(Math.abs)) * 1.1
  return <Plot pts={xs.map((x, i) => [x, ys[i]])} mark={[V, deviceI(kind, V)]} xLabel="voltage V (V)" yLabel="current I (A)" xr={[-3, 3]}
    yr={[-lim, lim]} extra={kind !== 'resistor' ? xs.map(x => [x, x / 10]) : undefined} />
}
