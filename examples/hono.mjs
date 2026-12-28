/**
 * Example: verify an Egyptian National ID in a Hono route.
 *
 * In your Hono app (after `npm install hono @mohmad-dev/egypt-id-js`):
 *
 *   import { Hono } from 'hono';
 *   import { verifyNationalId } from './hono.mjs';
 *
 *   const app = new Hono();
 *   app.post('/verify', verifyNationalId);
 *
 * The handler itself only uses `c.req.json()` and `c.json(body, status)`,
 * so this file stays dependency-free and runnable on its own: executing
 * it directly drives the handler with a tiny fake Hono context.
 *
 * Structural validation only (format, real birth date, known
 * governorate) — it does not prove the ID was issued or belongs to the
 * caller. The full ID is never echoed back, only a masked form.
 * All IDs below are synthetic.
 */
import { isAdult, maskEgyptId, validateEgyptIdDetailed } from '@mohmad-dev/egypt-id-js';

/**
 * @param {{ req: { json: () => Promise<unknown> },
 *           json: (body: object, status?: number) => unknown }} c Hono context
 */
export async function verifyNationalId(c) {
  const body = await c.req.json().catch(() => null);
  const nationalId =
    body !== null && typeof body === 'object' ? body.nationalId : undefined;
  if (typeof nationalId !== 'string' || nationalId.trim() === '') {
    return c.json({ error: 'nationalId is required' }, 400);
  }

  const result = validateEgyptIdDetailed(nationalId);
  if (!result.valid || !result.info) {
    // Stable machine-readable codes; the client localizes them.
    return c.json(
      { error: 'invalid national id', codes: result.errors.map((e) => e.code) },
      422,
    );
  }

  if (!isAdult(result.info.id, 18)) {
    return c.json({ error: 'must be 18 or older' }, 403);
  }

  return c.json({
    maskedId: maskEgyptId(result.info.id),
    birthDate: result.info.birthDate,
    governorateEn: result.info.governorateEn,
    governorateAr: result.info.governorateAr,
    gender: result.info.gender,
    age: result.info.age,
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fakeContext = (body) => ({
    req: { json: async () => body },
    json: (payload, status = 200) => ({ status, body: payload }),
  });
  console.log(await verifyNationalId(fakeContext({ nationalId: '29901150101234' }))); // 200, adult
  console.log(await verifyNationalId(fakeContext({ nationalId: '31501010101234' }))); // 403, born 2015
  console.log(await verifyNationalId(fakeContext({ nationalId: '29902300101234' }))); // 422, Feb 30
  console.log(await verifyNationalId(fakeContext({}))); // 400, missing field
}
