// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import App from '../../src/App';

// Force the "offline" code path in App.tsx's fetchLayouts useEffect (its
// catch branch), so the component falls back deterministically to
// HEALTHCARE_TEMPLATES + localStorage instead of depending on a real server.
beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('network disabled in tests')));
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App Sets wiring', () => {
  it('loads with the default Set active and its tables visible in the sidebar', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('Default Set')).toBeInTheDocument());
    // "Patients" also appears in the Schema Designer header and preview grid,
    // so assert there's at least one match rather than a single unique one.
    expect(screen.getAllByText('Patients').length).toBeGreaterThan(0);
  });

  it('adding a new Set increases the Table Sets pill count and switches the active Set', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('Default Set')).toBeInTheDocument());

    fireEvent.click(screen.getByTitle('Add a new Set'));

    await waitFor(() => expect(screen.getByText(/^Set 2$/)).toBeInTheDocument());
    // The new Set's starter table ("new_table") becomes the active table,
    // shown in both the sidebar list and the Schema Designer header.
    expect(screen.getAllByText('new_table').length).toBeGreaterThan(0);
  });

  it('deleting the last remaining Set is a no-op (delete button disabled)', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('Default Set')).toBeInTheDocument());

    const deleteButtons = screen.getAllByTitle('Delete set');
    expect(deleteButtons).toHaveLength(1);
    expect(deleteButtons[0]).toBeDisabled();
  });

  it('deleting a non-active Set removes its pill and keeps the active Set selected', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByText('Default Set')).toBeInTheDocument());

    fireEvent.click(screen.getByTitle('Add a new Set'));
    await waitFor(() => expect(screen.getByText(/^Set 2$/)).toBeInTheDocument());

    // "Set 2" is now active; deleting "Default Set" (not active) should just remove its pill.
    const defaultSetPill = screen.getByText('Default Set').closest('div')!;
    fireEvent.click(within(defaultSetPill).getByTitle('Delete set'));

    await waitFor(() => expect(screen.queryByText('Default Set')).not.toBeInTheDocument());
    expect(screen.getByText(/^Set 2$/)).toBeInTheDocument();
  });
});
