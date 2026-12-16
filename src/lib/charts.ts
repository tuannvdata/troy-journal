export const RAMP = ['#161c26', '#4a3413', '#8a5a12', '#c98112', '#ffb347'] as const;

export function level(c: number): 0 | 1 | 2 | 3 | 4 {
  return c <= 0 ? 0 : c < 3 ? 1 : c < 6 ? 2 : c < 10 ? 3 : 4;
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

export function fillDays(activity: { date: string; commits: number }[], end: string, days = 371) {
  const map = new Map(activity.map(a => [a.date, a.commits]));
  const endD = new Date(end + 'T00:00:00Z');
  const out: { date: string; commits: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(endD); d.setUTCDate(d.getUTCDate() - i);
    out.push({ date: iso(d), commits: map.get(iso(d)) ?? 0 });
  }
  while (out.length && new Date(out[0].date + 'T00:00:00Z').getUTCDay() !== 0) out.shift();
  return out;
}

export type Box = { w: number; h: number; l: number; b: number; t: number; r: number };

const yOf = (v: number, max: number, box: Box) => box.h - box.b - (max > 0 ? v / max : 0) * (box.h - box.b - box.t);

export function linePath(values: number[], max: number, box: Box) {
  const span = box.w - box.l - box.r;
  const step = values.length > 1 ? span / (values.length - 1) : 0;
  const pts = values.map((v, i) => [box.l + (values.length > 1 ? i * step : span), yOf(v, max, box)] as [number, number]);
  const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x} ${y}`).join('');
  const base = box.h - box.b;
  const area = pts.length ? `${d}L${pts.at(-1)![0]} ${base}L${pts[0][0]} ${base}Z` : '';
  return { d, area, pts };
}

export function barRects(values: number[], max: number, box: Box) {
  const bw = (box.w - box.l - box.r) / Math.max(1, values.length);
  const base = box.h - box.b;
  return values.map((v, i) => {
    const y = yOf(v, max, box);
    return { x: box.l + i * bw + 1, y, w: Math.max(1, bw - 2), h: base - y };
  });
}

export function niceMax(values: number[], floor = 10) {
  return Math.max(floor, Math.ceil(Math.max(0, ...values) / 5) * 5);
}
