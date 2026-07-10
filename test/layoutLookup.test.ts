import { describe, it, expect } from 'vitest';
import { findTableInLayouts, findSetInLayouts, listAllTableNames, listAllSetSummaries } from '../src/utils/layoutLookup';
import { SavedLayout } from '../src/types';

function makeLayouts(): SavedLayout[] {
  return [
    {
      id: 'layout-1',
      name: 'Layout One',
      description: '',
      createdAt: new Date(0).toISOString(),
      sets: [
        { id: 'set-a', name: 'Set A', tables: [{ id: 't1', name: 'Patients', rowCount: 5, columns: [] }] },
        { id: 'set-b', name: 'Set B', tables: [{ id: 't2', name: 'Claims', rowCount: 5, columns: [] }] },
      ],
    },
  ];
}

describe('findTableInLayouts', () => {
  it('finds a table case-insensitively and returns its owning layout/set', () => {
    const layouts = makeLayouts();
    const result = findTableInLayouts(layouts, 'patients');
    expect(result?.set.id).toBe('set-a');
    expect(result?.layout.id).toBe('layout-1');
    expect(result?.tableDef.name).toBe('Patients');
  });

  it('returns undefined for an unknown table', () => {
    expect(findTableInLayouts(makeLayouts(), 'DoesNotExist')).toBeUndefined();
  });
});

describe('findSetInLayouts', () => {
  it('finds a set by id', () => {
    const result = findSetInLayouts(makeLayouts(), 'set-b');
    expect(result?.set.name).toBe('Set B');
    expect(result?.layout.id).toBe('layout-1');
  });

  it('returns undefined for an unknown set id', () => {
    expect(findSetInLayouts(makeLayouts(), 'nope')).toBeUndefined();
  });
});

describe('listAllTableNames / listAllSetSummaries', () => {
  it('lists all table names across layouts and sets', () => {
    expect(listAllTableNames(makeLayouts()).sort()).toEqual(['Claims', 'Patients']);
  });

  it('lists set summaries with table counts', () => {
    const summaries = listAllSetSummaries(makeLayouts());
    expect(summaries).toEqual([
      { setId: 'set-a', setName: 'Set A', layoutId: 'layout-1', layoutName: 'Layout One', tableCount: 1 },
      { setId: 'set-b', setName: 'Set B', layoutId: 'layout-1', layoutName: 'Layout One', tableCount: 1 },
    ]);
  });
});
