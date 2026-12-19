// Validation constants synced verbatim with firebase-blueprint.json and firestore.rules

export const ID_PATTERN = /^[a-zA-Z0-9_-]{1,80}$/;

export function sanitizeId(raw: string, prefix = 'rec'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72);
  if (cleaned.length > 0 && ID_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return `${prefix}_${Date.now()}`;
}

export function clampString(raw: string | undefined | null, maxLen: number): string {
  if (!raw) return '';
  return String(raw).trim().slice(0, maxLen);
}

export function clampNumber(
  raw: number | undefined | null,
  minVal: number,
  maxVal: number,
  fallback = 0
): number {
  if (typeof raw !== 'number' || Number.isNaN(raw) || !Number.isFinite(raw)) {
    return Math.min(maxVal, Math.max(minVal, fallback));
  }
  return Math.min(maxVal, Math.max(minVal, raw));
}

export function sanitizeStringList(
  items: string[] | undefined | null,
  maxItems: number,
  maxElemLen: number
): string[] {
  if (!Array.isArray(items)) return [];
  return items
    .map((item) => clampString(item, maxElemLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export function sanitizeSafeUrl(raw: string | undefined | null): string {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  if (trimmed.length > 300) return '';
  if (trimmed.startsWith('data:')) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/src/')
  ) {
    return trimmed;
  }
  return '';
}

export function safeJsonString(value: unknown, maxLen: number): string {
  try {
    const str = JSON.stringify(value);
    if (str.length <= maxLen) return str;
    if (Array.isArray(value)) {
      const copy = [...value];
      while (copy.length > 0) {
        copy.pop();
        const attempt = JSON.stringify(copy);
        if (attempt.length <= maxLen) return attempt;
      }
      return '[]';
    }
    return '{}';
  } catch {
    return '[]';
  }
}
