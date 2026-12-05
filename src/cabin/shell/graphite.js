// Tons da cabine moderna: os marrons da cabine clássica viram grafite (mesmo brilho, um pouco mais claros e frios).
// Cores saturadas (tinta vermelha, frisos laranja, telas) ficam como estão. As paredes e o teto, que os dois estilos
// compartilham, passam por este mesmo filtro, então as emendas com a frente continuam iguais.

const SATURATED = 0.72, LIFT = 1.22;

export function graphite(color) {
  const r = color >> 16 & 255, g = color >> 8 & 255, b = color & 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  if (max > 0 && (max - min) / max > SATURATED) return color;
  const light = (0.3 * r + 0.59 * g + 0.11 * b) * LIFT;
  const channel = k => Math.min(255, Math.round(light * k));
  return channel(0.97) << 16 | channel(1.01) << 8 | channel(1.1);
}

export const graphitePalette = palette => palette.map(graphite);

// Aplica o filtro num canvas já pintado (paredes e teto). Pixels transparentes ficam como estão.
export function graphiteCanvas(canvas) {
  const ctx = canvas.getContext('2d');
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height), data = image.data;
  const cache = new Map();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const color = data[i] << 16 | data[i + 1] << 8 | data[i + 2];
    let out = cache.get(color);
    if (out === undefined) cache.set(color, out = graphite(color));
    data[i] = out >> 16 & 255; data[i + 1] = out >> 8 & 255; data[i + 2] = out & 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}
