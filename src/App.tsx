import React, { useState, useEffect, useRef, useCallback } from 'react';
import { HEALTHCARE_TEMPLATES } from './utils/healthcareTemplates';
import { TableDefinition, ColumnDefinition, SavedLayout, TableSet, S3Config, OutputFormat, CustomVocabulary } from './types';
import TemplateSidebar from './components/TemplateSidebar';
import SchemaDesigner from './components/SchemaDesigner';
import S3Panel from './components/S3Panel';
import ReferencesPanel from './components/ReferencesPanel';
import DataPreviewer from './components/DataPreviewer';
import HintsModal from './components/HintsModal';
import { cascadeRowCountClamp } from './utils/rowCountConstraints';
import { Shield, Sparkles, AlertCircle, HardDrive, Cpu, Terminal, ArrowRight, Activity, Link2, BookOpen, Lightbulb } from 'lucide-react';

// Back-compat: older cached layouts (pre-Sets) stored a flat `tables` array instead of `sets`.
// Also re-enforces the FK row-count ceiling on every layout entering the app
// (server fetch, localStorage cache, import), not just on in-app edits --
// otherwise a layout authored before the constraint existed would silently
// keep an invalid ratio until the user happened to touch it.
function normalizeLayout(layout: any): SavedLayout {
  const withSets: SavedLayout = Array.isArray(layout?.sets)
    ? layout
    : { ...layout, sets: [{ id: 'set-legacy', name: 'Default Set', tables: layout?.tables || [] }] };
  return { ...withSets, sets: withSets.sets.map((s) => ({ ...s, tables: cascadeRowCountClamp(s.tables) })) };
}

