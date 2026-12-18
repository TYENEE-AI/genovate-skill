// wheresryan22/anatomy kit/audit.mjs, MIT. Explicit radius only; add angular error.
export function traced(meridian, { radius = null, error = 0.02, depth = 6, angle = .1 } = {}) {
  if (!radius) throw Error("radius required");
  const out = [[meridian[0][0], meridian[0][1]]];
  for (let index = 0; index < meridian.length - 1; index++) {
    const [s0] = meridian[index];
    const [s1, r1] = meridian[index + 1];
    const along = Math.abs(s1 - s0) > 1e-9;
    const at = along ? radius : null;
    if (at) {
      const split = (a, b, level) => {
        const mid = (a + b) / 2;
        if (level >= depth) return;
        const ra = at(a);
        const rb = at(b);
        const deviation = Math.max(...[0.25, 0.5, 0.75].map((t) => Math.abs(at(a + (b - a) * t) - (ra + (rb - ra) * t))));
        const turn = Math.abs(Math.atan((at(mid)-ra)/(mid-a))-Math.atan((rb-at(mid))/(b-mid)));
        if (deviation <= error && turn <= angle) return;
        split(a, mid, level + 1);
        out.push([mid, at(mid)]);
        split(mid, b, level + 1);
      };
      split(s0, s1, 0);
    }
    out.push([s1, r1]);
  }
  return out;
}