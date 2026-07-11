import { TableDefinition } from '../types';
import { sortTablesByDependency } from './dataGeneratorEngine';

export interface RowCountCeiling {
  maxRowCount: number;
  limitingParentTable: string;
}

// A child table can't reference more distinct parent rows than the parent has,
// so its rowCount is capped at the SMALLEST rowCount among all tables it has an
// FK column pointing at (scoped to the same array, i.e. the same Set).
export function getRowCountCeiling(tables: TableDefinition[], table: TableDefinition): RowCountCeiling | null {
  const parentNames = Array.from(
    new Set(table.columns.filter((c) => c.config.foreignKeyTable).map((c) => c.config.foreignKeyTable as string))
  );
  if (parentNames.length === 0) return null;

  let ceiling: RowCountCeiling | null = null;
  for (const parentName of parentNames) {
    const parent = tables.find((t) => t.name === parentName);
    if (!parent) continue;
    if (!ceiling || parent.rowCount < ceiling.maxRowCount) {
      ceiling = { maxRowCount: parent.rowCount, limitingParentTable: parent.name };
    }
  }
  return ceiling;
}

export function clampRowCount(desiredCount: number, ceiling: RowCountCeiling | null): number {
  const floored = Math.max(1, Math.round(desiredCount));
  if (!ceiling) return floored;
  return Math.min(floored, Math.max(1, ceiling.maxRowCount));
}

// Walks every table in dependency order (parents before children) and clamps
// each table's rowCount down to its FK-derived ceiling, using the
// already-clamped values of any tables it depends on. This makes the
// constraint self-healing after ANY mutation (row count edit, FK rewiring,
// import, a parent shrinking) rather than needing to be re-derived per call site.
export function cascadeRowCountClamp(tables: TableDefinition[]): TableDefinition[] {
  const sorted = sortTablesByDependency(tables);
  // Built up in dependency order: by the time we reach a child, every table it
  // could reference already has its FINAL clamped rowCount in `working`.
  const working: TableDefinition[] = [];
  let changed = false;

  for (const table of sorted) {
    const ceiling = getRowCountCeiling(working, table);
    const finalCount = clampRowCount(table.rowCount, ceiling);
    if (finalCount !== table.rowCount) changed = true;
    working.push(finalCount !== table.rowCount ? { ...table, rowCount: finalCount } : table);
  }

  if (!changed) return tables;
  const byId = new Map(working.map((t) => [t.id, t]));
  return tables.map((t) => byId.get(t.id) ?? t);
}
