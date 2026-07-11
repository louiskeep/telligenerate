import { describe, it, expect } from 'vitest';
import { convertToCSV, formatTableOutput } from '../src/utils/dataGeneratorEngine';
import { ColumnDefinition } from '../src/types';

const rows = [
  { id: 1, name: 'Alice' },
  { id: 2, name: 'Bob' },
];

const columns: ColumnDefinition[] = [
  { id: 'c1', name: 'id', type: 'sequence', generator: 'system.sequence', config: {} },
  { id: 'c2', name: 'name', type: 'faker', generator: 'person.firstName', config: {} },
];

describe('convertToCSV includeHeader option', () => {
  it('includes the header row by default (no third argument)', () => {
    const csv = convertToCSV(rows, ',');
    expect(csv.split('\n')[0]).toBe('id,name');
    expect(csv.split('\n')).toHaveLength(3);
  });

  it('includes the header row when includeHeader is explicitly true', () => {
    const csv = convertToCSV(rows, ',', true);
    expect(csv.split('\n')[0]).toBe('id,name');
  });

  it('omits the header row when includeHeader is false', () => {
    const csv = convertToCSV(rows, ',', false);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('1,Alice');
  });

  it('applies to the pipe delimiter too', () => {
    const piped = convertToCSV(rows, '|', false);
    const lines = piped.split('\n');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toBe('1|Alice');
  });
});

describe('formatTableOutput includeHeader option', () => {
  it('defaults to including the header for csv', () => {
    const output = formatTableOutput('People', rows, columns, 'csv');
    expect(output.split('\n')[0]).toBe('id,name');
  });

  it('omits the header for csv when includeHeader is false', () => {
    const output = formatTableOutput('People', rows, columns, 'csv', false);
    expect(output.split('\n')[0]).toBe('1,Alice');
  });

  it('omits the header for pipe when includeHeader is false', () => {
    const output = formatTableOutput('People', rows, columns, 'pipe', false);
    expect(output.split('\n')[0]).toBe('1|Alice');
  });

  it('ignores includeHeader=false for json (no header concept)', () => {
    const output = formatTableOutput('People', rows, columns, 'json', false);
    expect(JSON.parse(output)).toEqual(rows);
  });

  it('ignores includeHeader=false for sql (column names are per-statement, not a header row)', () => {
    const output = formatTableOutput('People', rows, columns, 'sql', false);
    expect(output).toContain('INSERT INTO People (id, name) VALUES (1, \'Alice\');');
  });

  it('ignores includeHeader=false for fixedWidth (never had a header row)', () => {
    const withHeaderFlag = formatTableOutput('People', rows, columns, 'fixedWidth', false);
    const withoutHeaderFlag = formatTableOutput('People', rows, columns, 'fixedWidth', true);
    expect(withHeaderFlag).toBe(withoutHeaderFlag);
  });
});
