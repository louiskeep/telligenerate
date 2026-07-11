import { describe, it, expect } from 'vitest';
import { reorderColumns } from '../src/utils/columnReorder';
import { ColumnDefinition } from '../src/types';

function makeColumns(names: string[]): ColumnDefinition[] {
  return names.map((name, i) => ({
    id: `col-${i}`,
    name,
    type: 'faker',
    generator: 'person.firstName',
    config: {},
  }));
}

describe('reorderColumns', () => {
  it('moves a column forward (dragged down the list)', () => {
    const columns = makeColumns(['a', 'b', 'c', 'd']);
    const result = reorderColumns(columns, 'col-0', 'col-2');
    expect(result.map((c) => c.name)).toEqual(['b', 'c', 'a', 'd']);
  });

  it('moves a column backward (dragged up the list)', () => {
    const columns = makeColumns(['a', 'b', 'c', 'd']);
    const result = reorderColumns(columns, 'col-3', 'col-1');
    expect(result.map((c) => c.name)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('is a no-op when dropped on itself', () => {
    const columns = makeColumns(['a', 'b', 'c']);
    const result = reorderColumns(columns, 'col-1', 'col-1');
    expect(result).toBe(columns);
  });

  it('is a no-op when the source id does not exist', () => {
    const columns = makeColumns(['a', 'b', 'c']);
    const result = reorderColumns(columns, 'missing', 'col-1');
    expect(result).toBe(columns);
  });

  it('is a no-op when the target id does not exist', () => {
    const columns = makeColumns(['a', 'b', 'c']);
    const result = reorderColumns(columns, 'col-0', 'missing');
    expect(result).toBe(columns);
  });

  it('does not mutate the original array', () => {
    const columns = makeColumns(['a', 'b', 'c']);
    const original = [...columns];
    reorderColumns(columns, 'col-0', 'col-2');
    expect(columns).toEqual(original);
  });
});
