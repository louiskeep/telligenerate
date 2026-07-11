import { ColumnDefinition } from '../types';

// Moves the column with id `sourceId` to sit where `targetId` currently sits,
// shifting everything in between. No-op (returns the same array reference) if
// either id is missing or the drag was dropped on itself.
export function reorderColumns(
  columns: ColumnDefinition[],
  sourceId: string,
  targetId: string
): ColumnDefinition[] {
  if (sourceId === targetId) return columns;

  const sourceIndex = columns.findIndex((c) => c.id === sourceId);
  const targetIndex = columns.findIndex((c) => c.id === targetId);
  if (sourceIndex === -1 || targetIndex === -1) return columns;

  const result = [...columns];
  const [moved] = result.splice(sourceIndex, 1);
  result.splice(targetIndex, 0, moved);
  return result;
}
