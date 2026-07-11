// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import SchemaDesigner from '../../src/components/SchemaDesigner';
import { TableDefinition } from '../../src/types';

function makeTable(): TableDefinition {
  return {
    id: 'tbl-1',
    name: 'Patients',
    rowCount: 10,
    columns: [
      { id: 'col-1', name: 'patient_id', type: 'sequence', generator: 'system.sequence', config: {} },
      { id: 'col-2', name: 'first_name', type: 'faker', generator: 'person.firstName', config: {} },
    ],
  };
}

describe('SchemaDesigner', () => {
  it('does not render row-number badges next to columns (Sprint 2 regression)', () => {
    render(<SchemaDesigner table={makeTable()} allTables={[makeTable()]} onUpdateColumns={vi.fn()} />);
    expect(screen.queryByText('#1')).not.toBeInTheDocument();
    expect(screen.queryByText('#2')).not.toBeInTheDocument();
  });

  it('renders one drag handle per column (Sprint 3 regression)', () => {
    const table = makeTable();
    render(<SchemaDesigner table={table} allTables={[table]} onUpdateColumns={vi.fn()} />);
    const handles = screen.getAllByTitle('Drag to reorder');
    expect(handles).toHaveLength(table.columns.length);
  });

  it('calls onUpdateColumns with an additional column when "Add Column" is clicked', () => {
    const table = makeTable();
    const onUpdateColumns = vi.fn();
    render(<SchemaDesigner table={table} allTables={[table]} onUpdateColumns={onUpdateColumns} />);

    fireEvent.click(screen.getByRole('button', { name: /add column/i }));

    expect(onUpdateColumns).toHaveBeenCalledTimes(1);
    const updated = onUpdateColumns.mock.calls[0][0];
    expect(updated).toHaveLength(table.columns.length + 1);
  });

  it('calls onUpdateColumns with the column removed when its delete button is clicked', () => {
    const table = makeTable();
    const onUpdateColumns = vi.fn();
    render(<SchemaDesigner table={table} allTables={[table]} onUpdateColumns={onUpdateColumns} />);

    const deleteButtons = screen.getAllByTitle('Delete column');
    fireEvent.click(deleteButtons[0]);

    expect(onUpdateColumns).toHaveBeenCalledTimes(1);
    const updated = onUpdateColumns.mock.calls[0][0];
    expect(updated).toHaveLength(table.columns.length - 1);
    expect(updated.find((c: any) => c.id === 'col-1')).toBeUndefined();
  });

  it('switches a column to SQL Composite Formula when selected from the Strategy dropdown', () => {
    const table = makeTable();
    const onUpdateColumns = vi.fn();
    render(<SchemaDesigner table={table} allTables={[table]} onUpdateColumns={onUpdateColumns} />);

    const strategySelects = screen.getAllByRole('combobox');
    // The first combobox rendered belongs to the first column (patient_id).
    fireEvent.change(strategySelects[0], { target: { value: 'sql' } });

    expect(onUpdateColumns).toHaveBeenCalledTimes(1);
    const updated = onUpdateColumns.mock.calls[0][0];
    expect(updated.find((c: any) => c.id === 'col-1').type).toBe('sql');
  });
});
