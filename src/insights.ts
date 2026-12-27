import { EGYPT_GOVERNORATES } from './governorates.js';
import { normalizeEgyptId, parseEgyptId, tryParseEgyptId, type EgyptIdInfo } from './parse.js';

export type EgyptIdErrorCode =
  | 'empty' | 'non-digit' | 'invalid-length' | 'invalid-century'
  | 'invalid-date' | 'future-date' | 'unknown-governorate';

export interface EgyptIdValidationError { code: EgyptIdErrorCode; message: string }
export interface EgyptIdValidationResult {
  valid: boolean;
  normalized: string;
  errors: EgyptIdValidationError[];
  info: EgyptIdInfo | null;
}

/**
 * Validate an ID and report *why* it failed, with stable machine-readable
 * codes a form UI can map to localized messages. Unlike `parseEgyptId`
 * this never throws, and it collects every problem it can determine
 * (e.g. a bad date and an unknown governorate are both reported).
 */
export function validateEgyptIdDetailed(
  nationalId: string,
  referenceDate: Date = new Date(),
): EgyptIdValidationResult {
  const normalized = typeof nationalId === 'string' ? normalizeEgyptId(nationalId) : '';
  const errors: EgyptIdValidationError[] = [];
  if (!normalized) {
    return { valid: false, normalized, info: null,
      errors: [{ code: 'empty', message: 'National ID is empty.' }] };
  }
  if (!/^\d+$/.test(normalized)) {
    errors.push({ code: 'non-digit', message: 'National ID must contain digits only.' });
    return { valid: false, normalized, errors, info: null };
  }
  if (normalized.length !== 14) {
    errors.push({ code: 'invalid-length',
      message: `National ID must be 14 digits, got ${normalized.length}.` });
    return { valid: false, normalized, errors, info: null };
  }
  if (normalized[0] !== '2' && normalized[0] !== '3') {
    errors.push({ code: 'invalid-century',
      message: 'National ID must start with 2 (1900s) or 3 (2000s).' });
  } else {
    const century = normalized[0] === '2' ? 1900 : 2000;
    const year = century + Number(normalized.slice(1, 3));
    const month = Number(normalized.slice(3, 5));
    const day = Number(normalized.slice(5, 7));
    const dob = new Date(Date.UTC(year, month - 1, day));
    const realDate = dob.getUTCFullYear() === year && dob.getUTCMonth() === month - 1
      && dob.getUTCDate() === day;
    if (!realDate) {
      errors.push({ code: 'invalid-date',
        message: `Birth date ${year}-${normalized.slice(3, 5)}-${normalized.slice(5, 7)} is not a real calendar date.` });
    } else {
      const ref = Date.UTC(referenceDate.getUTCFullYear(), referenceDate.getUTCMonth(),
        referenceDate.getUTCDate());
      if (dob.getTime() > ref) {
        errors.push({ code: 'future-date', message: 'Birth date is in the future.' });
      }
    }
  }
  const gov = normalized.slice(7, 9);
  if (!EGYPT_GOVERNORATES[gov]) {
    errors.push({ code: 'unknown-governorate',
      message: `Unknown governorate code "${gov}".` });
  }
  const info = errors.length === 0 ? parseEgyptId(normalized, referenceDate) : null;
  return { valid: errors.length === 0, normalized, errors, info };
}
