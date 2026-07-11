import React, { useRef, useState } from 'react';
import { Database, FileCode, Plus, Trash2, Upload, FileUp, Save, Sparkles, Check, Server, ChevronsLeft, ChevronsRight, ChevronDown, FilePlus } from 'lucide-react';
import { TableDefinition, SavedLayout, TableSet } from '../types';
import { getRowCountCeiling } from '../utils/rowCountConstraints';

interface TemplateSidebarProps {
  tables: TableDefinition[];
  selectedTableId: string;
  layouts: SavedLayout[];
  activeLayoutId: string;
  sets: TableSet[];
  activeSetId: string;
  rowCountMultiplier: number;
  onSelectTable: (id: string) => void;
  onAddTable: () => void;
  onDeleteTable: (id: string) => void;
  onSelectSet: (id: string) => void;
  onAddSet: () => void;
  onDeleteSet: (id: string) => void;
  onRenameSet: (id: string, name: string) => void;
  onLoadLayout: (layout: SavedLayout) => void;
  onSaveLayout: (name: string, desc: string) => Promise<void>;
  onImportLayout: (tables: TableDefinition[]) => void;
  onNewLayout: () => void;
  onUpdateMultiplier: (val: number) => void;
  onUpdateTableName: (id: string, name: string) => void;
  onUpdateTableRowCount: (id: string, count: number) => void;
}

