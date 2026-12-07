/** Prefix shared by all locally cached exam answer buckets. */
export const EXAM_STORAGE_KEY_PREFIX = 'exam_attempt_';

/**
 * Builds the localStorage key for an attempt.
 *
 * @param attemptId - Attempt identifier, or `undefined` before it loads.
 * @returns The storage key, or an empty string when no attempt id is available.
 */
export function getExamStorageKey(attemptId: string | undefined): string {
  return attemptId ? `${EXAM_STORAGE_KEY_PREFIX}${attemptId}` : '';
}

/**
 * Reads cached answers for an attempt.
 *
 * Corrupt or inaccessible storage is treated as empty so the exam can still
 * load from the server.
 *
 * @param storageKey - Key returned by {@link getExamStorageKey}.
 * @returns Parsed answer map, or an empty object when nothing is cached.
 */
export function readExamAnswers(storageKey: string): Record<string, { [key: string]: unknown }> {
  if (!storageKey) return {};

  try {
    const saved = localStorage.getItem(storageKey);
    if (!saved) return {};
    const parsed = JSON.parse(saved);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (err) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Error loading from localStorage:', err);
    }
    return {};
  }
}

/**
 * Writes answers for an attempt to localStorage.
 *
 * Quota and serialization failures are swallowed because the server remains the
 * source of truth.
 *
 * @param storageKey - Key returned by {@link getExamStorageKey}.
 * @param answers - Answer map to persist.
 */
export function writeExamAnswers(
  storageKey: string,
  answers: Record<string, { [key: string]: unknown }>,
): void {
  if (!storageKey) return;

  try {
    localStorage.setItem(storageKey, JSON.stringify(answers));
  } catch (err) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Error saving to localStorage:', err);
    }
  }
}

/**
 * Removes cached answers for an attempt.
 *
 * @param storageKey - Key returned by {@link getExamStorageKey}.
 */
export function clearExamAnswers(storageKey: string): void {
  if (!storageKey) return;

  try {
    localStorage.removeItem(storageKey);
  } catch (err) {
    if (process.env.NODE_ENV === 'development') {
      console.error('Error clearing localStorage:', err);
    }
  }
}
