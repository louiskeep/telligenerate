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

  function makeSameParentTwoFkTables(relationshipGroup?: string): TableDefinition[] {
    // Patients: patient_id = sequence (1..N), last_name derived from the same
    // sequence via an SQL formula -- so last_name always equals `L${patient_id}`
    // for a given Patients row. This lets us detect whether Encounters' two FK
    // columns (patient_id and patient_last_name) resolved against the SAME
    // Patients row (pairing holds) or two different ones (pairing breaks,
    // e.g. patient_id=3 with last_name='L5').
    return [
      {
        id: 'child-table',
        name: 'Encounters',
        rowCount: 200,
        columns: [
          { id: 'c1', name: 'encounter_id', type: 'sequence', generator: 'system.sequence', config: {} },
          {
            id: 'c2',
            name: 'patient_id',
            type: 'faker',
            generator: 'system.constant',
            config: { foreignKeyTable: 'Patients', foreignKeyColumn: 'patient_id', relationshipGroup },
          },
          {
            id: 'c3',
            name: 'patient_last_name',
            type: 'faker',
            generator: 'system.constant',
            config: { foreignKeyTable: 'Patients', foreignKeyColumn: 'last_name', relationshipGroup },
          },
        ],
      },
      {
        id: 'parent-table',
        name: 'Patients',
        rowCount: 8,
        columns: [
          { id: 'p1', name: 'patient_id', type: 'sequence', generator: 'system.sequence', config: {} },
          {
            id: 'p2',
            name: 'last_name',
            type: 'sql',
            generator: 'system.sql',
            config: { formula: "CONCAT('L', SEQUENCE())" },
          },
        ],
      },
    ];
  }

  it('locks two FK columns sharing an explicit relationshipGroup to one consistent parent row', () => {
    const dataset = generateDataset(makeSameParentTwoFkTables('patient-identity'));
    expect(dataset['Encounters'].length).toBe(200);

    for (const row of dataset['Encounters']) {
      expect(row.patient_last_name).toBe(`L${row.patient_id}`);
    }
  });

  it('does NOT force two FK columns to the same parent table together when no relationshipGroup is set (independent roles, e.g. primary vs referring provider)', () => {
    const dataset = generateDataset(makeSameParentTwoFkTables(undefined));
    expect(dataset['Encounters'].length).toBe(200);

    // Without an explicit shared group, each column picks its own parent row
    // independently -- across 200 rows we expect at least SOME mismatches
    // (this is what regressed if grouping were made the unconditional default).
    const mismatches = dataset['Encounters'].filter((row) => row.patient_last_name !== `L${row.patient_id}`);
    expect(mismatches.length).toBeGreaterThan(0);
  });
});
