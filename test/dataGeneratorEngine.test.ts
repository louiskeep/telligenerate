import { describe, it, expect } from 'vitest';
import { generateDataset } from '../src/utils/dataGeneratorEngine';
import { TableDefinition } from '../src/types';

function makeParentChildTables(): TableDefinition[] {
  return [
    {
      id: 'child-table',
      name: 'Encounters',
      rowCount: 20,
      columns: [
        { id: 'c1', name: 'encounter_id', type: 'sequence', generator: 'system.sequence', config: {} },
        {
          id: 'c2',
          name: 'patient_id',
          type: 'faker',
          generator: 'system.constant',
          config: { foreignKeyTable: 'Patients', foreignKeyColumn: 'patient_id' },
        },
      ],
    },
    {
      id: 'parent-table',
      name: 'Patients',
      rowCount: 5,
      columns: [{ id: 'p1', name: 'patient_id', type: 'sequence', generator: 'system.sequence', config: {} }],
    },
  ];
}

describe('generateDataset', () => {
  it('resolves FK columns to a parent row that exists in the same generation pass', () => {
    const tables = makeParentChildTables();
    const dataset = generateDataset(tables);

    const parentIds = new Set(dataset['Patients'].map((r) => r.patient_id));
    expect(parentIds.size).toBe(5);

    for (const row of dataset['Encounters']) {
      expect(parentIds.has(row.patient_id)).toBe(true);
    }
  });

  it('generates parent tables before children regardless of input order', () => {
    const tables = makeParentChildTables(); // child listed first on purpose
    const dataset = generateDataset(tables);
    expect(Object.keys(dataset)).toContain('Patients');
    expect(Object.keys(dataset)).toContain('Encounters');
    expect(dataset['Patients'].length).toBe(5);
    expect(dataset['Encounters'].length).toBe(20);
  });

  it('applies a rowCountMultiplier proportionally so parent/child ratio is preserved', () => {
    const tables = makeParentChildTables();
    const dataset = generateDataset(tables, 2);
    expect(dataset['Patients'].length).toBe(10);
    expect(dataset['Encounters'].length).toBe(40);

    const parentIds = new Set(dataset['Patients'].map((r) => r.patient_id));
    for (const row of dataset['Encounters']) {
      expect(parentIds.has(row.patient_id)).toBe(true);
    }
  });
});
