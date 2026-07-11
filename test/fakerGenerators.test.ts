import { describe, it, expect } from 'vitest';
import { generateFakerValue, GENERATORS } from '../src/utils/fakerGenerators';

describe('generateFakerValue', () => {
  it('still serves the curated healthcare presets exactly as before', () => {
    const val = generateFakerValue('patient.ssn', {});
    expect(typeof val).toBe('string');
    expect(val).toMatch(/^\d{3}-\d{2}-\d{4}$/);
  });

  it('falls through to the full faker.js catalog for a key not in the curated preset list', () => {
    const val = generateFakerValue('commerce.productName', {});
    expect(typeof val).toBe('string');
    expect(val.length).toBeGreaterThan(0);
  });

  it('falls through correctly for a module unrelated to healthcare (vehicle, music)', () => {
    expect(typeof generateFakerValue('vehicle.manufacturer', {})).toBe('string');
    expect(typeof generateFakerValue('music.genre', {})).toBe('string');
  });

  it('returns empty string for a totally unknown generator key', () => {
    expect(generateFakerValue('not.a.real.generator', {})).toBe('');
  });

  it('every curated GENERATORS entry (except context-dependent ones) resolves to a usable value', () => {
    // system.constant needs config.constantValue; billing.denialReason is
    // intentionally '' unless a prior billing.claimStatus call in the same
    // row set _claim_status to 'Denied'; system.sql is a metadata-only entry
    // handled by the SQL formula evaluator, never routed through here.
    const contextDependent = new Set(['system.constant', 'billing.denialReason', 'system.sql']);
    for (const g of GENERATORS) {
      if (contextDependent.has(g.key)) continue;
      const val = generateFakerValue(g.key, g.defaultConfig || {}, 0, { rowData: {}, previousRows: [] });
      expect(val === '' || val === null || val === undefined).toBe(false);
    }
  });
});
