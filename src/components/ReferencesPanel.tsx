import React, { useState } from 'react';
import { TableDefinition, ColumnDefinition, CustomVocabulary } from '../types';
import { Link2, Trash2, Plus, Sparkles, AlertCircle, BookOpen, Layers, Check, Database, HelpCircle } from 'lucide-react';

interface ReferencesPanelProps {
  tables: TableDefinition[];
  customVocabularies: CustomVocabulary[];
  onUpdateTables: (updatedTables: TableDefinition[]) => void;
  onUpdateVocabularies: (updatedVocabs: CustomVocabulary[]) => void;
}

export default function ReferencesPanel({
  tables,
  customVocabularies,
  onUpdateTables,
  onUpdateVocabularies,
}: ReferencesPanelProps) {
  // FK Declare Form State
  const [fkSourceTableId, setFkSourceTableId] = useState('');
  const [fkSourceColId, setFkSourceColId] = useState('');
  const [fkTargetTableId, setFkTargetTableId] = useState('');
  const [fkTargetColId, setFkTargetColId] = useState('');
  const [fkError, setFkError] = useState('');

  // Vocab Declare Form State
  const [vocabName, setVocabName] = useState('');
  const [vocabDesc, setVocabDesc] = useState('');
  const [vocabRawValues, setVocabRawValues] = useState('');
  const [vocabError, setVocabError] = useState('');
  const [vocabSuccess, setVocabSuccess] = useState(false);

  // Derive all active table-to-table references
  const activeRelationships: {
    sourceTable: TableDefinition;
    sourceColumn: ColumnDefinition;
    targetTable: TableDefinition;
    targetColumnName: string;
  }[] = [];

  tables.forEach((t) => {
    t.columns.forEach((c) => {
      if (c.config.foreignKeyTable && c.config.foreignKeyColumn) {
        const targetTable = tables.find((tbl) => tbl.name === c.config.foreignKeyTable);
        if (targetTable) {
          activeRelationships.push({
            sourceTable: t,
            sourceColumn: c,
            targetTable: targetTable,
            targetColumnName: c.config.foreignKeyColumn,
          });
        }
      }
    });
  });

  const sourceTable = tables.find((t) => t.id === fkSourceTableId);
  const targetTable = tables.find((t) => t.id === fkTargetTableId);

  // Handle declaring table relation
  const handleDeclareRelation = (e: React.FormEvent) => {
    e.preventDefault();
    setFkError('');

    if (!fkSourceTableId || !fkSourceColId || !fkTargetTableId || !fkTargetColId) {
      setFkError('Please select both source and parent table/column fields.');
      return;
    }

    if (fkSourceTableId === fkTargetTableId) {
      setFkError('Source table and Parent table cannot be the same table.');
      return;
    }

    const sTable = tables.find((t) => t.id === fkSourceTableId);
    const tTable = tables.find((t) => t.id === fkTargetTableId);
    const sCol = sTable?.columns.find((c) => c.id === fkSourceColId);
    const tCol = tTable?.columns.find((c) => c.id === fkTargetColId);

    if (!sTable || !tTable || !sCol || !tCol) {
      setFkError('Invalid selection of tables or columns.');
      return;
    }

    // Update the column
    const updatedTables = tables.map((t) => {
      if (t.id === fkSourceTableId) {
        return {
          ...t,
          columns: t.columns.map((c) => {
            if (c.id === fkSourceColId) {
              return {
                ...c,
                config: {
                  ...c.config,
                  foreignKeyTable: tTable.name,
                  foreignKeyColumn: tCol.name,
                },
              };
            }
            return c;
          }),
        };
      }
      return t;
    });

    onUpdateTables(updatedTables);
    
    // Clear state
    setFkSourceColId('');
    setFkTargetColId('');
    setFkTargetTableId('');
  };

  // Handle deleting relation
  const handleDeleteRelation = (sourceTableId: string, colId: string) => {
    const updatedTables = tables.map((t) => {
      if (t.id === sourceTableId) {
        return {
          ...t,
          columns: t.columns.map((c) => {
            if (c.id === colId) {
              const newConfig = { ...c.config };
              delete newConfig.foreignKeyTable;
              delete newConfig.foreignKeyColumn;
              return {
                ...c,
                config: newConfig,
              };
            }
            return c;
          }),
        };
      }
      return t;
    });

    onUpdateTables(updatedTables);
  };

  // Handle declaring custom vocabulary reference
  const handleDeclareVocabulary = (e: React.FormEvent) => {
    e.preventDefault();
    setVocabError('');
    setVocabSuccess(false);

    const nameClean = vocabName.trim().toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    if (!nameClean) {
      setVocabError('Please specify a valid vocabulary name.');
      return;
    }

    // Check duplicate name
    if (customVocabularies.some((v) => v.name === nameClean)) {
      setVocabError(`Vocabulary with name "${nameClean}" already exists.`);
      return;
    }

    // Parse values
    const lines = vocabRawValues
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (lines.length === 0) {
      setVocabError('Please declare at least one reference value (one per line).');
      return;
    }

    const newVocab: CustomVocabulary = {
      id: `vocab-${Date.now()}`,
      name: nameClean,
      description: vocabDesc.trim() || 'User custom reference values',
      values: lines,
    };

    onUpdateVocabularies([...customVocabularies, newVocab]);
    
    setVocabName('');
    setVocabDesc('');
    setVocabRawValues('');
    setVocabSuccess(true);
    setTimeout(() => setVocabSuccess(false), 3000);
  };

  // Delete vocabulary
  const handleDeleteVocabulary = (id: string, name: string) => {
    onUpdateVocabularies(customVocabularies.filter((v) => v.id !== id));

    // Also clear columns referencing this deleted vocabulary
    const updatedTables = tables.map((t) => ({
      ...t,
      columns: t.columns.map((c) => {
        if (c.type === 'reference' && c.config.customVocabularyId === id) {
          return {
            ...c,
            type: 'faker' as const,
            generator: 'person.firstName',
            config: {
              ...c.config,
              customVocabularyId: undefined,
            },
          };
        }
        return c;
      }),
    }));
    onUpdateTables(updatedTables);
  };

  return (
    <div id="references-panel-root" className="flex-1 p-6 overflow-y-auto bg-slate-50 min-h-0 flex flex-col lg:flex-row gap-6">
      
      {/* SECTION 1: Referential Table Relations */}
      <div id="relational-pane" className="flex-1 bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4">
        <div className="border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <Link2 className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-bold text-slate-800">Declare Table Relationships (Foreign Keys)</h2>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            Link columns between different tables to preserve referential integrity. When generating datasets, child table values will pull randomly from the matching parent records.
          </p>
        </div>

        {/* List of active relationships */}
        <div className="flex-1 min-h-[160px] max-h-[300px] overflow-y-auto border border-slate-100 rounded-lg p-3 bg-slate-50/50 flex flex-col gap-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Active Schema Links ({activeRelationships.length})
          </span>
          
          {activeRelationships.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-xs py-8 gap-1.5">
              <Database className="h-5 w-5 text-slate-300 stroke-[1.5]" />
              <span>No relational links declared yet.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {activeRelationships.map((rel, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-2.5 bg-white border border-slate-200/80 rounded-lg shadow-2xs hover:border-blue-200 transition-colors"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-mono bg-blue-50 text-blue-700 px-1.5 py-0.5 rounded font-medium">
                      {rel.sourceTable.name}.{rel.sourceColumn.name}
                    </span>
                    <span className="text-slate-400 text-[10px] font-bold uppercase">References ➔</span>
                    <span className="font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded font-medium">
                      {rel.targetTable.name}.{rel.targetColumnName}
                    </span>
                  </div>
                  <button
                    onClick={() => handleDeleteRelation(rel.sourceTable.id, rel.sourceColumn.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                    title="Remove Link"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Declarative Relation Form */}
        <form onSubmit={handleDeclareRelation} className="border-t border-slate-100 pt-4 flex flex-col gap-3 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Declare New Relationship
          </span>

          <div className="grid grid-cols-2 gap-3">
            {/* Source */}
            <div className="flex flex-col gap-1.5 p-3 bg-slate-50/70 border border-slate-100 rounded-lg">
              <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider font-mono">Source (Child Column)</span>
              
              <div className="flex flex-col gap-2 mt-1">
                <select
                  value={fkSourceTableId}
                  onChange={(e) => {
                    setFkSourceTableId(e.target.value);
                    setFkSourceColId('');
                  }}
                  className="bg-white text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 focus:outline-none focus:border-blue-500"
                >
                  <option value="">-- Select Table --</option>
                  {tables.map((t) => (
                    <option value={t.id} key={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>

                <select
                  value={fkSourceColId}
                  onChange={(e) => setFkSourceColId(e.target.value)}
                  disabled={!fkSourceTableId}
                  className="bg-white text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 focus:outline-none focus:border-blue-500 disabled:opacity-60"
                >
                  <option value="">-- Select Column --</option>
                  {sourceTable?.columns.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name} ({c.type})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Target */}
            <div className="flex flex-col gap-1.5 p-3 bg-slate-50/70 border border-slate-100 rounded-lg">
              <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider font-mono">Parent (Target Column)</span>
              
              <div className="flex flex-col gap-2 mt-1">
                <select
                  value={fkTargetTableId}
                  onChange={(e) => {
                    setFkTargetTableId(e.target.value);
                    setFkTargetColId('');
                  }}
                  className="bg-white text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 focus:outline-none focus:border-blue-500"
                >
                  <option value="">-- Select Table --</option>
                  {tables
                    .filter((t) => t.id !== fkSourceTableId)
                    .map((t) => (
                      <option value={t.id} key={t.id}>
                        {t.name}
                      </option>
                    ))}
                </select>

                <select
                  value={fkTargetColId}
                  onChange={(e) => setFkTargetColId(e.target.value)}
                  disabled={!fkTargetTableId}
                  className="bg-white text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 focus:outline-none focus:border-blue-500 disabled:opacity-60"
                >
                  <option value="">-- Select Column --</option>
                  {targetTable?.columns.map((c) => (
                    <option value={c.id} key={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {fkError && (
            <div className="flex items-center gap-1.5 text-rose-500 text-[11px] font-medium">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{fkError}</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full mt-1 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold uppercase tracking-wider py-2 rounded-md flex items-center justify-center gap-1.5 transition-colors shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Declare Relationship
          </button>
        </form>
      </div>

      {/* SECTION 2: Custom Reference Vocabularies */}
      <div id="vocabulary-pane" className="flex-1 bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col gap-4">
        <div className="border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="p-1.5 bg-indigo-50 text-indigo-600 rounded-lg">
              <BookOpen className="h-4 w-4" />
            </span>
            <h2 className="text-sm font-bold text-slate-800">Declare Reference Vocabularies (Value Lists)</h2>
          </div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            Create custom lookup datasets (e.g., custom diagnostic groups, status lists, region codes). Once declared, columns can map to these lists as references to sample random values.
          </p>
        </div>

        {/* List of custom vocabularies */}
        <div className="flex-1 min-h-[160px] max-h-[300px] overflow-y-auto border border-slate-100 rounded-lg p-3 bg-slate-50/50 flex flex-col gap-2">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-1">
            Registered Vocabularies ({customVocabularies.length})
          </span>
          
          {customVocabularies.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-xs py-8 gap-1.5">
              <Layers className="h-5 w-5 text-slate-300 stroke-[1.5]" />
              <span>No custom value lists declared yet.</span>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              {customVocabularies.map((vocab) => (
                <div
                  key={vocab.id}
                  className="flex flex-col p-2.5 bg-white border border-slate-200/80 rounded-lg shadow-2xs hover:border-indigo-200 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-xs text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded">
                        {vocab.name}
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        ({vocab.values.length} values)
                      </span>
                    </div>
                    <button
                      onClick={() => handleDeleteVocabulary(vocab.id, vocab.name)}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                      title="Delete Vocabulary"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-1 font-medium italic">
                    {vocab.description}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1 truncate bg-slate-50 p-1 rounded border border-slate-100 font-mono">
                    {vocab.values.slice(0, 8).join(', ')}
                    {vocab.values.length > 8 ? ' ...' : ''}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Declarative Vocab Form */}
        <form onSubmit={handleDeclareVocabulary} className="border-t border-slate-100 pt-4 flex flex-col gap-3 shrink-0">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            Add Custom Reference List
          </span>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Name / Code ID</label>
              <input
                type="text"
                placeholder="e.g. SPECIALTY_GROUPS"
                value={vocabName}
                onChange={(e) => setVocabName(e.target.value)}
                className="bg-slate-50 text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-700 font-bold tracking-wide uppercase focus:outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Brief Description</label>
              <input
                type="text"
                placeholder="e.g. Custom clinical specialties"
                value={vocabDesc}
                onChange={(e) => setVocabDesc(e.target.value)}
                className="bg-slate-50 text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 focus:outline-none focus:border-indigo-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex justify-between items-center">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-wider font-mono">Declared Values (One Per Line)</label>
              <span className="text-[9px] text-slate-400">Lines will become reference values</span>
            </div>
            <textarea
              rows={3}
              placeholder={`Active&#10;Suspended&#10;Terminated&#10;Grace Period`}
              value={vocabRawValues}
              onChange={(e) => setVocabRawValues(e.target.value)}
              className="bg-slate-50 text-xs px-2.5 py-1.5 rounded border border-slate-200 text-slate-600 font-mono focus:outline-none focus:border-indigo-500 focus:bg-white leading-normal"
            />
          </div>

          {vocabError && (
            <div className="flex items-center gap-1.5 text-rose-500 text-[11px] font-medium">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{vocabError}</span>
            </div>
          )}

          {vocabSuccess && (
            <div className="flex items-center gap-1.5 text-emerald-600 text-[11px] font-medium bg-emerald-50 border border-emerald-100 p-1.5 rounded-lg">
              <Check className="h-3.5 w-3.5" />
              <span>Vocabulary saved! Assign it to any column in the designer tab.</span>
            </div>
          )}

          <button
            type="submit"
            className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider py-2 rounded-md flex items-center justify-center gap-1.5 transition-colors shadow-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Vocabulary Set
          </button>
        </form>
      </div>

    </div>
  );
}
