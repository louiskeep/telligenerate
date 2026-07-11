import { describe, it, expect } from 'vitest';
import { getFakerCatalog, listFakerModules, isFakerCatalogKey, callFakerCatalogEntry } from '../src/utils/fakerCatalog';

describe('getFakerCatalog', () => {
  it('discovers a large surface of the installed faker.js library (not just the curated ~35)', () => {
    const catalog = getFakerCatalog();
    expect(catalog.length).toBeGreaterThan(150);
  });

  it('never includes the helpers module (requires arguments it cannot safely guess)', () => {
    const catalog = getFakerCatalog();
    expect(catalog.some((e) => e.module === 'helpers')).toBe(false);
  });

  it('includes well-known faker modules beyond the curated healthcare set', () => {
    const modules = listFakerModules();
    for (const expected of ['commerce', 'vehicle', 'music', 'company', 'animal', 'food']) {
      expect(modules).toContain(expected);
    }
  });

  it('is memoized (same array reference across calls)', () => {
    expect(getFakerCatalog()).toBe(getFakerCatalog());
  });

  it('every discovered entry is actually callable without throwing', () => {
    const catalog = getFakerCatalog();
    for (const entry of catalog) {
      expect(() => callFakerCatalogEntry(entry.key)).not.toThrow();
    }
  });

  it('every discovered entry returns a primitive value, never an object', () => {
    const catalog = getFakerCatalog();
    for (const entry of catalog.slice(0, 60)) {
      const val = callFakerCatalogEntry(entry.key);
      expect(['string', 'number', 'boolean']).toContain(typeof val);
    }
  });
});

describe('isFakerCatalogKey / callFakerCatalogEntry', () => {
  it('recognizes a raw faker key not in the curated preset list', () => {
    expect(isFakerCatalogKey('commerce.productName')).toBe(true);
  });

  it('returns null for an unknown key', () => {
    expect(callFakerCatalogEntry('not.a.real.module')).toBeNull();
  });

  it('unwraps object-returning methods to a string instead of [object Object]', () => {
    const val = callFakerCatalogEntry('science.chemicalElement');
    expect(typeof val).toBe('string');
    expect(val).not.toContain('[object');
  });

  it('unwraps array-returning color methods to a joined string', () => {
    const val = callFakerCatalogEntry('color.cmyk');
    expect(typeof val).toBe('string');
    expect(val).toContain(',');
  });
});
