import { SavedLayout, TableDefinition, TableSet } from '../types';

export interface TableLookupResult {
  layout: SavedLayout;
  set: TableSet;
  tableDef: TableDefinition;
}

// Search every Set of every layout for a table by name (case-insensitive).
// Returns the owning layout/set so callers can scope FK generation to just
// that Set's tables (FK relationships never cross Sets).
export function findTableInLayouts(layouts: SavedLayout[], tableName: string): TableLookupResult | undefined {
  for (const layout of layouts) {
    for (const set of layout.sets) {
      const tableDef = set.tables.find((t) => t.name.toLowerCase() === tableName.toLowerCase());
      if (tableDef) {
        return { layout, set, tableDef };
      }
    }
  }
  return undefined;
}

export interface SetLookupResult {
  layout: SavedLayout;
  set: TableSet;
}

// Search every layout for a Set by id.
export function findSetInLayouts(layouts: SavedLayout[], setId: string): SetLookupResult | undefined {
  for (const layout of layouts) {
    const set = layout.sets.find((s) => s.id === setId);
    if (set) {
      return { layout, set };
    }
  }
  return undefined;
}

export function listAllTableNames(layouts: SavedLayout[]): string[] {
  return Array.from(new Set(layouts.flatMap((l) => l.sets.flatMap((s) => s.tables.map((t) => t.name)))));
}

export function listAllSetSummaries(layouts: SavedLayout[]): Array<{ setId: string; setName: string; layoutId: string; layoutName: string; tableCount: number }> {
  return layouts.flatMap((l) =>
    l.sets.map((s) => ({
      setId: s.id,
      setName: s.name,
      layoutId: l.id,
      layoutName: l.name,
      tableCount: s.tables.length,
    }))
  );
}
