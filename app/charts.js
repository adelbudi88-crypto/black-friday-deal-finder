// FridayFind charts: one small canvas bar chart, drawn with no library.
// It shows the average discount per category, the same numbers the list
// beside it prints, so the chart can never disagree with the text.

export function drawCategoryChart(canvas) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let bars = [];
  try {
    bars = JSON.parse(canvas.getAttribute('data-bars') || '[]');
  } catch {
    bars = [];
  }
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (bars.length === 0) return;
  const padL = 92;
  const padB = 26;
  const padT = 12;
  const rowH = (H - padT - padB) / bars.length;
  const max = 70;
  ctx.font = '12px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  bars.forEach((b, i) => {
    const y = padT + i * rowH + rowH / 2;
    const w = Math.max(2, ((b.avg / max) * (W - padL - 44)));
    ctx.fillStyle = '#111111';
    ctx.fillText(b.category, 4, y);
    ctx.fillStyle = '#FFD400';
    ctx.fillRect(padL, y - 8, w, 16);
    ctx.fillStyle = '#111111';
    ctx.fillText(b.avg + '%', padL + w + 6, y);
  });
  ctx.fillStyle = '#666666';
  ctx.fillText('Average discount by category', 4, H - 10);
}
