import type { MealLog } from '../types/oculus';
import type { MealCategory, MealNutritionExtras } from '../data/mealQuotes';

export interface SocialMetricToggles {
  protein: boolean;
  carbs: boolean;
  fat: boolean;
  fiber: boolean;
  sodium: boolean;
  sugar: boolean;
}

export interface SocialCardOptions {
  meal: MealLog;
  extras: MealNutritionExtras;
  category: MealCategory;
  quote: string;
  placement: 'Center' | 'Bottom' | 'Split';
  scrimOpacity: number; // 0.25 .. 0.85
  zoom: number; // 1.0 .. 1.8
  graphicStyle: 'bar' | 'ring';
  dailyCalorieGoal: number;
  metrics: SocialMetricToggles;
}

export interface DoctorCardOptions {
  meal: MealLog;
  extras: MealNutritionExtras;
  category: MealCategory;
  theme: 'dark' | 'light';
  includeName: boolean;
  patientName: string;
  clinicalNotes: string;
  includeRollingTotals: boolean;
  rollingCalories: number;
  rollingSodiumMg: number;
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

function drawFallbackFoodBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
) {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#1D1815');
  grad.addColorStop(0.5, '#2C221D');
  grad.addColorStop(1, '#101012');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Abstract warm food plate illustration fallback
  ctx.save();
  ctx.translate(w / 2, h * 0.44);
  ctx.fillStyle = 'rgba(252, 76, 2, 0.16)';
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(45, 212, 191, 0.12)';
  ctx.beginPath();
  ctx.arc(w * 0.08, -w * 0.06, w * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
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

function formatMealDate(iso: string): string {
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
  // Corner viewfinder ticks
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

export async function renderSocialStoryCard(
  canvas: HTMLCanvasElement,
  opts: SocialCardOptions
): Promise<void> {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0F0F10';
  ctx.fillRect(0, 0, W, H);

  const img = await loadImageSafe(opts.meal.image_url);
  if (img) {
    drawImageCover(ctx, img, 0, 0, W, H, opts.zoom);
  } else {
    drawFallbackFoodBackdrop(ctx, W, H);
  }

  // Adaptive dark gradient scrim so text pops crisply over bright foods
  const s = Math.max(0.25, Math.min(0.88, opts.scrimOpacity));
  const topGrad = ctx.createLinearGradient(0, 0, 0, H * 0.42);
  topGrad.addColorStop(0, `rgba(15, 15, 16, ${Math.min(0.92, s + 0.16)})`);
  topGrad.addColorStop(1, 'rgba(15, 15, 16, 0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, W, H * 0.42);

  const botGrad = ctx.createLinearGradient(0, H * 0.25, 0, H);
  botGrad.addColorStop(0, `rgba(15, 15, 16, ${opts.placement === 'Bottom' ? 0.08 : s * 0.52})`);
  botGrad.addColorStop(0.55, `rgba(15, 15, 16, ${Math.min(0.9, s + 0.12)})`);
  botGrad.addColorStop(1, `rgba(15, 15, 16, ${Math.min(0.96, s + 0.28)})`);
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, H * 0.25, W, H * 0.75);

  const pad = 76;
  const innerW = W - pad * 2;

  // HEADER (Category Pill + Date + Meal Title)
  ctx.save();
  const catLabel = opts.category.toUpperCase();
  ctx.font = '700 26px "Plus Jakarta Sans", Inter, sans-serif';
  const catW = ctx.measureText(catLabel).width + 46;
  drawRoundedRect(ctx, pad, 92, catW, 52, 26);
  ctx.fillStyle = '#FC4C02';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(catLabel, pad + 23, 127);

  ctx.font = '600 26px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.textAlign = 'right';
  ctx.fillText(formatMealDate(opts.meal.captured_at), W - pad, 127);
  ctx.textAlign = 'left';

  // Meal name
  ctx.font = '800 54px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  const titleLines = wrapTextLines(ctx, opts.meal.dish_name, innerW, 2);
  titleLines.forEach((ln, idx) => {
    ctx.fillText(ln, pad, 218 + idx * 64);
  });

  // Meal score pill below title
  const badgeY = 218 + titleLines.length * 64 + 8;
  ctx.font = '700 26px "Plus Jakarta Sans", Inter, sans-serif';
  const badgeText = opts.extras.scoreLabel.toUpperCase();
  const badgeW = ctx.measureText(badgeText).width + 44;
  drawRoundedRect(ctx, pad, badgeY, badgeW, 48, 24);
  ctx.fillStyle = 'rgba(45, 212, 191, 0.22)';
  ctx.fill();
  ctx.strokeStyle = '#2DD4BF';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#2DD4BF';
  ctx.fillText(badgeText, pad + 22, badgeY + 33);
  ctx.restore();

  // MAIN STATS STACK POSITIONING
  const metricsToShow: Array<{ label: string; value: string; accent: string }> = [];
  if (opts.metrics.protein) metricsToShow.push({ label: 'PROTEIN', value: `${opts.extras.proteinG}g`, accent: '#2DD4BF' });
  if (opts.metrics.carbs) metricsToShow.push({ label: 'CARBS', value: `${opts.extras.carbsG}g`, accent: '#FC4C02' });
  if (opts.metrics.fat) metricsToShow.push({ label: 'FAT', value: `${opts.extras.fatG}g`, accent: '#F59E0B' });
  if (opts.metrics.fiber) metricsToShow.push({ label: 'FIBER', value: `${opts.extras.fiberG}g`, accent: '#A78BFA' });
  if (opts.metrics.sodium) metricsToShow.push({ label: 'SODIUM', value: `${opts.extras.sodiumMg}mg`, accent: '#F87171' });
  if (opts.metrics.sugar) metricsToShow.push({ label: 'SUGAR', value: `${opts.extras.sugarG}g`, accent: '#FBBF24' });

  const statsAnchorY =
    opts.placement === 'Center' ? 760 : opts.placement === 'Split' ? 920 : 1010;

  // Translucent Strava-style hero glass strip
  const rows = Math.ceil(metricsToShow.length / 3);
  const gridHeight = rows > 0 ? rows * 116 + 24 : 0;
  const panelH = 260 + 130 + gridHeight;

  ctx.save();
  drawRoundedRect(ctx, pad - 18, statsAnchorY - 40, innerW + 36, panelH, 40);
  ctx.fillStyle = `rgba(20, 20, 22, ${Math.min(0.76, s + 0.08)})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // HERO CALORIES
  ctx.textAlign = 'center';
  ctx.font = '700 28px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.68)';
  ctx.fillText('TOTAL ENERGY', W / 2, statsAnchorY + 18);

  ctx.font = '800 148px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(String(opts.extras.calories), W / 2, statsAnchorY + 154);

  ctx.font = '700 34px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = '#FC4C02';
  ctx.fillText('kcal', W / 2, statsAnchorY + 198);

  // VISUAL GRAPHIC: Macro Split Bar OR Daily Calorie Budget Ring
  const gfxY = statsAnchorY + 236;
  if (opts.graphicStyle === 'bar') {
    const pC = opts.extras.proteinG * 4;
    const cC = opts.extras.carbsG * 4;
    const fC = opts.extras.fatG * 9;
    const total = Math.max(pC + cC + fC, 1);
    const barW = innerW - 60;
    const barX = pad + 30;
    const barH = 24;

    ctx.save();
    drawRoundedRect(ctx, barX, gfxY, barW, barH, 12);
    ctx.clip();
    const pW = (pC / total) * barW;
    const cW = (cC / total) * barW;
    ctx.fillStyle = '#2DD4BF';
    ctx.fillRect(barX, gfxY, pW, barH);
    ctx.fillStyle = '#FC4C02';
    ctx.fillRect(barX + pW, gfxY, cW, barH);
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(barX + pW + cW, gfxY, barW - pW - cW, barH);
    ctx.restore();

    ctx.font = '600 22px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.fillText(
      `Protein ${Math.round((pC / total) * 100)}%   ·   Carbs ${Math.round((cC / total) * 100)}%   ·   Fat ${Math.round((fC / total) * 100)}%`,
      W / 2,
      gfxY + 60
    );
  } else {
    const pct = Math.min(1, opts.extras.calories / Math.max(opts.dailyCalorieGoal, 1));
    const cx = W / 2 - 140;
    const cy = gfxY + 34;
    ctx.beginPath();
    ctx.arc(cx, cy, 34, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
    ctx.strokeStyle = '#FC4C02';
    ctx.lineCap = 'round';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = '800 32px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`${Math.round(pct * 100)}% of daily target`, cx + 56, cy + 2);
    ctx.font = '600 22px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = '#2DD4BF';
    ctx.fillText(`${opts.extras.calories} / ${opts.dailyCalorieGoal} kcal budget`, cx + 56, cy + 32);
    ctx.textAlign = 'center';
  }

  // MACRO GRID (up to 6 compact toggleable metrics)
  if (metricsToShow.length > 0) {
    const cols = Math.min(3, metricsToShow.length);
    const cellW = (innerW - 24) / cols;
    const gridStartY = gfxY + 114;

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad + 18, gridStartY - 18);
    ctx.lineTo(W - pad - 18, gridStartY - 18);
    ctx.stroke();

    metricsToShow.forEach((m, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cellX = pad + 12 + col * cellW + cellW / 2;
      const cellY = gridStartY + row * 116;

      ctx.font = '700 21px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = m.accent;
      ctx.fillText(m.label, cellX, cellY + 26);

      ctx.font = '800 46px "Plus Jakarta Sans", Inter, sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(m.value, cellX, cellY + 80);
    });
  }
  ctx.restore();

  // ENCOURAGING QUOTE OVERLAY
  const quoteY = Math.min(1655, statsAnchorY + panelH + 62);
  if (opts.quote.trim()) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'italic 600 34px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    const qLines = wrapTextLines(ctx, `“${opts.quote.trim()}”`, innerW - 40, 3);
    qLines.forEach((ln, idx) => {
      ctx.fillText(ln, W / 2, quoteY + idx * 46);
    });
    ctx.restore();
  }

  // FOOTER: Oculus Health Wordmark + Scan Icon
  ctx.save();
  const footY = H - 102;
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

export async function renderDoctorReportCard(
  canvas: HTMLCanvasElement,
  opts: DoctorCardOptions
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
  ctx.fillText('OCULUS HEALTH · CLINICAL MEAL REPORT', pad + 52, 66);

  ctx.textAlign = 'right';
  ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = muted;
  ctx.fillText(formatMealDate(opts.meal.captured_at), W - pad, 65);
  ctx.textAlign = 'left';

  // Uncropped meal photo frame on top (aspect-fit centered cleanly)
  const photoY = 98;
  const photoH = 380;
  drawRoundedRect(ctx, pad, photoY, innerW, photoH, 26);
  ctx.fillStyle = isDark ? '#18181B' : '#F1F5F9';
  ctx.fill();
  ctx.save();
  drawRoundedRect(ctx, pad, photoY, innerW, photoH, 26);
  ctx.clip();
  const img = await loadImageSafe(opts.meal.image_url);
  if (img) {
    // Aspect-fit (uncropped) so clinician sees full meal contents
    const ir = img.width / Math.max(img.height, 1);
    const dr = innerW / photoH;
    let dw = innerW;
    let dh = photoH;
    if (ir > dr) {
      dh = innerW / ir;
    } else {
      dw = photoH * ir;
    }
    const dx = pad + (innerW - dw) / 2;
    const dy = photoY + (photoH - dh) / 2;
    ctx.drawImage(img, dx, dy, dw, dh);
  } else {
    drawFallbackFoodBackdrop(ctx, W, photoY + photoH);
  }
  ctx.restore();
  drawRoundedRect(ctx, pad, photoY, innerW, photoH, 26);
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Meal metadata block
  let curY = photoY + photoH + 40;
  ctx.font = '800 34px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = ink;
  const mealLines = wrapTextLines(ctx, opts.meal.dish_name, innerW, 2);
  mealLines.forEach((ln, i) => {
    ctx.fillText(ln, pad, curY + i * 40);
  });
  curY += mealLines.length * 40 + 6;

  ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = muted;
  const metaParts = [
    `Category: ${opts.category}`,
    `Est. Portion: ${Math.round(opts.meal.estimated_mass_g * (opts.meal.portion_multiplier || 1))} g (${opts.meal.portion_multiplier || 1}×)`,
    `Scan Confidence: ${Math.round(opts.meal.confidence * 100)}%`,
  ];
  if (opts.includeName && opts.patientName.trim()) {
    metaParts.unshift(`Patient: ${opts.patientName.trim()}`);
  }
  ctx.fillText(metaParts.join('   ·   '), pad, curY);
  curY += 34;

  // Dietary Flag Badges
  if (opts.extras.flags.length > 0) {
    let bx = pad;
    opts.extras.flags.slice(0, 4).forEach((f) => {
      ctx.font = '700 18px "Plus Jakarta Sans", Inter, sans-serif';
      const fw = ctx.measureText(f.label).width + 32;
      drawRoundedRect(ctx, bx, curY - 12, fw, 36, 18);
      ctx.fillStyle = f.severity === 'watch' ? 'rgba(252, 76, 2, 0.16)' : 'rgba(45, 212, 191, 0.16)';
      ctx.fill();
      ctx.fillStyle = f.severity === 'watch' ? '#FC4C02' : (isDark ? '#2DD4BF' : '#0F766E');
      ctx.fillText(f.label, bx + 16, curY + 13);
      bx += fw + 12;
    });
    curY += 46;
  }

  // Structured nutrient table (2 columns)
  const tableRows: Array<[string, string, boolean]> = [
    ['Calories (Energy)', `${opts.extras.calories} kcal`, false],
    ['Protein', `${opts.extras.proteinG} g`, false],
    ['Carbohydrates', `${opts.extras.carbsG} g`, false],
    ['Total Fat', `${opts.extras.fatG} g`, false],
    ['Saturated Fat (est.)', `${opts.extras.saturatedFatG} g`, false],
    ['Fiber', `${opts.extras.fiberG} g`, false],
    ['Sodium', `${opts.extras.sodiumMg} mg`, opts.extras.sodiumMg >= 900],
    ['Sugar (est.)', `${opts.extras.sugarG} g`, opts.extras.sugarG >= 24],
    ['Iron', `${opts.extras.ironMg} mg`, false],
    ['Potassium', `${opts.extras.potassiumMg} mg`, false],
  ];

  const colW = (innerW - 24) / 2;
  const rowH = 54;
  const tableH = Math.ceil(tableRows.length / 2) * rowH + 24;
  drawRoundedRect(ctx, pad, curY, innerW, tableH, 22);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  tableRows.forEach(([k, v, warn], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const rx = pad + 24 + col * colW;
    const ry = curY + 46 + row * rowH;

    ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = muted;
    ctx.textAlign = 'left';
    ctx.fillText(k, rx, ry);

    ctx.font = '800 22px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = warn ? '#FC4C02' : ink;
    ctx.textAlign = 'right';
    ctx.fillText(v, rx + colW - 44, ry);

    if (row < Math.ceil(tableRows.length / 2) - 1) {
      ctx.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(17,24,39,0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx, ry + 16);
      ctx.lineTo(rx + colW - 44, ry + 16);
      ctx.stroke();
    }
  });
  ctx.textAlign = 'left';
  curY += tableH + 24;

  // Rolling Daily Context (optional)
  if (opts.includeRollingTotals) {
    drawRoundedRect(ctx, pad, curY, innerW, 74, 18);
    ctx.fillStyle = isDark ? 'rgba(45, 212, 191, 0.08)' : '#ECFDF5';
    ctx.fill();
    ctx.font = '700 20px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = isDark ? '#2DD4BF' : '#0F766E';
    ctx.fillText('Rolling Daily Context', pad + 22, curY + 32);
    ctx.font = '600 20px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = ink;
    ctx.textAlign = 'right';
    ctx.fillText(
      `Total Logged: ${opts.rollingCalories.toLocaleString()} kcal   ·   ${opts.rollingSodiumMg.toLocaleString()} mg Na`,
      W - pad - 22,
      curY + 46
    );
    ctx.textAlign = 'left';
    curY += 96;
  }

  // Clinical notes box
  if (opts.clinicalNotes.trim()) {
    drawRoundedRect(ctx, pad, curY, innerW, 114, 18);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = border;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '700 18px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = '#FC4C02';
    ctx.fillText('PATIENT NOTES (SYMPTOMS / HUNGER / MED TIMING)', pad + 22, curY + 32);
    ctx.font = '500 20px "Plus Jakarta Sans", Inter, sans-serif';
    ctx.fillStyle = ink;
    const noteLines = wrapTextLines(ctx, opts.clinicalNotes.trim(), innerW - 44, 2);
    noteLines.forEach((ln, i) => ctx.fillText(ln, pad + 22, curY + 66 + i * 28));
  }

  // Footer clinical disclaimer
  ctx.font = '500 18px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.fillStyle = muted;
  ctx.textAlign = 'center';
  ctx.fillText(
    'AI-estimated nutrition values from photo scan; not a substitute for clinical measurement.',
    W / 2,
    H - 36
  );
  ctx.textAlign = 'left';
}

export async function canvasToPngFile(
  canvas: HTMLCanvasElement,
  filename: string
): Promise<File | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        resolve(null);
        return;
      }
      resolve(new File([blob], filename, { type: 'image/png' }));
    }, 'image/png');
  });
}

export function triggerDownloadFromCanvas(canvas: HTMLCanvasElement, filename: string): void {
  const url = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
