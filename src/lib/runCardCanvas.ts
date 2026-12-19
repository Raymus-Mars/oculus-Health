import type { WorkoutTelemetry } from '../types/oculus';
import type { RunCardStats } from '../data/runQuotes';

export interface RunMetricToggles {
  pace: boolean;
  time: boolean;
  hr: boolean;
  elevation: boolean;
  cadence: boolean;
  calories: boolean;
  effort: boolean;
  splits: boolean;
}

export interface RunSocialCardOptions {
  workout: WorkoutTelemetry;
  stats: RunCardStats;
  photoUrl?: string;
  coordsLabel?: string;
  showCoords: boolean;
  showGrid: boolean;
  schematicStyle: 'route' | 'elev' | 'both';
  routeColorMode: 'pace' | 'hr' | 'elev';
  quote: string;
  placement: 'Center' | 'Bottom' | 'Split';
  scrimOpacity: number; // 0.25 .. 0.85
  zoom: number; // 1.0 .. 1.8
  metrics: RunMetricToggles;
}

export interface RunReportCardOptions {
  workout: WorkoutTelemetry;
  stats: RunCardStats;
  photoUrl?: string;
  coordsLabel?: string;
  theme: 'dark' | 'light';
  includeName: boolean;
  runnerName: string;
  routeColorMode: 'pace' | 'hr' | 'elev';
  notes: string;
}

async function loadImageSafe(src: string | undefined): Promise<HTMLImageElement | null> {
  if (!src) return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  zoom = 1
) {
  const ir = img.width / Math.max(img.height, 1);
  const dr = dw / Math.max(dh, 1);
  let sw = img.width;
  let sh = img.height;
  if (ir > dr) {
    sw = img.height * dr;
  } else {
    sh = img.width / dr;
  }
  const z = Math.max(1, Math.min(2, zoom));
  sw /= z;
  sh /= z;
  const sx = (img.width - sw) / 2;
  const sy = (img.height - sh) / 2;
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 3
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

function formatRunDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Today';
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function drawOculusMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, size * 0.11);
  ctx.lineCap = 'round';
  const r = size * 0.32;
  const cx = x + size / 2;
  const cy = y + size / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  const d = size * 0.48;
  const t = size * 0.16;
  ctx.beginPath();
  ctx.moveTo(cx - d, cy - d + t); ctx.lineTo(cx - d, cy - d); ctx.lineTo(cx - d + t, cy - d);
  ctx.moveTo(cx + d - t, cy - d); ctx.lineTo(cx + d, cy - d); ctx.lineTo(cx + d, cy - d + t);
  ctx.moveTo(cx - d, cy + d - t); ctx.lineTo(cx - d, cy + d); ctx.lineTo(cx - d + t, cy + d);
  ctx.moveTo(cx + d - t, cy + d); ctx.lineTo(cx + d, cy + d); ctx.lineTo(cx + d, cy + d - t);
  ctx.stroke();
  ctx.restore();
}

function drawFallbackTopoBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#0E1216');
  grad.addColorStop(0.5, '#151B22');
  grad.addColorStop(1, '#0B0C0E');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Topographic elevation contour rings
  ctx.save();
  ctx.strokeStyle = 'rgba(45, 212, 191, 0.09)';
  ctx.lineWidth = 2;
  const cx = w * 0.52;
  const cy = h * 0.36;
  for (let i = 1; i <= 7; i++) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, i * 95, i * 62, -0.18 + i * 0.04, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(252, 76, 2, 0.08)';
  for (let i = 1; i <= 4; i++) {
    ctx.beginPath();
    ctx.ellipse(w * 0.22, h * 0.62, i * 70, i * 48, 0.3, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function getRouteGradientStops(mode: 'pace' | 'hr' | 'elev'): [string, string, string] {
  if (mode === 'hr') return ['#2DD4BF', '#FC4C02', '#EF4444'];
  if (mode === 'elev') return ['#2DD4BF', '#818CF8', '#38BDF8'];
  return ['#2DD4BF', '#FC4C02', '#F59E0B'];
}

function drawRouteSchematic(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number; elev: number }>,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  opts: {
    colorMode: 'pace' | 'hr' | 'elev';
    showGrid: boolean;
    coordsLabel?: string;
    dark?: boolean;
    lineWidth?: number;
    showFrame?: boolean;
  }
) {
  const safePts =
    points.length >= 2
      ? points
      : [
          { x: 40, y: 120, elev: 6 },
          { x: 110, y: 80, elev: 14 },
          { x: 200, y: 115, elev: 10 },
          { x: 295, y: 65, elev: 22 },
        ];

  const isDark = opts.dark !== false;
  const xs = safePts.map((p) => p.x);
  const ys = safePts.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(maxX - minX, 1);
  const spanY = Math.max(maxY - minY, 1);

  const pad = Math.min(boxW, boxH) * 0.14;
  const innerW = boxW - pad * 2;
  const innerH = boxH - pad * 2;
  const scale = Math.min(innerW / spanX, innerH / spanY);
  const offsetX = boxX + pad + (innerW - spanX * scale) / 2;
  const offsetY = boxY + pad + (innerH - spanY * scale) / 2;

  const mapPt = (p: { x: number; y: number }) => ({
    x: offsetX + (p.x - minX) * scale,
    y: offsetY + (p.y - minY) * scale,
  });

  const mapped = safePts.map(mapPt);

  ctx.save();
  if (opts.showFrame) {
    drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 28);
    ctx.fillStyle = isDark ? 'rgba(15, 15, 16, 0.42)' : '#F1F5F9';
    ctx.fill();
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.12)' : '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Subtle schematic lat/lng grid
  if (opts.showGrid) {
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 6; i++) {
      const gx = boxX + (boxW / 6) * i;
      ctx.beginPath();
      ctx.moveTo(gx, boxY + 12);
      ctx.lineTo(gx, boxY + boxH - 12);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      const gy = boxY + (boxH / 4) * i;
      ctx.beginPath();
      ctx.moveTo(boxX + 12, gy);
      ctx.lineTo(boxX + boxW - 12, gy);
      ctx.stroke();
    }
    // Compass north tick
    const nx = boxX + boxW - 44;
    const ny = boxY + 42;
    ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(15,23,42,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(nx, ny, 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '800 15px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = isDark ? '#2DD4BF' : '#0F766E';
    ctx.textAlign = 'center';
    ctx.fillText('N', nx, ny + 5);
    ctx.textAlign = 'left';
  }

  // Glowing route gradient polyline
  const [c0, c1, c2] = getRouteGradientStops(opts.colorMode);
  const grad = ctx.createLinearGradient(boxX, boxY, boxX + boxW, boxY + boxH);
  grad.addColorStop(0, c0);
  grad.addColorStop(0.55, c1);
  grad.addColorStop(1, c2);

  const tracePath = () => {
    ctx.beginPath();
    mapped.forEach((pt, idx) => {
      if (idx === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    });
  };

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft outer glow
  tracePath();
  ctx.strokeStyle = c1;
  ctx.globalAlpha = isDark ? 0.28 : 0.18;
  ctx.lineWidth = (opts.lineWidth ?? 11) * 2.2;
  ctx.stroke();

  // Dark halo for contrast over bright photos
  ctx.globalAlpha = isDark ? 0.45 : 0.0;
  ctx.strokeStyle = '#0F0F10';
  ctx.lineWidth = (opts.lineWidth ?? 11) + 6;
  tracePath();
  ctx.stroke();

  // Crisp core line
  ctx.globalAlpha = 1;
  ctx.strokeStyle = grad;
  ctx.lineWidth = opts.lineWidth ?? 11;
  tracePath();
  ctx.stroke();

  // Km marker dots every ~25% of route
  [0.25, 0.5, 0.75].forEach((ratio) => {
    const idx = Math.min(mapped.length - 1, Math.round(ratio * (mapped.length - 1)));
    const p = mapped[idx];
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.strokeStyle = '#0F0F10';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Start pin (Teal)
  const start = mapped[0];
  ctx.beginPath();
  ctx.arc(start.x, start.y, 13, 0, Math.PI * 2);
  ctx.fillStyle = '#2DD4BF';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Finish pin (Strava Orange ring)
  const end = mapped[mapped.length - 1];
  ctx.beginPath();
  ctx.arc(end.x, end.y, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#FC4C02';
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Optional GPS coordinates watermark
  if (opts.coordsLabel) {
    ctx.font = '600 20px "JetBrains Mono", "SFMono-Regular", monospace';
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.78)' : '#334155';
    ctx.fillText(opts.coordsLabel, boxX + 22, boxY + boxH - 18);
  }
  ctx.restore();
}

function drawElevationMiniChart(
  ctx: CanvasRenderingContext2D,
  points: Array<{ x: number; y: number; elev: number }>,
  boxX: number,
  boxY: number,
  boxW: number,
  boxH: number,
  dark = true
) {
  const safePts = points.length >= 2 ? points : [{ x: 0, y: 0, elev: 4 }, { x: 1, y: 0, elev: 16 }];
  const elevs = safePts.map((p) => p.elev);
  const minE = Math.min(...elevs);
  const maxE = Math.max(...elevs, minE + 4);

  const px = boxX + 18;
  const py = boxY + 26;
  const iw = boxW - 36;
  const ih = boxH - 44;

  const toX = (i: number) => px + (i / Math.max(safePts.length - 1, 1)) * iw;
  const toY = (e: number) => py + ih - ((e - minE) / Math.max(maxE - minE, 1)) * ih;

  ctx.save();
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 20);
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : '#F8FAFC';
  ctx.fill();

  const grad = ctx.createLinearGradient(0, py, 0, py + ih);
  grad.addColorStop(0, 'rgba(45, 212, 191, 0.45)');
  grad.addColorStop(1, 'rgba(45, 212, 191, 0.02)');

  ctx.beginPath();
  safePts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(toX(i), toY(p.elev));
    else ctx.lineTo(toX(i), toY(p.elev));
  });
  ctx.lineTo(toX(safePts.length - 1), py + ih);
  ctx.lineTo(px, py + ih);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.beginPath();
  safePts.forEach((p, i) => {
    if (i === 0) ctx.moveTo(toX(i), toY(p.elev));
    else ctx.lineTo(toX(i), toY(p.elev));
  });
  ctx.strokeStyle = '#2DD4BF';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.font = '700 18px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = dark ? 'rgba(255,255,255,0.72)' : '#475569';
  ctx.fillText(`ELEVATION PROFILE   ·   MIN ${Math.round(minE)}m  /  PEAK ${Math.round(maxE)}m`, px, boxY + 22);
  ctx.restore();
}

export async function renderRunSocialCard(
  canvas: HTMLCanvasElement,
  opts: RunSocialCardOptions
): Promise<void> {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0F0F10';
  ctx.fillRect(0, 0, W, H);

  const img = await loadImageSafe(opts.photoUrl);
  if (img) {
    drawImageCover(ctx, img, 0, 0, W, H, opts.zoom);
  } else {
    drawFallbackTopoBackdrop(ctx, W, H);
  }

  // Adaptive dark gradient scrim so stats & map schematics stay razor sharp
  const s = Math.max(0.25, Math.min(0.88, opts.scrimOpacity));
  const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.42);
  topGrad.addColorStop(0, `rgba(15, 15, 16, ${Math.min(0.92, s + 0.16)})`);
  topGrad.addColorStop(1, 'rgba(15, 15, 16, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, H * 0.42);

  const botGrad = ctx.createLinearGradient(0, H * 0.25, 0, H);
  botGrad.addColorStop(0, `rgba(15, 15, 16, ${opts.placement === 'Bottom' ? 0.08 : s * 0.48})`);
  botGrad.addColorStop(0.55, `rgba(15, 15, 16, ${Math.min(0.92, s + 0.14)})`);
  botGrad.addColorStop(1, `rgba(15, 15, 16, ${Math.min(0.97, s + 0.28)})`);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H * 0.25, W, H * 0.75);

  const pad = 76;
  const innerW = W - pad * 2;

  // HEADER: Sport pill + date + Run title + Badge
  ctx.save();
  ctx.font = '700 26px "Plus Jakarta Sans", Inter, sans-serif';
  const sportText = opts.stats.sportLabel;
  const sportW = ctx.measureText(sportText).width + 48;
  drawRoundedRect(ctx, pad, 92, sportW, 52, 26);
  ctx.fillStyle = '#FC4C02';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(sportText, pad + 24, 127);

  ctx.font = '600 25px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.textAlign = 'right';
  ctx.fillText(formatRunDate(opts.workout.recorded_at), W - pad, 127);
  ctx.textAlign = 'left';

  ctx.font = '800 52px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const titleLines = wrapTextLines(ctx, opts.workout.title, innerW, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, pad, 214 + idx * 62);
  });

  const subY = 214 + titleLines.length * 62 + 2;
  ctx.font = '600 25px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.72)';
  ctx.fillText(opts.workout.route_name, pad, subY);

  const badgeY = subY + 26;
  ctx.font = '700 24px "Plus Jakarta Sans", Inter, sans-serif';
  const badgeText = opts.stats.badgeLabel.toUpperCase();
  const badgeW = ctx.measureText(badgeText).width + 44;
  drawRoundedRect(ctx, pad, badgeY, badgeW, 46, 23);
  ctx.fillStyle = 'rgba(45, 212, 191, 0.2)';
  ctx.fill();
  ctx.strokeStyle = '#2DD4BF';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2DD4BF';
  ctx.fillText(badgeText, pad + 22, badgeY + 31);
  ctx.restore();

  // TOP / MID MAP SCHEMATIC OVERLAY (when placement is Split or Bottom)
  const effectiveCoords = opts.showCoords ? (opts.coordsLabel || opts.workout.gps_label || undefined) : undefined;
  const routeTopY = opts.placement === 'Split' ? badgeY + 76 : badgeY + 88;
  const routeBoxH = opts.schematicStyle === 'both' ? 310 : opts.schematicStyle === 'elev' ? 190 : 330;

  if (opts.placement !== 'Center') {
    if (opts.schematicStyle === 'route' || opts.schematicStyle === 'both') {
      drawRouteSchematic(ctx, opts.workout.route_points, pad, routeTopY, innerW, routeBoxH, {
        colorMode: opts.routeColorMode,
        showGrid: opts.showGrid,
        coordsLabel: effectiveCoords,
        dark: true,
        lineWidth: 11,
        showFrame: true,
      });
    } else {
      drawElevationMiniChart(ctx, opts.workout.route_points, pad, routeTopY, innerW, routeBoxH, true);
    }
  }

  // METRICS LIST
  const gridItems: Array<{ label: string; value: string; accent: string }> = [];
  if (opts.metrics.pace) gridItems.push({ label: 'AVG PACE', value: `${opts.stats.avgPaceLabel}`, accent: '#FC4C02' });
  if (opts.metrics.time) gridItems.push({ label: 'TIME', value: opts.stats.movingTimeLabel, accent: '#2DD4BF' });
  if (opts.metrics.hr) gridItems.push({ label: 'AVG HR', value: `${opts.stats.avgHr} bpm`, accent: '#F87171' });
  if (opts.metrics.elevation) gridItems.push({ label: 'ELEV GAIN', value: `+${opts.stats.elevGainM}m`, accent: '#A78BFA' });
  if (opts.metrics.cadence && opts.stats.cadenceSpm > 0) {
    gridItems.push({ label: 'CADENCE', value: `${opts.stats.cadenceSpm} spm`, accent: '#38BDF8' });
  }
  if (opts.metrics.calories) {
    gridItems.push({ label: 'ENERGY', value: `${opts.stats.caloriesKcal} kcal`, accent: '#FBBF24' });
  }
  if (opts.metrics.effort) {
    gridItems.push({ label: 'EFFORT', value: `${opts.stats.relativeEffort}`, accent: '#34D399' });
  }

  const rows = Math.ceil(Math.min(gridItems.length, 6) / 3);
  const gridHeight = rows > 0 ? rows * 114 + 24 : 0;
  const showElevStrip = opts.schematicStyle === 'both' && opts.placement !== 'Center';
  const showSplitsStrip = opts.metrics.splits && opts.workout.splits.length >= 2;
  const panelH =
    218 +
    (opts.placement === 'Center' ? 250 : 0) +
    (showElevStrip ? 146 : 0) +
    gridHeight +
    (showSplitsStrip ? 116 : 0) +
    28;

  const panelY =
    opts.placement === 'Center'
      ? Math.max(460, Math.min(820, (H - panelH) / 2 - 20))
      : Math.min(H - 250 - panelH, Math.max(routeTopY + routeBoxH + 34, 910));

  ctx.save();
  drawRoundedRect(ctx, pad - 18, panelY, innerW + 36, panelH, 40);
  ctx.fillStyle = `rgba(20, 20, 22, ${Math.min(0.8, s + 0.1)})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  let curY = panelY + 52;

  // HERO DISTANCE
  ctx.textAlign = 'center';
  ctx.font = '700 26px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fillText(opts.stats.distanceKm > 0 ? 'TOTAL DISTANCE' : 'TOTAL DURATION', W / 2, curY);

  ctx.font = '800 144px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(
    opts.stats.distanceKm > 0 ? opts.stats.distanceKm.toFixed(2) : opts.stats.movingTimeLabel,
    W / 2,
    curY + 130
  );

  ctx.font = '700 34px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = '#FC4C02';
  ctx.fillText(opts.stats.distanceKm > 0 ? 'kilometers' : 'moving time', W / 2, curY + 172);
  ctx.textAlign = 'left';

  curY += 196;

  // Inline Route Schematic for Center Placement
  if (opts.placement === 'Center') {
    if (opts.schematicStyle === 'elev') {
      drawElevationMiniChart(ctx, opts.workout.route_points, pad + 12, curY, innerW - 24, 210, true);
    } else {
      drawRouteSchematic(ctx, opts.workout.route_points, pad + 12, curY, innerW - 24, 224, {
        colorMode: opts.routeColorMode,
        showGrid: opts.showGrid,
        coordsLabel: effectiveCoords,
        dark: true,
        lineWidth: 9,
        showFrame: false,
      });
    }
    curY += 242;
  }

  // Elevation mini profile inside card when 'both' selected
  if (showElevStrip) {
    drawElevationMiniChart(ctx, opts.workout.route_points, pad + 12, curY, innerW - 24, 128, true);
    curY += 146;
  }

  // Grid metrics
  const visibleItems = gridItems.slice(0, 6);
  if (visibleItems.length > 0) {
    const cols = Math.min(3, visibleItems.length);
    const cellW = (innerW - 24) / cols;

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad + 18, curY);
    ctx.lineTo(W - pad - 18, curY);
    ctx.stroke();

    curY += 18;
    ctx.textAlign = 'center';
    visibleItems.forEach((m, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellX = pad + 12 + col * cellW + cellW / 2;
      const cellY = curY + row * 114;

      ctx.font = '700 20px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = m.accent;
      ctx.fillText(m.label, cellX, cellY + 26);

      ctx.font = '800 42px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(m.value, cellX, cellY + 78);
    });
    ctx.textAlign = 'left';
    curY += rows * 114 + 8;
  }

  // Mini split pace bars
  if (showSplitsStrip) {
    const splits = opts.workout.splits.slice(0, 10);
    const maxSec = Math.max(...splits.map((sp) => sp.pace_sec), 340) + 12;
    const minSec = Math.min(...splits.map((sp) => sp.pace_sec), 270) - 12;
    const areaX = pad + 26;
    const areaW = innerW - 52;
    const gap = 10;
    const barW = (areaW - gap * (splits.length - 1)) / splits.length;

    ctx.font = '700 18px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.fillText('KM PACE SPLITS', areaX, curY + 20);

    splits.forEach((sp, i) => {
      const norm = Math.max(0.28, Math.min(1, (maxSec - sp.pace_sec) / Math.max(maxSec - minSec, 1)));
      const bh = norm * 54;
      const bx = areaX + i * (barW + gap);
      const by = curY + 86 - bh;
      drawRoundedRect(ctx, bx, by, barW, bh, 6);
      ctx.fillStyle = i === splits.length - 1 || sp.pace_sec <= 308 ? '#2DD4BF' : '#FC4C02';
      ctx.fill();

      ctx.font = '600 15px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.textAlign = 'center';
      ctx.fillText(`${sp.km}`, bx + barW / 2, curY + 106);
    });
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // ENCOURAGING QUOTE OVERLAY
  const quoteY = Math.min(1700, panelY + panelH + 62);
  if (opts.quote.trim()) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'italic 600 34px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    const qLines = wrapTextLines(ctx, `“${opts.quote.trim()}”`, innerW - 40, 3);
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, quoteY + idx * 44);
    });
    ctx.restore();
  }

  // FOOTER: Oculus Health Wordmark
  ctx.save();
  const footY = H - 94;
  drawOculusMark(ctx, W / 2 - 196, footY - 26, 48, '#2DD4BF');
  ctx.font = '800 32px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.fillText('OCULUS', W / 2 - 134, footY + 9);
  ctx.font = '600 30px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('HEALTH', W / 2 + 12, footY + 9);
  ctx.restore();
}

export async function renderRunReportCard(
  canvas: HTMLCanvasElement,
  opts: RunReportCardOptions
): Promise<void> {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const isDark = opts.theme === 'dark';
  const bg = isDark ? '#0F0F10' : '#FFFFFF';
  const cardBg = isDark ? '#1A1A1C' : '#F7F8FA';
  const border = isDark ? '#2E2E32' : '#E5E7EB';
  const ink = isDark ? '#F9FAFB' : '#111827';
  const muted = isDark ? '#9CA3AF' : '#6B7280';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const pad = 56;
  const innerW = W - pad * 2;

  // Header bar
  drawOculusMark(ctx, pad, 38, 38, '#2DD4BF');
  ctx.font = '800 24px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = ink;
  ctx.fillText('OCULUS HEALTH · RUN TELEMETRY LOG', pad + 52, 66);

  ctx.textAlign = 'right';
  ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText(formatRunDate(opts.workout.recorded_at), W - pad, 65);
  ctx.textAlign = 'left';

  // Top split: Route schematic (or photo + schematic side by side)
  const topY = 98;
  const topH = 340;
  const img = await loadImageSafe(opts.photoUrl);

  if (img) {
    const leftW = Math.round(innerW * 0.44);
    const rightW = innerW - leftW - 20;

    ctx.save();
    drawRoundedRect(ctx, pad, topY, leftW, topH, 24);
    ctx.clip();
    drawImageCover(ctx, img, pad, topY, leftW, topH, 1);
    ctx.restore();
    drawRoundedRect(ctx, pad, topY, leftW, topH, 24);
    ctx.strokeStyle = border;
    ctx.lineWidth = 2;
    ctx.stroke();

    drawRouteSchematic(ctx, opts.workout.route_points, pad + leftW + 20, topY, rightW, topH, {
      colorMode: opts.routeColorMode,
      showGrid: true,
      coordsLabel: opts.coordsLabel || opts.workout.gps_label,
      dark: isDark,
      lineWidth: 9,
      showFrame: true,
    });
  } else {
    drawRouteSchematic(ctx, opts.workout.route_points, pad, topY, innerW, topH, {
      colorMode: opts.routeColorMode,
      showGrid: true,
      coordsLabel: opts.coordsLabel || opts.workout.gps_label,
      dark: isDark,
      lineWidth: 10,
      showFrame: true,
    });
  }

  // Title & Metadata
  let curY = topY + topH + 40;
  ctx.font = '800 36px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = ink;
  ctx.fillText(opts.workout.title, pad, curY);
  curY += 34;

  ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = muted;
  const meta = [
    opts.workout.route_name,
    `Readiness: ${opts.workout.recovery_readiness_pct}%`,
    `VO₂ Max: ${opts.workout.vo2_max_estimate}`,
  ];
  if (opts.includeName && opts.runnerName.trim()) {
    meta.unshift(`Athlete: ${opts.runnerName.trim()}`);
  }
  ctx.fillText(meta.join('   ·   '), pad, curY);
  curY += 28;

  // Elevation profile strip
  drawElevationMiniChart(ctx, opts.workout.route_points, pad, curY, innerW, 138, isDark);
  curY += 160;

  // Structured Metrics Box
  const rows: Array<[string, string]> = [
    ['Distance', opts.stats.distanceKm > 0 ? `${opts.stats.distanceKm.toFixed(2)} km` : 'Indoor'],
    ['Moving Time', opts.stats.movingTimeLabel],
    ['Average Pace', `${opts.stats.avgPaceLabel}`],
    ['Avg / Max HR', `${opts.stats.avgHr} / ${opts.stats.maxHr} bpm`],
    ['Elevation Gain', `+${opts.stats.elevGainM} m`],
    ['Avg Cadence', opts.stats.cadenceSpm > 0 ? `${opts.stats.cadenceSpm} spm` : '—'],
    ['Energy Burned', `${opts.stats.caloriesKcal} kcal`],
    ['Relative Effort', `${opts.stats.relativeEffort}`],
  ];

  const colW = (innerW - 24) / 2;
  const rowH = 52;
  const tableH = Math.ceil(rows.length / 2) * rowH + 24;
  drawRoundedRect(ctx, pad, curY, innerW, tableH, 22);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  rows.forEach(([k, v], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const rx = pad + 24 + col * colW;
    const ry = curY + 44 + row * rowH;

    ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = muted;
    ctx.fillText(k, rx, ry);

    ctx.font = '800 22px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = ink;
    ctx.textAlign = 'right';
    ctx.fillText(v, rx + colW - 44, ry);
    ctx.textAlign = 'left';
  });

  curY += tableH + 22;

  // Compact Split Table
  if (opts.workout.splits.length > 0) {
    const splits = opts.workout.splits.slice(0, 6);
    drawRoundedRect(ctx, pad, curY, innerW, 118, 20);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = '700 17px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = '#FC4C02';
    ctx.fillText('PER-KM SPLITS', pad + 22, curY + 30);

    const sw = (innerW - 44) / splits.length;
    splits.forEach((sp, i) => {
      const sx = pad + 22 + i * sw + sw / 2;
      ctx.textAlign = 'center';
      ctx.font = '700 16px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = muted;
      ctx.fillText(`KM ${sp.km}`, sx, curY + 58);
      ctx.font = '800 22px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = ink;
      ctx.fillText(sp.pace_per_km, sx, curY + 86);
      ctx.font = '600 14px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = isDark ? '#2DD4BF' : '#0F766E';
      ctx.fillText(`${sp.avg_hr} bpm`, sx, curY + 106);
    });
    ctx.textAlign = 'left';
    curY += 138;
  }

  // Optional Notes
  if (opts.notes.trim()) {
    drawRoundedRect(ctx, pad, curY, innerW, 108, 18);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '700 17px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = '#FC4C02';
    ctx.fillText('ATHLETE NOTES (EFFORT / FUEL / CONDITIONS)', pad + 22, curY + 30);
    ctx.font = '500 20px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = ink;
    const noteLines = wrapTextLines(ctx, opts.notes.trim(), innerW - 44, 2);
    noteLines.forEach((ln, i) => ctx.fillText(ln, pad + 22, curY + 62 + i * 28));
  }

  // Footer
  ctx.font = '500 18px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = 'center';
  ctx.fillText(
    'Activity telemetry exported from Oculus Health · Medical vault records remain isolated.',
    W / 2,
    H - 36
  );
  ctx.textAlign = 'left';
}
