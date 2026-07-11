import React, { useState } from 'react';
import { Plus, Trash2, Settings2, Search, Code, Link2, ShieldAlert, HelpCircle, GripVertical } from 'lucide-react';
import { TableDefinition, ColumnDefinition, CustomVocabulary } from '../types';
import { GENERATORS } from '../utils/fakerGenerators';
import { getFakerCatalog, listFakerModules } from '../utils/fakerCatalog';
import { reorderColumns } from '../utils/columnReorder';
import HintsModal from './HintsModal';

interface SchemaDesignerProps {
  table: TableDefinition;
  allTables: TableDefinition[];
  onUpdateColumns: (cols: ColumnDefinition[]) => void;
  customVocabularies?: CustomVocabulary[];
}

export default function SchemaDesigner({
  table,
  allTables,
  onUpdateColumns,
  customVocabularies = [],
}: SchemaDesignerProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeSettingsColId, setActiveSettingsColId] = useState<string | null>(null);
  const [showSqlReference, setShowSqlReference] = useState(false);
  const [draggedColumnId, setDraggedColumnId] = useState<string | null>(null);
  const [dragOverColumnId, setDragOverColumnId] = useState<string | null>(null);

  // Faker sub-select: per-column choice between the curated healthcare
  // presets and the full faker.js library, plus which module is browsed
  // while in "full library" mode.
  const [fakerModeOverride, setFakerModeOverride] = useState<Record<string, 'curated' | 'full'>>({});
  const [fakerModuleOverride, setFakerModuleOverride] = useState<Record<string, string>>({});
  const fakerCatalog = getFakerCatalog();
  const fakerModules = listFakerModules();
  const isCuratedGeneratorKey = (key: string) => GENERATORS.some((g) => g.key === key);

  // Filter other tables for foreign key selections (excluding current table)
  const otherTables = allTables.filter((t) => t.id !== table.id);

  const handleAddColumn = () => {
    const newCol: ColumnDefinition = {
      id: `col-${Date.now()}-${Math.random().toString(36).substring(2, 5)}`,
      name: `column_${table.columns.length + 1}`,
      type: 'faker',
      generator: 'person.firstName',
      config: {
        width: 15,
        paddingChar: ' ',
        paddingAlign: 'left',
      },
    };
    onUpdateColumns([...table.columns, newCol]);
  };

  const handleUpdateColumn = (colId: string, updates: Partial<ColumnDefinition>) => {
    const updated = table.columns.map((col) => {
      if (col.id === colId) {
        // Handle nested configs correctly
        if (updates.config) {
          return {
            ...col,
            ...updates,
            config: { ...col.config, ...updates.config },
          };
        }
        return { ...col, ...updates };
      }
      return col;
    });
    onUpdateColumns(updated);
  };

  const handleDeleteColumn = (colId: string) => {
    const updated = table.columns.filter((col) => col.id !== colId);
    onUpdateColumns(updated);
  };

  const handleColumnDragStart = (e: React.DragEvent, colId: string) => {
    setDraggedColumnId(colId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', colId);
  };

  const handleColumnDragOver = (e: React.DragEvent, colId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (draggedColumnId && draggedColumnId !== colId) {
      setDragOverColumnId(colId);
    }
  };

  const handleColumnDrop = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    // Read the source id from dataTransfer rather than the draggedColumnId
    // state var -- state updates from dragstart may not have flushed/
    // re-rendered by the time dragover/drop fire, but dataTransfer is set
    // synchronously on the native event and is always current.
    const sourceId = e.dataTransfer.getData('text/plain') || draggedColumnId;
    setDraggedColumnId(null);
    setDragOverColumnId(null);
    if (!sourceId) return;
    onUpdateColumns(reorderColumns(table.columns, sourceId, targetColId));
  };

  const handleColumnDragEnd = () => {
    setDraggedColumnId(null);
    setDragOverColumnId(null);
  };

  const filteredGenerators = GENERATORS.filter((g) =>
    g.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.key.toLowerCase().includes(searchQuery.toLowerCase()) ||
    g.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex flex-col flex-1 bg-[#f8fafc] p-6 min-h-0 overflow-y-auto">
      {/* Header and Add Column action */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 mb-5">
        <div>
          <h2 className="text-lg font-bold text-slate-800 tracking-tight flex items-center gap-2">
            Schema Designer: <span className="font-mono text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded border border-blue-100 text-xs font-semibold">{table.name}</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Build and arrange columns for this table. Drag & drop is pre-configured via sequence placement.
          </p>
        </div>

        <button
          onClick={handleAddColumn}
          className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-500 active:bg-blue-750 text-white text-xs font-bold uppercase tracking-wider rounded shadow-xs transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Column
        </button>
      </div>

      {/* Main Designer Grid */}
      <div className="flex flex-col gap-3 flex-1 min-h-0">
        {table.columns.length === 0 ? (
          <div className="flex-1 border-2 border-dashed border-slate-200 rounded-xl flex flex-col items-center justify-center p-8 text-center bg-slate-50/50">
            <div className="p-3 bg-slate-100 text-slate-400 rounded-full mb-3">
              <Plus className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-slate-700">No columns defined yet</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              Your generated tables require structured columns. Click "Add Column" above to get started.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5">
            {table.columns.map((col) => {
              const showSettings = activeSettingsColId === col.id;
              const isFK = !!col.config.foreignKeyTable;

              // Faker sub-select derived state (used by both the Strategy
              // selector and the generator config column below).
              const fakerMode = fakerModeOverride[col.id] ?? (isCuratedGeneratorKey(col.generator) ? 'curated' : 'full');
              const currentCatalogEntry = fakerCatalog.find((e) => e.key === col.generator);
              const selectedFakerModule = fakerModuleOverride[col.id] ?? currentCatalogEntry?.module ?? fakerModules[0];
              const methodsInFakerModule = fakerCatalog.filter((e) => e.module === selectedFakerModule);
              const selectedFakerMethodKey = methodsInFakerModule.some((e) => e.key === col.generator)
                ? col.generator
                : methodsInFakerModule[0]?.key || '';

              const isDragging = draggedColumnId === col.id;
              const isDragTarget = dragOverColumnId === col.id && draggedColumnId !== col.id;

              return (
                <div
                  key={col.id}
                  onDragOver={(e) => handleColumnDragOver(e, col.id)}
                  onDrop={(e) => handleColumnDrop(e, col.id)}
                  className={`flex flex-col border rounded-xl transition-all ${isDragging ? 'opacity-40' : ''} ${
                    isDragTarget
                      ? 'border-blue-400 ring-2 ring-blue-200'
                      : showSettings
                        ? 'border-blue-500/40 bg-blue-50/10 shadow-sm shadow-slate-100'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3 p-4">
                    {/* Drag handle & Name input */}
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div
                        draggable
                        onDragStart={(e) => handleColumnDragStart(e, col.id)}
                        onDragEnd={handleColumnDragEnd}
                        className="text-slate-300 hover:text-slate-500 cursor-grab active:cursor-grabbing shrink-0"
                        title="Drag to reorder"
                      >
                        <GripVertical size={14} />
                      </div>

                      <div className="flex-1 min-w-0">
                        <input
                          type="text"
                          value={col.name}
                          onChange={(e) =>
                            handleUpdateColumn(col.id, {
                              name: e.target.value.replace(/[^a-zA-Z0-9_]/g, ''),
                            })
                          }
                          className="w-full bg-transparent font-mono text-xs font-semibold text-slate-800 border-b border-transparent hover:border-slate-300 focus:border-blue-500 focus:outline-none pb-0.5"
                          placeholder="column_name"
                          title="Only alphanumeric characters and underscores allowed"
                        />
                      </div>
                    </div>

                    {/* Generator Type / Strategy Selector */}
                    <div className="w-44 shrink-0">
                      <select
                        value={col.type === 'faker' ? (fakerMode === 'curated' ? 'faker-curated' : 'faker-full') : col.type}
                        onChange={(e) => {
                          const val = e.target.value;
                          if (val === 'faker-curated' || val === 'faker-full') {
                            const mode = val === 'faker-curated' ? 'curated' : 'full';
                            setFakerModeOverride((prev) => ({ ...prev, [col.id]: mode }));
                            const defaultGenerator =
                              mode === 'curated'
                                ? isCuratedGeneratorKey(col.generator)
                                  ? col.generator
                                  : GENERATORS[0].key
                                : currentCatalogEntry
                                  ? col.generator
                                  : fakerCatalog[0].key;
                            handleUpdateColumn(col.id, { type: 'faker', generator: defaultGenerator });
                          } else {
                            handleUpdateColumn(col.id, {
                              type: val as any,
                              generator: 'system.' + val,
                            });
                          }
                        }}
                        className="w-full text-xs bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-slate-700 font-semibold"
                      >
                        <option value="faker-curated">Healthcare Presets</option>
                        <option value="faker-full">Full Faker Library</option>
                        <option value="sql">SQL Composite Formula</option>
                        <option value="sequence">Auto-Sequence #</option>
                        <option value="constant">Constant Value</option>
                        <option value="reference">Reference Vocabulary</option>
                      </select>
                    </div>

                    {/* Dynamic Generator Configurations based on Type */}
                    <div className="w-80 shrink-0 min-w-0">
                      {col.type === 'faker' && !isFK && fakerMode === 'curated' && (
                        <select
                          value={col.generator}
                          onChange={(e) => handleUpdateColumn(col.id, { generator: e.target.value })}
                          className="w-full text-xs bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 text-slate-700 truncate font-mono"
                        >
                          {/* Grouping Generators by Category */}
                          {['Patient', 'Provider', 'Clinical', 'Financial', 'System'].map((cat) => (
                            <optgroup label={`${cat} Fields`} key={cat}>
                              {GENERATORS.filter((g) => g.category === cat).map((g) => (
                                <option value={g.key} key={g.key}>
                                  {g.label} ({g.key})
                                </option>
                              ))}
                            </optgroup>
                          ))}
                        </select>
                      )}

                      {col.type === 'faker' && !isFK && fakerMode === 'full' && (
                        <div className="flex gap-1">
                          <select
                            value={selectedFakerModule}
                            onChange={(e) => {
                              const mod = e.target.value;
                              setFakerModuleOverride((prev) => ({ ...prev, [col.id]: mod }));
                              const firstMethodKey = fakerCatalog.find((en) => en.module === mod)?.key;
                              if (firstMethodKey) handleUpdateColumn(col.id, { generator: firstMethodKey });
                            }}
                            title="Faker module"
                            className="w-24 shrink-0 text-[11px] bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg px-1.5 py-1.5 focus:outline-none focus:border-blue-500 text-slate-700 font-mono"
                          >
                            {fakerModules.map((m) => (
                              <option value={m} key={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <select
                            value={selectedFakerMethodKey}
                            onChange={(e) => handleUpdateColumn(col.id, { generator: e.target.value })}
                            title="Faker method"
                            className="flex-1 min-w-0 text-[11px] bg-slate-50 hover:bg-slate-100/80 border border-slate-200 rounded-lg px-1.5 py-1.5 focus:outline-none focus:border-blue-500 text-slate-700 truncate font-mono"
                          >
                            {methodsInFakerModule.map((e) => (
                              <option value={e.key} key={e.key}>
                                {e.method}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {col.type === 'faker' && isFK && (
                        <div className="flex items-center gap-1.5 text-xs text-sky-600 bg-sky-50 px-2.5 py-1.5 rounded-lg border border-sky-100 font-semibold font-mono">
                          <Link2 className="h-3.5 w-3.5 shrink-0" />
                          <span>FK: {col.config.foreignKeyTable}.{col.config.foreignKeyColumn}</span>
                        </div>
                      )}

                      {col.type === 'sql' && (
                        <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2 py-1 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500">
                          <Code className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <input
                            type="text"
                            value={col.config.formula || ''}
                            onChange={(e) => handleUpdateColumn(col.id, { config: { formula: e.target.value } })}
                            className="w-full bg-transparent text-xs font-mono text-blue-700 placeholder-slate-400 focus:outline-none"
                            placeholder="CONCAT('MEM-', last_name)"
                          />
                          <button
                            type="button"
                            onClick={() => setShowSqlReference(true)}
                            className="p-0.5 text-slate-400 hover:text-blue-600 rounded-full transition-colors shrink-0"
                            title="SQL expression quick reference"
                          >
                            <HelpCircle className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}

                      {col.type === 'constant' && (
                        <input
                          type="text"
                          value={col.config.constantValue || ''}
                          onChange={(e) => handleUpdateColumn(col.id, { config: { constantValue: e.target.value } })}
                          className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 font-mono"
                          placeholder="Enter constant value"
                        />
                      )}

                      {col.type === 'sequence' && (
                        <div className="text-xs text-slate-400 italic px-2 py-1">
                          Auto increments (1, 2, 3...) on generation
                        </div>
                      )}

                      {col.type === 'reference' && isFK && (
                        <div className="flex items-center gap-1.5 text-xs text-sky-600 bg-sky-50 px-2.5 py-1.5 rounded-lg border border-sky-100 font-semibold font-mono">
                          <Link2 className="h-3.5 w-3.5 shrink-0" />
                          <span>FK: {col.config.foreignKeyTable}.{col.config.foreignKeyColumn}</span>
                        </div>
                      )}

                      {col.type === 'reference' && !isFK && (
                        <select
                          value={col.config.customVocabularyId || ''}
                          onChange={(e) => handleUpdateColumn(col.id, { config: { customVocabularyId: e.target.value } })}
                          className="w-full text-xs bg-indigo-50/50 hover:bg-indigo-50 border border-indigo-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-indigo-500 text-indigo-700 font-bold"
                        >
                          <option value="">-- Select Reference List --</option>
                          {customVocabularies?.map((v) => (
                            <option value={v.id} key={v.id}>
                              {v.name} ({v.values.length} items)
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {/* Operational Actions */}
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        onClick={() => setActiveSettingsColId(showSettings ? null : col.id)}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          showSettings
                            ? 'bg-blue-600 border-blue-600 text-white shadow-sm'
                            : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-slate-800 hover:bg-slate-100/80'
                        }`}
                        title="Advanced column settings"
                      >
                        <Settings2 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        onClick={() => handleDeleteColumn(col.id)}
                        className="p-1.5 bg-slate-50 hover:bg-rose-50 border border-slate-200 text-slate-400 hover:text-rose-500 rounded-lg transition-colors"
                        title="Delete column"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Advanced Settings Drawer */}
                  {showSettings && (
                    <div className="px-4 pb-4 pt-1.5 border-t border-slate-150 bg-slate-50/50 rounded-b-xl grid grid-cols-1 md:grid-cols-3 gap-5">
                      {/* Section 1: Formatting / Fixed Width Width */}
                      <div className="flex flex-col gap-2 p-3 bg-white rounded-lg border border-slate-200/60">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                          Fixed-Width Output
                        </span>
                        
                        <div className="grid grid-cols-2 gap-2 mt-1">
                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-slate-500">Char Width</label>
                            <input
                              type="number"
                              min="1"
                              max="200"
                              value={col.config.width || 15}
                              onChange={(e) =>
                                handleUpdateColumn(col.id, {
                                  config: { width: parseInt(e.target.value, 10) || 15 },
                                })
                              }
                              className="bg-slate-50 text-xs px-2 py-1 rounded border border-slate-200 font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                            />
                          </div>

                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-slate-500">Pad Char</label>
                            <input
                              type="text"
                              maxLength={1}
                              value={col.config.paddingChar || ' '}
                              onChange={(e) =>
                                handleUpdateColumn(col.id, {
                                  config: { paddingChar: e.target.value || ' ' },
                                })
                              }
                              className="bg-slate-50 text-xs px-2 py-1 rounded border border-slate-200 text-center font-mono text-slate-700 focus:outline-none focus:border-blue-500"
                            />
                          </div>
                        </div>

                        <div className="flex flex-col gap-1 mt-1">
                          <label className="text-[10px] text-slate-500">Alignment</label>
                          <div className="grid grid-cols-2 gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200">
                            <button
                              type="button"
                              onClick={() => handleUpdateColumn(col.id, { config: { paddingAlign: 'left' } })}
                              className={`text-[10px] font-semibold py-0.5 rounded transition-all ${
                                col.config.paddingAlign === 'left' || !col.config.paddingAlign
                                  ? 'bg-white shadow text-slate-700'
                                  : 'text-slate-400 hover:text-slate-600'
                              }`}
                            >
                              Left
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUpdateColumn(col.id, { config: { paddingAlign: 'right' } })}
                              className={`text-[10px] font-semibold py-0.5 rounded transition-all ${
                                col.config.paddingAlign === 'right'
                                  ? 'bg-white shadow text-slate-700'
                                  : 'text-slate-400 hover:text-slate-600'
                              }`}
                            >
                              Right
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Section 2: Relational Integrity (Foreign Keys) */}
                      <div className="flex flex-col gap-2 p-3 bg-white rounded-lg border border-slate-200/60">
                        <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono flex items-center gap-1">
                          Referential Integrity
                        </span>

                        <div className="flex flex-col gap-1.5 mt-1">
                          <label className="text-[10px] text-slate-500">Reference Parent Table</label>
                          <select
                             value={col.config.foreignKeyTable || ''}
                             onChange={(e) => {
                               const tblName = e.target.value;
                               const matchedTbl = allTables.find((t) => t.name === tblName);
                               const colName = matchedTbl && matchedTbl.columns.length > 0 
                                 ? matchedTbl.columns[0].name 
                                 : '';
                               
                               handleUpdateColumn(col.id, {
                                 config: {
                                   foreignKeyTable: tblName || undefined,
                                   foreignKeyColumn: colName || undefined,
                                 },
                               });
                             }}
                             className="bg-slate-50 text-xs px-2 py-1 rounded border border-slate-200 text-slate-600 focus:outline-none focus:border-blue-500"
                          >
                            <option value="">-- No Relation --</option>
                            {otherTables.map((t) => (
                              <option value={t.name} key={t.id}>
                                {t.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        {col.config.foreignKeyTable && (
                          <div className="flex flex-col gap-1">
                            <label className="text-[10px] text-slate-500">Parent Key Column</label>
                            <select
                              value={col.config.foreignKeyColumn || ''}
                              onChange={(e) =>
                                handleUpdateColumn(col.id, {
                                  config: { foreignKeyColumn: e.target.value },
                                })
                              }
                              className="bg-slate-50 text-xs px-2 py-1 rounded border border-slate-200 text-slate-600 font-mono focus:outline-none focus:border-blue-500"
                            >
                              {allTables
                                .find((t) => t.name === col.config.foreignKeyTable)
                                ?.columns.map((c) => (
                                  <option value={c.name} key={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        )}

                        {col.config.foreignKeyTable && (() => {
                          const existingGroups = Array.from(
                            new Set(
                              table.columns
                                .filter((c) => c.id !== col.id && c.config.foreignKeyTable === col.config.foreignKeyTable && c.config.relationshipGroup)
                                .map((c) => c.config.relationshipGroup as string)
                            )
                          );
                          const datalistId = `relgroup-${col.id}`;
                          return (
                            <div className="flex flex-col gap-1">
                              <label className="text-[10px] text-slate-500">Relationship Group (optional)</label>
                              <input
                                type="text"
                                list={datalistId}
                                value={col.config.relationshipGroup || ''}
                                onChange={(e) =>
                                  handleUpdateColumn(col.id, {
                                    config: { relationshipGroup: e.target.value || undefined },
                                  })
                                }
                                placeholder="e.g. patient-identity"
                                className="bg-slate-50 text-xs px-2 py-1 rounded border border-slate-200 text-slate-600 font-mono focus:outline-none focus:border-blue-500"
                              />
                              <datalist id={datalistId}>
                                {existingGroups.map((g) => (
                                  <option value={g} key={g} />
                                ))}
                              </datalist>
                            </div>
                          );
                        })()}

                        <p className="text-[10px] text-slate-400 leading-snug mt-0.5">
                          Injects randomized primary keys pulled directly from parent records to preserve structural validation.
                          Give two or more columns referencing the same table the SAME Relationship Group label to lock
                          them to one consistent parent row per record (e.g. patient_id + patient_last_name both
                          describing "this patient"). Leave blank for independent relationships to the same table (e.g.
                          primary_provider_id vs referring_provider_id).
                        </p>
                      </div>

                      {/* Section 3: Nullability & Generator Formulas / Metadata */}
                      <div className="flex flex-col gap-2 p-3 bg-white rounded-lg border border-slate-200/60 justify-between">
                        <div>
                          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider font-mono">
                            Nullability & Affixes
                          </span>

                          <div className="flex items-center gap-1.5 mt-2">
                            <input
                              type="checkbox"
                              id={`null-${col.id}`}
                              checked={!!col.config.nullable}
                              onChange={(e) =>
                                handleUpdateColumn(col.id, {
                                  config: { nullable: e.target.checked, nullPercentage: e.target.checked ? 15 : undefined },
                                })
                              }
                              className="accent-blue-650 h-3.5 w-3.5 rounded border-slate-300"
                            />
                            <label htmlFor={`null-${col.id}`} className="text-xs text-slate-600 font-medium">
                              Support Null Values
                            </label>
                          </div>

                          {col.config.nullable && (
                            <div className="flex flex-col gap-1 mt-2">
                              <div className="flex justify-between text-[10px] text-slate-500">
                                <span>Null Probability:</span>
                                <span className="font-semibold text-slate-700">{col.config.nullPercentage || 15}%</span>
                              </div>
                              <input
                                type="range"
                                min="1"
                                max="100"
                                value={col.config.nullPercentage || 15}
                                onChange={(e) =>
                                  handleUpdateColumn(col.id, {
                                    config: { nullPercentage: parseInt(e.target.value, 10) },
                                  })
                                }
                                className="w-full accent-blue-500 h-1 bg-slate-100 rounded-lg"
                              />
                            </div>
                          )}
                        </div>

                        {/* Extra numeric configuration helper */}
                        {col.type === 'faker' && (col.generator.includes('Amount') || col.generator.includes('Bp') || col.generator.includes('Heart') || col.generator.includes('Temp')) && (
                          <div className="mt-1 border-t border-slate-100 pt-1.5 grid grid-cols-2 gap-2">
                            <div className="flex flex-col gap-0.5">
                              <label className="text-[9px] text-slate-400 font-mono uppercase">Min Val</label>
                              <input
                                type="number"
                                value={col.config.min !== undefined ? col.config.min : ''}
                                onChange={(e) => handleUpdateColumn(col.id, { config: { min: e.target.value === '' ? undefined : Number(e.target.value) } })}
                                className="bg-slate-50 text-[10px] px-1.5 py-0.5 rounded border border-slate-200 text-slate-700 font-mono focus:outline-none focus:border-blue-500"
                                placeholder="Min"
                              />
                            </div>
                            <div className="flex flex-col gap-0.5">
                              <label className="text-[9px] text-slate-400 font-mono uppercase">Max Val</label>
                              <input
                                type="number"
                                value={col.config.max !== undefined ? col.config.max : ''}
                                onChange={(e) => handleUpdateColumn(col.id, { config: { max: e.target.value === '' ? undefined : Number(e.target.value) } })}
                                className="bg-slate-50 text-[10px] px-1.5 py-0.5 rounded border border-slate-200 text-slate-700 font-mono focus:outline-none focus:border-blue-500"
                                placeholder="Max"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <HintsModal open={showSqlReference} onClose={() => setShowSqlReference(false)} />
    </div>
  );
}