export default function TemplateSidebar({
  tables,
  selectedTableId,
  layouts,
  activeLayoutId,
  sets,
  activeSetId,
  rowCountMultiplier,
  onSelectTable,
  onAddTable,
  onDeleteTable,
  onSelectSet,
  onAddSet,
  onDeleteSet,
  onRenameSet,
  onLoadLayout,
  onSaveLayout,
  onImportLayout,
  onNewLayout,
  onUpdateMultiplier,
  onUpdateTableName,
  onUpdateTableRowCount,
}: TemplateSidebarProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [saveName, setSaveName] = useState('');
  const [saveDesc, setSaveDesc] = useState('');
  const [showSaveForm, setShowSaveForm] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(
    () => localStorage.getItem('telligenerator_sidebar_collapsed') === 'true'
  );
  const [projectDropdownOpen, setProjectDropdownOpen] = useState(false);
  const activeLayout = layouts.find((l) => l.id === activeLayoutId);

  // Inline rename / row-count editing for the compact table rows
  const [editingCell, setEditingCell] = useState<{ id: string; field: 'name' | 'rows' } | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const skipCommitRef = useRef(false);

  const startEdit = (table: TableDefinition, field: 'name' | 'rows', e: React.SyntheticEvent) => {
    e.stopPropagation();
    skipCommitRef.current = false;
    setEditingCell({ id: table.id, field });
    setDraftValue(field === 'name' ? table.name : String(table.rowCount));
  };

  const commitEdit = () => {
    if (skipCommitRef.current) {
      skipCommitRef.current = false;
      setEditingCell(null);
      return;
    }
    setEditingCell((current) => {
      if (!current) return null;
      if (current.field === 'name') {
        const cleaned = draftValue.trim().replace(/[^a-zA-Z0-9_]/g, '');
        onUpdateTableName(current.id, cleaned || 'table');
      } else {
        const parsed = parseInt(draftValue, 10);
        onUpdateTableRowCount(current.id, Number.isFinite(parsed) && parsed > 0 ? parsed : 1);
      }
      return null;
    });
  };

  const cancelEdit = () => {
    skipCommitRef.current = true;
    setEditingCell(null);
  };

  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      cancelEdit();
    }
  };

  // Inline rename for Table Set pills (mirrors the table-row rename pattern above)
  const [editingSetId, setEditingSetId] = useState<string | null>(null);
  const [pendingSetName, setPendingSetName] = useState('');
  const setSkipCommitRef = useRef(false);

  const startSetEdit = (set: TableSet, e: React.SyntheticEvent) => {
    e.stopPropagation();
    setSkipCommitRef.current = false;
    setEditingSetId(set.id);
    setPendingSetName(set.name);
  };

  const commitSetEdit = () => {
    if (setSkipCommitRef.current) {
      setSkipCommitRef.current = false;
      setEditingSetId(null);
      return;
    }
    setEditingSetId((current) => {
      if (!current) return null;
      onRenameSet(current, pendingSetName.trim() || 'Untitled Set');
      return null;
    });
  };

  const cancelSetEdit = () => {
    setSkipCommitRef.current = true;
    setEditingSetId(null);
  };

  const handleSetEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      cancelSetEdit();
    }
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('telligenerator_sidebar_collapsed', String(next));
      return next;
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (Array.isArray(parsed)) {
          onImportLayout(parsed);
        } else if (parsed.tables && Array.isArray(parsed.tables)) {
          onImportLayout(parsed.tables);
        } else {
          alert('Invalid layout file format. Expected an array of tables or a layout object.');
        }
      } catch (err) {
        alert('Failed to parse JSON file.');
      }
    };
    reader.readAsText(file);
  };

  const handleSaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saveName.trim() || isSaving) return;
    setIsSaving(true);
    try {
      await onSaveLayout(saveName, saveDesc);
    } finally {
      setIsSaving(false);
    }
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      setShowSaveForm(false);
      setSaveName('');
      setSaveDesc('');
    }, 1500);
  };

  if (collapsed) {
    return (
      <div className="w-12 bg-slate-900 text-slate-300 flex flex-col items-center border-r border-slate-700 shrink-0 h-full py-4 gap-4">
        <button
          onClick={toggleCollapsed}
          className="p-1.5 hover:bg-slate-800 text-blue-400 rounded-md transition-colors border border-transparent hover:border-slate-700"
          title="Expand sidebar"
        >
          <ChevronsRight className="h-4 w-4" />
        </button>
        <div className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center text-white font-bold text-xs shadow-sm shrink-0">T</div>
        <div className="flex-1 flex items-center justify-center">
          <span className="text-[9px] text-slate-500 font-mono uppercase tracking-wider [writing-mode:vertical-rl] rotate-180">
            {tables.length} tables
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="w-80 bg-slate-900 text-slate-300 flex flex-col border-r border-slate-700 shrink-0 h-full">
      {/* Brand Header */}
      <div className="p-4 border-b border-slate-700 bg-slate-800 flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-6 h-6 bg-blue-500 rounded flex items-center justify-center text-white font-bold text-xs shadow-sm shrink-0">T</div>
            <h1 className="font-bold text-white tracking-tight text-sm truncate">Telli<span className="text-blue-400">Generator</span></h1>
          </div>
          <button
            onClick={toggleCollapsed}
            className="p-1 hover:bg-slate-700 text-slate-400 hover:text-blue-400 rounded-md transition-colors shrink-0"
            title="Collapse sidebar"
          >
            <ChevronsLeft className="h-4 w-4" />
          </button>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
          <Server className="h-3 w-3 text-blue-400 animate-pulse" />
          <span>Local Mock API Service Active</span>
        </div>
      </div>

      {/* Project Context Box (High Density spec style) */}
      <div className="px-4 pt-4 shrink-0">
        <p className="text-[10px] uppercase font-bold text-slate-500 mb-2">Project Context</p>
        <div className="bg-slate-800 p-2.5 rounded border border-slate-700 text-xs">
          <p className="text-white font-medium truncate">Claims_Validation_V4</p>
          <p className="text-[10px] text-slate-400 mt-0.5">HealthCare Alpha Group</p>
        </div>
      </div>

      {/* Load Project Dropdown */}
      <div className="p-4 border-b border-slate-700 shrink-0 relative">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[10px] uppercase font-bold text-slate-500">Load Project</h2>
          <button
            onClick={() => {
              onNewLayout();
              setProjectDropdownOpen(false);
            }}
            className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-blue-400 hover:text-blue-300 px-1.5 py-0.5 rounded border border-transparent hover:border-blue-500/30 hover:bg-blue-500/10 transition-colors"
            title="Start a brand new project"
          >
            <FilePlus className="h-3 w-3" />
            New Project
          </button>
        </div>

        <button
          onClick={() => setProjectDropdownOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-xs text-left hover:border-slate-600 transition-colors"
        >
          <div className="min-w-0 flex items-center gap-1.5">
            {activeLayout?.isPrebuilt && (
              <span className="text-[8px] bg-blue-500/15 text-blue-400 border border-blue-500/25 px-1 rounded uppercase tracking-wider font-mono shrink-0">
                HIPAA
              </span>
            )}
            <span className="font-semibold text-slate-200 truncate">{activeLayout?.name || 'Untitled Project'}</span>
          </div>
          <ChevronDown className={`h-3.5 w-3.5 text-slate-500 shrink-0 transition-transform ${projectDropdownOpen ? 'rotate-180' : ''}`} />
        </button>

        {projectDropdownOpen && (
          <>
            <div className="fixed inset-0 z-10" onClick={() => setProjectDropdownOpen(false)} />
            <div className="absolute left-4 right-4 mt-1.5 z-20 bg-slate-800 border border-slate-700 rounded-lg shadow-xl max-h-72 overflow-y-auto">
              {layouts.map((layout) => {
                const isActive = layout.id === activeLayoutId;
                return (
                  <button
                    key={layout.id}
                    onClick={() => {
                      onLoadLayout(layout);
                      setProjectDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-2 text-xs transition-all border-b border-slate-700/60 last:border-b-0 ${
                      isActive ? 'bg-blue-600/20 text-blue-400' : 'hover:bg-slate-700/50 text-slate-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-xs flex items-center gap-1.5 truncate">
                        {layout.isPrebuilt && (
                          <span className="text-[8px] bg-blue-500/15 text-blue-400 border border-blue-500/25 px-1 rounded uppercase tracking-wider font-mono">
                            HIPAA
                          </span>
                        )}
                        {layout.name}
                      </div>
                      {isActive && <Sparkles className="h-3 w-3 text-blue-400 shrink-0" />}
                    </div>
                    <p className="text-[10px] text-slate-400 mt-1 line-clamp-1">
                      {layout.description}
                    </p>
                    <div className="text-[9px] font-mono text-slate-500 mt-1 flex items-center justify-between">
                      <span>{layout.sets.reduce((acc, s) => acc + s.tables.length, 0)} tables</span>
                      <span>{layout.sets.reduce((acc, s) => acc + s.tables.reduce((a, t) => a + t.rowCount, 0), 0)} total rows</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Table Sets — independent jobs/batches within the current Project */}
      <div className="p-4 border-b border-slate-700 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-[10px] uppercase font-bold text-slate-500">Table Sets</h2>
          <button
            onClick={onAddSet}
            className="p-1 hover:bg-slate-800 text-blue-400 rounded-md transition-colors border border-transparent hover:border-slate-700"
            title="Add a new Set"
          >
            <Plus className="h-3.5 w-3.5" />
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {sets.map((set) => {
            const isActive = set.id === activeSetId;
            const isEditing = editingSetId === set.id;
            return (
              <div
                key={set.id}
                onClick={() => !isEditing && onSelectSet(set.id)}
                className={`flex items-center gap-1.5 px-2 py-1 rounded-md border cursor-pointer transition-all text-xs ${
                  isActive
                    ? 'bg-blue-600/20 border-blue-500/40 text-blue-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-600'
                }`}
              >
                {isEditing ? (
                  <input
                    autoFocus
                    value={pendingSetName}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setPendingSetName(e.target.value)}
                    onBlur={commitSetEdit}
                    onKeyDown={handleSetEditKeyDown}
                    className="w-20 bg-slate-900 border border-blue-500/50 text-[11px] text-slate-100 px-1 py-0.5 rounded focus:outline-none"
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => startSetEdit(set, e)}
                    className="font-semibold truncate max-w-[100px]"
                    title="Double-click to rename"
                  >
                    {set.name}
                  </span>
                )}
                <span className="text-[9px] font-mono text-slate-500">{set.tables.length}</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSet(set.id);
                  }}
                  disabled={sets.length <= 1}
                  className="p-0.5 text-slate-500 hover:text-rose-400 rounded transition-colors disabled:opacity-30 disabled:hover:text-slate-500"
                  title="Delete set"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Tables List in Current Schema */}
      <div className="flex-1 p-4 flex flex-col gap-3 min-h-0 overflow-y-auto">
        <div className="flex items-center justify-between">
          <h2 className="text-[10px] uppercase font-bold text-slate-500">Database Tables</h2>
          <button
            onClick={onAddTable}
            className="p-1 hover:bg-slate-800 text-blue-400 rounded-md transition-colors border border-transparent hover:border-slate-700"
            title="Create custom table"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-1">
          {tables.map((table) => {
            const isSelected = table.id === selectedTableId;
            // Check if this table has any child relations (referenced by another table's FK)
            const hasFKReferences = tables.some(t =>
              t.id !== table.id && t.columns.some(c => c.config.foreignKeyTable === table.name)
            );
            // Check if this table itself depends on others
            const dependsOn = table.columns
              .filter(c => c.config.foreignKeyTable)
              .map(c => c.config.foreignKeyTable);
            const isEditingName = editingCell?.id === table.id && editingCell.field === 'name';
            const isEditingRows = editingCell?.id === table.id && editingCell.field === 'rows';
            const rowCountCeiling = getRowCountCeiling(tables, table);

            return (
              <div
                key={table.id}
                onClick={() => onSelectTable(table.id)}
                className={`flex items-center gap-1.5 px-2 py-1.5 rounded-lg border cursor-pointer transition-all ${
                  isSelected
                    ? 'bg-slate-800 border-slate-700'
                    : 'border-transparent hover:bg-slate-800/40'
                }`}
              >
                <Database className={`h-3.5 w-3.5 shrink-0 ${isSelected ? 'text-blue-400' : 'text-slate-500'}`} />

                {isEditingName ? (
                  <input
                    autoFocus
                    value={draftValue}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setDraftValue(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={handleEditKeyDown}
                    className="flex-1 min-w-0 bg-slate-900 border border-blue-500/50 text-xs text-slate-100 px-1.5 py-0.5 rounded focus:outline-none font-mono"
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => startEdit(table, 'name', e)}
                    className="flex-1 min-w-0 text-xs font-semibold text-slate-200 truncate cursor-text"
                    title="Double-click to rename"
                  >
                    {table.name}
                  </span>
                )}

                {dependsOn.length > 0 && (
                  <span className="shrink-0 h-1.5 w-1.5 rounded-full bg-sky-500" title={`Depends on: ${dependsOn.join(', ')}`} />
                )}
                {hasFKReferences && (
                  <span className="shrink-0 h-1.5 w-1.5 rounded-full bg-violet-500" title="Referenced as foreign key by other tables" />
                )}

                {isEditingRows ? (
                  <input
                    autoFocus
                    type="number"
                    min="1"
                    max={rowCountCeiling ? rowCountCeiling.maxRowCount : 5000}
                    value={draftValue}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setDraftValue(e.target.value)}
                    onBlur={commitEdit}
                    onKeyDown={handleEditKeyDown}
                    title={
                      rowCountCeiling
                        ? `Capped at ${rowCountCeiling.maxRowCount} (references ${rowCountCeiling.limitingParentTable})`
                        : undefined
                    }
                    className="w-16 shrink-0 bg-slate-900 border border-blue-500/50 text-[10px] text-slate-100 px-1.5 py-0.5 rounded focus:outline-none font-mono"
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => startEdit(table, 'rows', e)}
                    className="shrink-0 text-[9px] font-mono text-slate-400 cursor-text"
                    title={
                      rowCountCeiling
                        ? `Double-click to edit row count (max ${rowCountCeiling.maxRowCount}, limited by ${rowCountCeiling.limitingParentTable})`
                        : 'Double-click to edit row count'
                    }
                  >
                    {table.rowCount} rows{rowCountCeiling ? ` / ${rowCountCeiling.maxRowCount}` : ''}
                  </span>
                )}

                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteTable(table.id);
                  }}
                  className="p-0.5 text-slate-500 hover:text-rose-400 rounded transition-colors shrink-0"
                  title="Delete table"
                  disabled={tables.length <= 1}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Global Data Volume Multiplier */}
      <div className="p-4 bg-slate-950/30 border-t border-slate-700 flex flex-col gap-2.5 shrink-0">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">Global Volume Scaling</span>
          <span className="text-xs text-blue-400 font-bold font-mono">{rowCountMultiplier}x</span>
        </div>
        <input
          type="range"
          min="1"
          max="10"
          step="1"
          value={rowCountMultiplier}
          onChange={(e) => onUpdateMultiplier(parseInt(e.target.value, 10))}
          className="w-full accent-blue-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
        />
        <p className="text-[9px] text-slate-500 leading-normal">
          Scales row counts for bulk files generation. 10x multiplier yields thousands of records.
        </p>
      </div>

      {/* Layout Save / Import / Backup controls */}
      <div className="p-4 bg-slate-900 border-t border-slate-700 flex flex-col gap-2 shrink-0">
        {showSaveForm ? (
          <form onSubmit={handleSaveSubmit} className="flex flex-col gap-2 p-2 bg-slate-800 rounded-lg border border-slate-700">
            <input
              type="text"
              required
              placeholder="Layout Name..."
              value={saveName}
              onChange={(e) => setSaveName(e.target.value)}
              className="bg-slate-900 text-xs text-white px-2.5 py-1.5 rounded border border-slate-700 focus:outline-none focus:border-slate-600 focus:ring-1 focus:ring-blue-500"
            />
            <input
              type="text"
              placeholder="Description (Optional)..."
              value={saveDesc}
              onChange={(e) => setSaveDesc(e.target.value)}
              className="bg-slate-900 text-[11px] text-slate-300 px-2.5 py-1.5 rounded border border-slate-700 focus:outline-none focus:border-slate-600 focus:ring-1 focus:ring-blue-500"
            />
            <div className="flex gap-2 justify-end mt-1.5">
              <button
                type="button"
                onClick={() => setShowSaveForm(false)}
                disabled={isSaving}
                className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 hover:text-white px-2 py-1 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || saveSuccess}
                className="text-[10px] font-semibold uppercase tracking-wider bg-blue-600 hover:bg-blue-500 text-white px-3 py-1 rounded flex items-center gap-1 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {saveSuccess ? (
                  <>
                    <Check className="h-3 w-3" /> Saved!
                  </>
                ) : isSaving ? (
                  'Saving…'
                ) : (
                  'Confirm Save'
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={onNewLayout}
              className="flex flex-col items-center justify-center gap-1.5 py-2 bg-slate-800 hover:bg-slate-700 text-[9px] uppercase font-bold tracking-wider text-slate-300 rounded border border-slate-700 hover:border-slate-600 transition-colors"
            >
              <FileCode className="h-3.5 w-3.5 text-blue-400" />
              New Layout
            </button>
            <button
              onClick={() => setShowSaveForm(true)}
              className="flex flex-col items-center justify-center gap-1.5 py-2 bg-slate-800 hover:bg-slate-700 text-[9px] uppercase font-bold tracking-wider text-slate-300 rounded border border-slate-700 hover:border-slate-600 transition-colors"
            >
              <Save className="h-3.5 w-3.5 text-blue-400" />
              Save Layout
            </button>
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 py-2 bg-slate-800 hover:bg-slate-700 text-[9px] uppercase font-bold tracking-wider text-slate-300 rounded border border-slate-700 hover:border-slate-600 transition-colors"
            >
              <FileUp className="h-3.5 w-3.5 text-blue-400" />
              Import Schema
            </button>
          </div>
        )}
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileUpload}
          accept=".json"
          className="hidden"
        />
      </div>
    </div>
  );
}
