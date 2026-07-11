import { describe, it, expect } from 'vitest';
import { getRowCountCeiling, clampRowCount, cascadeRowCountClamp } from '../src/utils/rowCountConstraints';
import { TableDefinition } from '../src/types';

function fkCol(id: string, name: string, foreignKeyTable: string, foreignKeyColumn = 'id'): any {
  return { id, name, type: 'faker', generator: 'system.constant', config: { foreignKeyTable, foreignKeyColumn } };
}

function seqCol(id: string, name: string): any {
  return { id, name, type: 'sequence', generator: 'system.sequence', config: {} };
}

describe('getRowCountCeiling', () => {
  it('returns null for a table with no FK columns', () => {
    const patients: TableDefinition = { id: 't1', name: 'Patients', rowCount: 50, columns: [seqCol('c1', 'id')] };
    expect(getRowCountCeiling([patients], patients)).toBeNull();
  });

  it('returns the parent rowCount as the ceiling for a single FK', () => {
    const patients: TableDefinition = { id: 't1', name: 'Patients', rowCount: 20, columns: [seqCol('c1', 'id')] };
    const encounters: TableDefinition = {
      id: 't2',
      name: 'Encounters',
      rowCount: 80,
      columns: [seqCol('c2', 'encounter_id'), fkCol('c3', 'patient_id', 'Patients', 'id')],
    };
    const ceiling = getRowCountCeiling([patients, encounters], encounters);
    expect(ceiling).toEqual({ maxRowCount: 20, limitingParentTable: 'Patients' });
  });

  it('picks the SMALLEST parent rowCount when a table references multiple parents', () => {
    const a: TableDefinition = { id: 't1', name: 'A', rowCount: 100, columns: [seqCol('c1', 'id')] };
    const b: TableDefinition = { id: 't2', name: 'B', rowCount: 10, columns: [seqCol('c2', 'id')] };
    const c: TableDefinition = {
      id: 't3',
      name: 'C',
      rowCount: 500,
      columns: [fkCol('c3', 'a_id', 'A', 'id'), fkCol('c4', 'b_id', 'B', 'id')],
    };
    const ceiling = getRowCountCeiling([a, b, c], c);
    expect(ceiling?.maxRowCount).toBe(10);
    expect(ceiling?.limitingParentTable).toBe('B');
  });
});

describe('clampRowCount', () => {
  it('leaves an unconstrained count untouched (but floors/rounds it)', () => {
    expect(clampRowCount(37.6, null)).toBe(38);
    expect(clampRowCount(0, null)).toBe(1);
  });

  it('clamps down to the ceiling when the desired count exceeds it', () => {
    expect(clampRowCount(500, { maxRowCount: 20, limitingParentTable: 'Patients' })).toBe(20);
  });

  it('leaves the count untouched when already within the ceiling', () => {
    expect(clampRowCount(15, { maxRowCount: 20, limitingParentTable: 'Patients' })).toBe(15);
  });
});

describe('cascadeRowCountClamp', () => {
  it('clamps a direct child down to its parent rowCount', () => {
    const tables: TableDefinition[] = [
      { id: 't2', name: 'Encounters', rowCount: 500, columns: [fkCol('c2', 'patient_id', 'Patients', 'id')] },
      { id: 't1', name: 'Patients', rowCount: 20, columns: [seqCol('c1', 'id')] },
    ];
    const result = cascadeRowCountClamp(tables);
    expect(result.find((t) => t.name === 'Encounters')?.rowCount).toBe(20);
    expect(result.find((t) => t.name === 'Patients')?.rowCount).toBe(20);
  });

  it('cascades through a 3-level chain when the grandparent shrinks', () => {
    // Claims -> Encounters -> Patients, Patients now has fewer rows than either descendant requests
    const tables: TableDefinition[] = [
      { id: 't3', name: 'Claims', rowCount: 200, columns: [fkCol('c3', 'encounter_id', 'Encounters', 'id')] },
      { id: 't2', name: 'Encounters', rowCount: 100, columns: [fkCol('c2', 'patient_id', 'Patients', 'id')] },
      { id: 't1', name: 'Patients', rowCount: 10, columns: [seqCol('c1', 'id')] },
    ];
    const result = cascadeRowCountClamp(tables);
    expect(result.find((t) => t.name === 'Patients')?.rowCount).toBe(10);
    expect(result.find((t) => t.name === 'Encounters')?.rowCount).toBe(10);
    expect(result.find((t) => t.name === 'Claims')?.rowCount).toBe(10);
  });

  it('uses the CLAMPED parent value (not the raw one) when a middle table itself gets clamped', () => {
    // B's raw rowCount (50) would let C stay at 50, but B gets clamped down to
    // 10 because of its own dependency on A -- C must follow B's clamped value.
    const tables: TableDefinition[] = [
      { id: 't3', name: 'C', rowCount: 40, columns: [fkCol('c3', 'b_id', 'B', 'id')] },
      { id: 't2', name: 'B', rowCount: 50, columns: [fkCol('c2', 'a_id', 'A', 'id')] },
      { id: 't1', name: 'A', rowCount: 10, columns: [seqCol('c1', 'id')] },
    ];
    const result = cascadeRowCountClamp(tables);
    expect(result.find((t) => t.name === 'B')?.rowCount).toBe(10);
    expect(result.find((t) => t.name === 'C')?.rowCount).toBe(10);
  });

  it('returns the same array reference when nothing needs clamping', () => {
    const tables: TableDefinition[] = [
      { id: 't1', name: 'Patients', rowCount: 20, columns: [seqCol('c1', 'id')] },
      { id: 't2', name: 'Encounters', rowCount: 15, columns: [fkCol('c2', 'patient_id', 'Patients', 'id')] },
    ];
    expect(cascadeRowCountClamp(tables)).toBe(tables);
  });

  it('leaves unrelated tables and their row counts untouched', () => {
    const tables: TableDefinition[] = [
      { id: 't1', name: 'Patients', rowCount: 20, columns: [seqCol('c1', 'id')] },
      { id: 't2', name: 'Encounters', rowCount: 500, columns: [fkCol('c2', 'patient_id', 'Patients', 'id')] },
      { id: 't3', name: 'Providers', rowCount: 300, columns: [seqCol('c3', 'id')] },
    ];
    const result = cascadeRowCountClamp(tables);
    expect(result.find((t) => t.name === 'Providers')?.rowCount).toBe(300);
  });
});
