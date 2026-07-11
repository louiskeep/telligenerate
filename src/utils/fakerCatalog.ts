import { faker } from '@faker-js/faker';

export interface FakerCatalogEntry {
  key: string; // '<module>.<method>', e.g. 'commerce.productName'
  module: string;
  method: string;
}

// Internal/meta namespaces -- not data generators in their own right.
// `helpers` methods all require arguments we can't safely guess
// (arrayElement(array), fake(pattern), etc.), so the whole module is excluded
// rather than picked apart method by method.
const EXCLUDED_MODULES = new Set(['fakerCore', 'helpers']);

// A handful of faker methods return a structured object/array instead of a
// single primitive. Rather than drop them, unwrap to a sensible display
// value so they still work as a single-column generator.
const RESULT_UNWRAPPERS: Record<string, (result: any) => string> = {
  'location.language': (r) => r?.name ?? String(r),
  'location.nearbyGPSCoordinate': (r) => (Array.isArray(r) ? r.join(', ') : String(r)),
  'airline.airport': (r) => r?.name ?? String(r),
  'airline.airline': (r) => r?.name ?? String(r),
  'airline.airplane': (r) => r?.name ?? String(r),
  'color.cmyk': (r) => (Array.isArray(r) ? r.join(', ') : String(r)),
  'color.hsl': (r) => (Array.isArray(r) ? r.join(', ') : String(r)),
  'color.hwb': (r) => (Array.isArray(r) ? r.join(', ') : String(r)),
  'color.lab': (r) => (Array.isArray(r) ? r.join(', ') : String(r)),
  'color.lch': (r) => (Array.isArray(r) ? r.join(', ') : String(r)),
  'color.colorByCSSColorSpace': (r) => (Array.isArray(r) ? r.join(', ') : String(r)),
  'science.chemicalElement': (r) => (r ? `${r.symbol} (${r.name})` : String(r)),
  'science.unit': (r) => r?.name ?? String(r),
  'number.bigInt': (r) => String(r),
};

let cachedCatalog: FakerCatalogEntry[] | null = null;

// Introspects the installed @faker-js/faker package for every zero-argument
// callable method across all its modules, verifying each one actually works
// (some require arguments we can't safely guess and are skipped) so the
// dropdown this feeds never offers a method that would throw at generation
// time. Runs once and is memoized -- this is the "full faker.js library"
// surface, always in sync with whatever faker version is installed rather
// than a hand-typed list that can drift.
export function getFakerCatalog(): FakerCatalogEntry[] {
  if (cachedCatalog) return cachedCatalog;

  const entries: FakerCatalogEntry[] = [];
  for (const moduleName of Object.keys(faker)) {
    if (EXCLUDED_MODULES.has(moduleName)) continue;
    const mod = (faker as any)[moduleName];
    if (!mod || typeof mod !== 'object') continue;

    for (const methodName of Object.keys(mod)) {
      if (typeof mod[methodName] !== 'function') continue;
      const key = `${moduleName}.${methodName}`;

      try {
        const result = mod[methodName]();
        const isPrimitive = ['string', 'number', 'boolean'].includes(typeof result) || result instanceof Date;
        if (isPrimitive || RESULT_UNWRAPPERS[key]) {
          entries.push({ key, module: moduleName, method: methodName });
        }
      } catch {
        // Requires arguments we can't safely guess at -- skip.
      }
    }
  }

  entries.sort((a, b) => a.key.localeCompare(b.key));
  cachedCatalog = entries;
  return entries;
}

export function listFakerModules(): string[] {
  return Array.from(new Set(getFakerCatalog().map((e) => e.module))).sort();
}

export function isFakerCatalogKey(key: string): boolean {
  return getFakerCatalog().some((e) => e.key === key);
}

// Invokes a catalog entry by key (e.g. 'commerce.productName') and returns a
// ready-to-use value, applying the unwrapper for object/array-returning
// methods. Returns null if the key isn't a known catalog entry.
export function callFakerCatalogEntry(key: string): string | number | boolean | null {
  const [moduleName, methodName] = key.split('.');
  const mod = (faker as any)[moduleName];
  if (!mod || typeof mod[methodName] !== 'function') return null;

  const result = mod[methodName]();
  const unwrap = RESULT_UNWRAPPERS[key];
  if (unwrap) return unwrap(result);
  if (result instanceof Date) return result.toISOString();
  return result;
}
