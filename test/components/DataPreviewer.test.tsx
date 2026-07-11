// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import DataPreviewer from '../../src/components/DataPreviewer';
import { TableDefinition, OutputFormat } from '../../src/types';

function makeTable(): TableDefinition {
  return {
    id: 'tbl-1',
    name: 'Patients',
    rowCount: 5,
    columns: [
      { id: 'c1', name: 'patient_id', type: 'sequence', generator: 'system.sequence', config: {} },
      { id: 'c2', name: 'first_name', type: 'faker', generator: 'person.firstName', config: {} },
    ],
  };
}

// A stable, module-level empty array -- the component's `customVocabularies`
// prop defaults to a fresh `[]` on every call if omitted, which would look
// like a changed dependency on every internal re-render (e.g. a tab click)
// and retrigger the preview-generation effect indefinitely. Passing this
// same reference explicitly keeps re-renders from looping back into the
// loading state.
const EMPTY_VOCABULARIES: never[] = [];

function baseProps(overrides: Partial<React.ComponentProps<typeof DataPreviewer>> = {}) {
  const table = makeTable();
  return {
    table,
    allTables: [table],
    activeSetId: 'set-1',
    rowCountMultiplier: 1,
    outputFormat: 'csv' as OutputFormat,
    onUpdateFormat: vi.fn(),
    includeHeader: true,
    onUpdateIncludeHeader: vi.fn(),
    customVocabularies: EMPTY_VOCABULARIES,
    ...overrides,
  };
}

describe('DataPreviewer', () => {
  it('enables the Include Header Row checkbox when the format is csv', () => {
    render(<DataPreviewer {...baseProps({ outputFormat: 'csv' })} />);
    const checkbox = screen.getByRole('checkbox', { name: /include header row/i });
    expect(checkbox).toBeEnabled();
    expect(checkbox).toBeChecked();
  });

  it('disables the Include Header Row checkbox when the format is json (Sprint 4 regression)', () => {
    render(<DataPreviewer {...baseProps({ outputFormat: 'json' })} />);
    const checkbox = screen.getByRole('checkbox', { name: /include header row/i });
    expect(checkbox).toBeDisabled();
  });

  it('re-enables the checkbox when switching from json back to csv', () => {
    const props = baseProps({ outputFormat: 'json' });
    const { rerender } = render(<DataPreviewer {...props} />);
    expect(screen.getByRole('checkbox', { name: /include header row/i })).toBeDisabled();

    rerender(<DataPreviewer {...props} outputFormat="csv" />);
    expect(screen.getByRole('checkbox', { name: /include header row/i })).toBeEnabled();
  });

  it('calls onUpdateFormat with the new value when the format select changes', () => {
    const props = baseProps();
    render(<DataPreviewer {...props} />);
    const select = screen.getByRole('combobox');
    fireEvent.change(select, { target: { value: 'json' } });
    expect(props.onUpdateFormat).toHaveBeenCalledWith('json');
  });

  it("the Developer Mock API tab's single-table URL reflects the table name and current format", async () => {
    render(<DataPreviewer {...baseProps({ outputFormat: 'pipe' })} />);
    await waitFor(() => expect(screen.queryByText(/Synthesizing/)).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /developer mock api/i }));

    const urlInput = screen.getByDisplayValue(/\/api\/mock\/Patients/) as HTMLInputElement;
    expect(urlInput.value).toContain('/api/mock/Patients');
    expect(urlInput.value).toContain('format=pipe');
  });

  it('appends includeHeader=false to the mock API URL only when a delimited format has the checkbox unchecked', async () => {
    render(<DataPreviewer {...baseProps({ outputFormat: 'csv', includeHeader: false })} />);
    await waitFor(() => expect(screen.queryByText(/Synthesizing/)).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /developer mock api/i }));

    const urlInput = screen.getByDisplayValue(/\/api\/mock\/Patients/) as HTMLInputElement;
    expect(urlInput.value).toContain('includeHeader=false');
  });
});
