// MIT. AirsupHQ/machine-skill @ e0bd066ac5beaf48512935de2fc0f0e55636853a / scripts/lib/png.mjs
// Copyright (c) 2026 Air Supply Technologies Inc. (Airsup). See THIRD_PARTY_NOTICES.md

export function pinkStats({ w, h, bpp, data }) {
  let pink = 0, solid = 0, n = 0
  for (let j = 0; j < 36; j++) for (let i = 0; i < 64; i++) {
    const x = Math.floor(((i + 0.5) / 64) * w), y = Math.floor(((j + 0.5) / 36) * h), o = (y * w + x) * bpp
    const r = data[o], g = data[o + 1], b = data[o + 2]
    if (r > 150 && b > 110 && g < 0.7 * Math.min(r, b)) pink++
    if (r > 231 && g < 24 && b > 231) solid++
    n++
  }
  return { pink: pink / n, solid: solid / n }
}
