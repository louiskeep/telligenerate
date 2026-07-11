// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TemplateSidebar from '../../src/components/TemplateSidebar';
import { TableDefinition, SavedLayout, TableSet } from '../../src/types';

function makeTable(overrides: Partial<TableDefinition> = {}): TableDefinition {
  return {
    id: 'tbl-1',
    name: 'patients',
    rowCount: 50,
    columns: [{ id: 'c1', name: 'id', type: 'sequence', generator: 'system.sequence', config: {} }],
    ...overrides,
  };
}

function makeSet(overrides: Partial<TableSet> = {}): TableSet {
  return { id: 'set-1', name: 'Default Set', tables: [makeTable()], ...overrides };
}

function makeLayout(overrides: Partial<SavedLayout> = {}): SavedLayout {
  return {
    id: 'layout-1',
    name: 'Test Layout',
    description: 'A test layout',
    sets: [makeSet()],
    createdAt: new Date(0).toISOString(),
    ...overrides,
  };
}

function baseProps() {
  const layout = makeLayout();
  return {
    tables: layout.sets[0].tables,
    selectedTableId: layout.sets[0].tables[0].id,
    layouts: [layout],
    activeLayoutId: layout.id,
    sets: layout.sets,
    activeSetId: layout.sets[0].id,
    rowCountMultiplier: 1,
    onSelectTable: vi.fn(),
    onAddTable: vi.fn(),
    onDeleteTable: vi.fn(),
    onSelectSet: vi.fn(),
    onAddSet: vi.fn(),
    onDeleteSet: vi.fn(),
    onRenameSet: vi.fn(),
    onLoadLayout: vi.fn(),
    onSaveLayout: vi.fn().mockResolvedValue(undefined),
    onImportLayout: vi.fn(),
    onNewLayout: vi.fn(),
    onUpdateMultiplier: vi.fn(),
    onUpdateTableName: vi.fn(),
    onUpdateTableRowCount: vi.fn(),
  };
}

describe('TemplateSidebar', () => {
  it('double-clicking a table name reveals an editable input and commits the cleaned name on blur', () => {
    const props = baseProps();
    render(<TemplateSidebar {...props} />);

    const nameLabel = screen.getByText('patients');
    fireEvent.doubleClick(nameLabel);

    const input = screen.getByDisplayValue('patients');
    fireEvent.change(input, { target: { value: 'new name!!' } });
    fireEvent.blur(input);

    expect(props.onUpdateTableName).toHaveBeenCalledWith('tbl-1', 'newname');
  });

  it('cancels a table rename on Escape without committing', () => {
    const props = baseProps();
    render(<TemplateSidebar {...props} />);

    fireEvent.doubleClick(screen.getByText('patients'));
    const input = screen.getByDisplayValue('patients');
    fireEvent.change(input, { target: { value: 'discarded' } });
    fireEvent.keyDown(input, { key: 'Escape' });

    expect(props.onUpdateTableName).not.toHaveBeenCalled();
    expect(screen.getByText('patients')).toBeInTheDocument();
  });

  it('double-clicking a Table Set pill reveals an editable input and commits the new name on blur', () => {
    const props = baseProps();
    render(<TemplateSidebar {...props} />);

    const setLabel = screen.getByText('Default Set');
    fireEvent.doubleClick(setLabel);

    const input = screen.getByDisplayValue('Default Set');
    fireEvent.change(input, { target: { value: 'Renamed Set' } });
    fireEvent.blur(input);

    expect(props.onRenameSet).toHaveBeenCalledWith('set-1', 'Renamed Set');
  });
});