export default function App() {
  // Database schemas and templates
  const [layouts, setLayouts] = useState<SavedLayout[]>(HEALTHCARE_TEMPLATES);
  const [activeLayoutId, setActiveLayoutId] = useState<string>(HEALTHCARE_TEMPLATES[0].id);
  const [sets, setSets] = useState<TableSet[]>(HEALTHCARE_TEMPLATES[0].sets);
  const [activeSetId, setActiveSetId] = useState<string>(HEALTHCARE_TEMPLATES[0].sets[0].id);
  const [selectedTableId, setSelectedTableId] = useState<string>(HEALTHCARE_TEMPLATES[0].sets[0].tables[0].id);
  const [customVocabularies, setCustomVocabularies] = useState<CustomVocabulary[]>(HEALTHCARE_TEMPLATES[0].customVocabularies || []);

  // The active Set's tables, derived from `sets` + `activeSetId` (Sets are the FK/generation scope)
  const tables = sets.find((s) => s.id === activeSetId)?.tables ?? [];

  // Every mutation of the active Set's tables re-enforces the FK row-count
  // ceiling (a child can't have more rows than the smallest referenced parent)
  // in one place, so no individual handler needs to remember to clamp.
  const updateActiveSetTables = (updater: (current: TableDefinition[]) => TableDefinition[]) => {
    setSets((prev) =>
      prev.map((s) => (s.id === activeSetId ? { ...s, tables: cascadeRowCountClamp(updater(s.tables)) } : s))
    );
  };

  // Scaling and formats config
  const [rowCountMultiplier, setRowCountMultiplier] = useState<number>(1);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('csv');

  // S3 Target Pipeline Config
  const [s3Upload, setS3Upload] = useState<boolean>(false);
  const [s3Config, setS3Config] = useState<S3Config>({
    bucketName: 'caredata-claims-prod',
    region: 'us-east-1',
    accessKeyId: 'AKIA_MOCK_SANDBOX_KEY',
    secretAccessKey: 'test_mock_secret_access_key',
    folderPath: 'exports/clinical_trials',
  });

  // Upload/generation tracking
  const [uploading, setUploading] = useState<boolean>(false);
  const [uploadResult, setUploadResult] = useState<{
    success: boolean;
    message: string;
    logs: string[];
    urls: string[];
  } | null>(null);

  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<'designer' | 's3Pipeline' | 'references'>('designer');
  const [showHints, setShowHints] = useState(false);

  // Resizable split between the workspace panel (left) and the live data preview (right)
  const MIN_PREVIEW_WIDTH = 340;
  const MIN_WORKSPACE_WIDTH = 420;
  const workspaceRowRef = useRef<HTMLDivElement>(null);
  const [previewWidth, setPreviewWidth] = useState<number>(() => {
    const saved = Number(localStorage.getItem('caredata_preview_width'));
    return saved && !Number.isNaN(saved) ? saved : 480;
  });
  const [isResizingPreview, setIsResizingPreview] = useState(false);

  const handlePreviewResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizingPreview(true);
  }, []);

  useEffect(() => {
    if (!isResizingPreview) return;

    const handleMouseMove = (e: MouseEvent) => {
      const row = workspaceRowRef.current;
      if (!row) return;
      const rect = row.getBoundingClientRect();
      const rawWidth = rect.right - e.clientX;
      const maxWidth = rect.width - MIN_WORKSPACE_WIDTH;
      const clamped = Math.min(Math.max(rawWidth, MIN_PREVIEW_WIDTH), Math.max(maxWidth, MIN_PREVIEW_WIDTH));
      setPreviewWidth(clamped);
      localStorage.setItem('caredata_preview_width', String(clamped));
    };

    const handleMouseUp = () => setIsResizingPreview(false);

    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizingPreview]);

  // Load layouts from Express server on mount, fall back to prebuilts + localStorage
  useEffect(() => {
    const fetchLayouts = async () => {
      try {
        const res = await fetch('/api/layouts');
        if (res.ok) {
          const serverLayouts = (await res.json()).map(normalizeLayout);
          if (Array.isArray(serverLayouts) && serverLayouts.length > 0) {
            setLayouts(serverLayouts);

            // Set initial loaded schema
            const savedActiveId = localStorage.getItem('caredata_active_layout_id') || serverLayouts[0].id;
            const matched = serverLayouts.find(l => l.id === savedActiveId) || serverLayouts[0];
            setActiveLayoutId(matched.id);
            setSets(matched.sets);
            const savedActiveSetId = localStorage.getItem('caredata_active_set_id');
            const matchedSet = matched.sets.find((s: TableSet) => s.id === savedActiveSetId) || matched.sets[0];
            setActiveSetId(matchedSet.id);
            setCustomVocabularies(matched.customVocabularies || []);
            if (matchedSet.tables.length > 0) {
              setSelectedTableId(matchedSet.tables[0].id);
            }
          }
        }
      } catch (err) {
        console.warn('Express backend unreachable or offline. Falling back to local storage schema cache.', err);
        const cached = localStorage.getItem('caredata_custom_layouts');
        const allTemp = [...HEALTHCARE_TEMPLATES];
        if (cached) {
          try {
            const parsed = JSON.parse(cached).map(normalizeLayout);
            allTemp.push(...parsed);
            setLayouts(allTemp);
          } catch {
            // ignore
          }
        }
        const savedActiveId = localStorage.getItem('caredata_active_layout_id') || allTemp[0].id;
        const matched = allTemp.find(l => l.id === savedActiveId) || allTemp[0];
        setActiveLayoutId(matched.id);
        setSets(matched.sets);
        const savedActiveSetId = localStorage.getItem('caredata_active_set_id');
        const matchedSet = matched.sets.find((s) => s.id === savedActiveSetId) || matched.sets[0];
        setActiveSetId(matchedSet.id);
        setCustomVocabularies(matched.customVocabularies || []);
        if (matchedSet.tables.length > 0) {
          setSelectedTableId(matchedSet.tables[0].id);
        }
      }
    };

    fetchLayouts();
  }, []);

  // Sync active layout caching to localStorage
  const handleLoadLayout = (layout: SavedLayout) => {
    setActiveLayoutId(layout.id);
    setSets(layout.sets);
    const firstSet = layout.sets[0];
    setActiveSetId(firstSet.id);
    setCustomVocabularies(layout.customVocabularies || []);
    if (firstSet.tables.length > 0) {
      setSelectedTableId(firstSet.tables[0].id);
    }
    localStorage.setItem('caredata_active_layout_id', layout.id);
    localStorage.setItem('caredata_active_set_id', firstSet.id);
  };

  // Add a new empty table to the schema
  const handleAddTable = () => {
    const defaultTableName = `table_${tables.length + 1}`;
    const newTbl: TableDefinition = {
      id: `tbl-${Date.now()}`,
      name: defaultTableName,
      rowCount: 50,
      columns: [
        {
          id: `col-${Date.now()}-1`,
          name: 'id',
          type: 'sequence',
          generator: 'system.sequence',
          config: { width: 10 },
        },
        {
          id: `col-${Date.now()}-2`,
          name: 'member_id',
          type: 'sql',
          generator: 'system.sql',
          config: {
            formula: "CONCAT('MEM-', RANDOM_INT(100, 999), '-', SEQUENCE())",
            width: 15,
          },
        },
      ],
    };

    updateActiveSetTables((current) => [...current, newTbl]);
    setSelectedTableId(newTbl.id);
  };

  // Delete table
  const handleDeleteTable = (id: string) => {
    if (tables.length <= 1) return;
    const remaining = tables.filter((t) => t.id !== id);
    updateActiveSetTables(() => remaining);

    // Select another table if deleted table was currently active
    if (selectedTableId === id) {
      setSelectedTableId(remaining[0].id);
    }
  };

  // Add a new Set to the current project
  const handleAddSet = () => {
    const starterTableId = `tbl-${Date.now()}`;
    const newSet: TableSet = {
      id: `set-${Date.now()}`,
      name: `Set ${sets.length + 1}`,
      tables: [
        {
          id: starterTableId,
          name: 'new_table',
          rowCount: 50,
          columns: [
            {
              id: `col-${Date.now()}-1`,
              name: 'id',
              type: 'sequence',
              generator: 'system.sequence',
              config: { width: 10 },
            },
          ],
        },
      ],
    };
    setSets((prev) => [...prev, newSet]);
    setActiveSetId(newSet.id);
    setSelectedTableId(starterTableId);
    localStorage.setItem('caredata_active_set_id', newSet.id);
  };

  // Delete a Set (a project must always retain at least one Set)
  const handleDeleteSet = (id: string) => {
    if (sets.length <= 1) return;
    const remaining = sets.filter((s) => s.id !== id);
    setSets(remaining);
    if (activeSetId === id) {
      const next = remaining[0];
      setActiveSetId(next.id);
      setSelectedTableId(next.tables[0]?.id ?? '');
      localStorage.setItem('caredata_active_set_id', next.id);
    }
  };

  const handleRenameSet = (id: string, name: string) => {
    setSets((prev) => prev.map((s) => (s.id === id ? { ...s, name } : s)));
  };

  const handleSelectSet = (id: string) => {
    setActiveSetId(id);
    const target = sets.find((s) => s.id === id);
    if (target && target.tables.length > 0) {
      setSelectedTableId(target.tables[0].id);
    }
    localStorage.setItem('caredata_active_set_id', id);
  };

  // Save / persist layout schema
  const handleSaveLayout = async (name: string, desc: string) => {
    const customId = `custom-${Date.now()}`;
    const newLayout: SavedLayout = {
      id: customId,
      name,
      description: desc,
      sets,
      customVocabularies,
      createdAt: new Date().toISOString(),
      isPrebuilt: false,
    };

    // 1. Try to save on Express Backend
    try {
      const res = await fetch('/api/layouts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newLayout),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          // Re-fetch layouts from server to stay completely in sync
          const listRes = await fetch('/api/layouts');
          if (listRes.ok) {
            const list = await listRes.json();
            setLayouts(list);
            setActiveLayoutId(customId);
            return;
          }
        }
      }
    } catch (err) {
      console.warn('Express backend save failed. Syncing strictly client-side.', err);
    }

    // 2. Local Fallback save
    const customOnly = layouts.filter(l => !l.isPrebuilt && l.id !== customId);
    const updatedCustomList = [...customOnly, newLayout];
    localStorage.setItem('caredata_custom_layouts', JSON.stringify(updatedCustomList));
    setLayouts([...HEALTHCARE_TEMPLATES, ...updatedCustomList]);
    setActiveLayoutId(customId);
  };

  // Start a brand-new, empty project/layout (existing saved layouts are untouched)
  const handleNewLayout = () => {
    const starterTableId = `tbl-${Date.now()}`;
    const starterTable: TableDefinition = {
      id: starterTableId,
      name: 'new_table',
      rowCount: 50,
      columns: [
        {
          id: `col-${Date.now()}-1`,
          name: 'id',
          type: 'sequence',
          generator: 'system.sequence',
          config: { width: 10 },
        },
      ],
    };

    const starterSetId = `set-${Date.now()}`;
    setSets([{ id: starterSetId, name: 'Default Set', tables: [starterTable] }]);
    setActiveSetId(starterSetId);
    setSelectedTableId(starterTableId);
    setCustomVocabularies([]);
    setActiveLayoutId(`new-${Date.now()}`);
    localStorage.removeItem('caredata_active_layout_id');
    localStorage.removeItem('caredata_active_set_id');
  };

  // Handle uploading and parsing layout schema (imported files stay a flat table array; they populate the active Set)
  const handleImportLayout = (importedTables: TableDefinition[]) => {
    updateActiveSetTables(() => importedTables);
    if (importedTables.length > 0) {
      setSelectedTableId(importedTables[0].id);
    }
    setActiveLayoutId(`imported-${Date.now()}`);
  };

  // Trigger S3 compile-and-upload endpoint on express server
  const handleTriggerS3Upload = async () => {
    setUploading(true);
    setUploadResult(null);

    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tables,
          format: outputFormat,
          s3Upload: true,
          s3Config,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setUploadResult({
          success: data.success,
          message: data.message || 'Transmission completed',
          logs: data.logs || [],
          urls: data.s3Urls || [],
        });
      } else {
        const errData = await res.json();
        setUploadResult({
          success: false,
          message: errData.error || 'API Transmission failed',
          logs: [
            `[ERROR] Server responded with error status: ${res.status}`,
            `[ERROR] Reason: ${errData.error || 'Internal Server Error'}`,
            errData.details ? `[ERROR] Details: ${errData.details}` : '',
          ].filter(Boolean),
          urls: [],
        });
      }
    } catch (err) {
      setUploadResult({
        success: false,
        message: 'Network Transmission Error',
        logs: [
          `[ERROR] Failed to connect to Express backend. Check your local dev server connectivity.`,
          `[ERROR] Connection error: ${err instanceof Error ? err.message : String(err)}`,
        ],
        urls: [],
      });
    } finally {
      setUploading(false);
    }
  };

  // State update callbacks for columns within selected table
  const handleUpdateColumns = (updatedCols: ColumnDefinition[]) => {
    updateActiveSetTables((current) =>
      current.map((t) => {
        if (t.id === selectedTableId) {
          return { ...t, columns: updatedCols };
        }
        return t;
      })
    );
  };

  const handleUpdateTableName = (tableId: string, newName: string) => {
    updateActiveSetTables((current) =>
      current.map((t) => {
        if (t.id === tableId) {
          return { ...t, name: newName };
        }
        return t;
      })
    );
  };

  const handleUpdateTableRowCount = (tableId: string, count: number) => {
    updateActiveSetTables((current) =>
      current.map((t) => {
        if (t.id === tableId) {
          return { ...t, rowCount: count };
        }
        return t;
      })
    );
  };

  // Find currently active selected table object
  const activeTable = tables.find((t) => t.id === selectedTableId) || tables[0];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-900 font-sans text-slate-800">

      {/* Global Hints trigger, docked top-center of the viewport */}
      <button
        onClick={() => setShowHints(true)}
        className="fixed top-3 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1.5 px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold uppercase tracking-wider rounded-full border border-slate-600 shadow-lg transition-colors"
        title="Show hints & quick reference"
      >
        <Lightbulb className="h-3.5 w-3.5 text-amber-400" />
        Hints
      </button>
      <HintsModal open={showHints} onClose={() => setShowHints(false)} />

      {/* 1. Primary Left Sidebar */}
      <TemplateSidebar
        tables={tables}
        selectedTableId={selectedTableId}
        layouts={layouts}
        activeLayoutId={activeLayoutId}
        sets={sets}
        activeSetId={activeSetId}
        rowCountMultiplier={rowCountMultiplier}
        onSelectTable={setSelectedTableId}
        onAddTable={handleAddTable}
        onDeleteTable={handleDeleteTable}
        onSelectSet={handleSelectSet}
        onAddSet={handleAddSet}
        onDeleteSet={handleDeleteSet}
        onRenameSet={handleRenameSet}
        onLoadLayout={handleLoadLayout}
        onSaveLayout={handleSaveLayout}
        onImportLayout={handleImportLayout}
        onNewLayout={handleNewLayout}
        onUpdateMultiplier={setRowCountMultiplier}
        onUpdateTableName={handleUpdateTableName}
        onUpdateTableRowCount={handleUpdateTableRowCount}
      />

      {/* 2. Workspace Body (Schema Designer + Cloud Pipeline and Preview Grid) */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#f8fafc]">
        
        {/* Workspace Sub-Header tabs */}
        <div className="bg-white border-b border-slate-200 px-6 py-2.5 shrink-0 flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg border border-slate-200 shrink-0">
            <button
              onClick={() => setActiveWorkspaceTab('designer')}
              className={`text-[10px] font-bold tracking-wider uppercase px-4 py-1.5 rounded-md transition-all cursor-pointer ${
                activeWorkspaceTab === 'designer'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Schema Designer
            </button>
            <button
              onClick={() => setActiveWorkspaceTab('references')}
              className={`text-[10px] font-bold tracking-wider uppercase px-4 py-1.5 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                activeWorkspaceTab === 'references'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              References & Lookups
            </button>
            <button
              onClick={() => setActiveWorkspaceTab('s3Pipeline')}
              className={`text-[10px] font-bold tracking-wider uppercase px-4 py-1.5 rounded-md transition-all flex items-center gap-1.5 cursor-pointer ${
                activeWorkspaceTab === 's3Pipeline'
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Cpu className="h-3.5 w-3.5" />
              S3 Cloud Pipeline
            </button>
          </div>

          <div className="flex items-center gap-3 text-xs font-medium text-slate-600 font-mono bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg">
            <Activity className="h-3.5 w-3.5 text-blue-500 shrink-0 animate-pulse" />
            <span>Relational Tables: {tables.length}</span>
            <span className="text-slate-250">|</span>
            <span>Total Columns: {tables.reduce((acc, t) => acc + t.columns.length, 0)}</span>
          </div>
        </div>

        {/* Dynamic Inner Workspace Panel View */}
        <div ref={workspaceRowRef} className="flex-1 flex flex-col md:flex-row min-h-0 overflow-hidden">

          <div className="flex-1 flex flex-col min-h-0 min-w-0">
            {activeWorkspaceTab === 'designer' ? (
              <SchemaDesigner
                table={activeTable}
                allTables={tables}
                onUpdateColumns={handleUpdateColumns}
                customVocabularies={customVocabularies}
              />
            ) : activeWorkspaceTab === 'references' ? (
              <ReferencesPanel
                tables={tables}
                customVocabularies={customVocabularies}
                onUpdateTables={(updated) => updateActiveSetTables(() => updated)}
                onUpdateVocabularies={setCustomVocabularies}
              />
            ) : (
              <S3Panel
                s3Config={s3Config}
                s3Upload={s3Upload}
                onUpdateS3Config={setS3Config}
                onUpdateS3Upload={setS3Upload}
                onTriggerGenerateUpload={handleTriggerS3Upload}
                uploading={uploading}
                uploadResult={uploadResult}
              />
            )}
          </div>

          {/* Drag handle for resizing the preview panel (desktop row layout only) */}
          <div
            onMouseDown={handlePreviewResizeStart}
            className={`hidden md:flex shrink-0 w-2.5 cursor-col-resize items-center justify-center group relative z-10 ${
              isResizingPreview ? 'bg-blue-400/30' : 'hover:bg-blue-400/20'
            }`}
            title="Drag to resize"
          >
            <div className={`w-0.5 h-10 rounded-full transition-colors ${
              isResizingPreview ? 'bg-blue-500' : 'bg-slate-300 group-hover:bg-blue-400'
            }`} />
          </div>

          {/* Persistent Live Data Preview Engine Split Panel */}
          <div
            className="flex flex-col min-h-0 w-full md:shrink-0 md:w-(--preview-w)"
            style={{ '--preview-w': `${previewWidth}px` } as React.CSSProperties}
          >
            <DataPreviewer
              table={activeTable}
              allTables={tables}
              rowCountMultiplier={rowCountMultiplier}
              outputFormat={outputFormat}
              onUpdateFormat={setOutputFormat}
              customVocabularies={customVocabularies}
            />
          </div>

        </div>
      </div>
    </div>
  );
}
