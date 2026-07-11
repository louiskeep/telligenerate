import React, { useState, useEffect } from 'react';
import { Eye, Table, FileText, Download, Play, RefreshCw, Layers, ShieldCheck, Terminal, Copy, Check } from 'lucide-react';
import { TableDefinition, ColumnDefinition, OutputFormat, CustomVocabulary } from '../types';
import { generateDataset, formatTableOutput } from '../utils/dataGeneratorEngine';
import { evaluateSqlFormula } from '../utils/sqlEvaluator';
import JSZip from 'jszip';

interface DataPreviewerProps {
  table: TableDefinition;
  allTables: TableDefinition[];
  activeSetId: string;
  rowCountMultiplier: number;
  outputFormat: OutputFormat;
  onUpdateFormat: (format: OutputFormat) => void;
  includeHeader: boolean;
  onUpdateIncludeHeader: (value: boolean) => void;
  customVocabularies?: CustomVocabulary[];
}

export default function DataPreviewer({
  table,
  allTables,
  activeSetId,
  rowCountMultiplier,
  outputFormat,
  onUpdateFormat,
  includeHeader,
  onUpdateIncludeHeader,
  customVocabularies = [],
}: DataPreviewerProps) {
  const isDelimitedFormat = outputFormat === 'csv' || outputFormat === 'pipe';
  const [viewType, setViewType] = useState<'grid' | 'raw' | 'mockApi'>('grid');
  const [previewRows, setPreviewRows] = useState<Record<string, any>[]>([]);
  const [fullData, setFullData] = useState<Record<string, Record<string, any>[]>>({});
  const [loading, setLoading] = useState(false);
  const [formulaTest, setFormulaTest] = useState("CONCAT('MEM-', UPPER(SUBSTR(last_name, 1, 3)), '-', SEQUENCE())");
  const [formulaResult, setFormulaResult] = useState('');
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedAllUrl, setCopiedAllUrl] = useState(false);

  // Generate dataset for preview (normally generates 10 rows for ultra-fast designer responsiveness)
  const handleRegeneratePreview = () => {
    setLoading(true);
    setTimeout(() => {
      try {
        // Generate raw records (we use multiplier 1, but cap count to 12 for the grid preview to keep it fast)
        const previewTables = allTables.map((t) => ({
          ...t,
          rowCount: t.id === table.id ? Math.min(12, t.rowCount) : Math.min(5, t.rowCount),
        }));

        const generated = generateDataset(previewTables, 1, customVocabularies);
        setFullData(generated);
        setPreviewRows(generated[table.name] || []);

        // Trigger SQL evaluation test for first row if available
        if (generated[table.name] && generated[table.name].length > 0) {
          const firstRow = generated[table.name][0];
          const evaluated = evaluateSqlFormula(formulaTest, firstRow, 0);
          setFormulaResult(evaluated);
        } else {
          setFormulaResult('');
        }
      } catch (err) {
        console.error('Preview Generation Failed:', err);
      } finally {
        setLoading(false);
      }
    }, 150);
  };

  // Re-run generation when table, columns, or custom vocabularies change
  useEffect(() => {
    handleRegeneratePreview();
  }, [table.id, table.columns, allTables.length, customVocabularies]);

  // Handle live formula testing
  const handleTestFormula = () => {
    if (previewRows.length > 0) {
      const res = evaluateSqlFormula(formulaTest, previewRows[0], 0);
      setFormulaResult(res);
    } else {
      setFormulaResult('[No row data available to evaluate]');
    }
  };

  // Download all files as a ZIP package
  const handleDownloadZip = async () => {
    setLoading(true);
    try {
      const zip = new JSZip();
      
      // Generate full database records using multipliers
      const fullDataset = generateDataset(allTables, rowCountMultiplier);
      const fileExtension = outputFormat === 'json' ? 'json' : outputFormat === 'sql' ? 'sql' : 'txt';

      for (const t of allTables) {
        const rows = fullDataset[t.name] || [];
        const content = formatTableOutput(t.name, rows, t.columns, outputFormat, isDelimitedFormat ? includeHeader : true);
        zip.file(`${t.name}_export.${fileExtension}`, content);
      }

      const zipBlob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(zipBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `caredata_synthetic_database_${outputFormat}.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to package ZIP: ' + err);
    } finally {
      setLoading(false);
    }
  };

  // Get current raw formatted file content for preview tab
  const getRawFileContent = () => {
    if (previewRows.length === 0) return 'No preview records generated.';
    return formatTableOutput(table.name, previewRows, table.columns, outputFormat, isDelimitedFormat ? includeHeader : true);
  };

  const includeHeaderQueryParam = isDelimitedFormat && !includeHeader ? '&includeHeader=false' : '';
  const mockApiUrl = `${window.location.origin}/api/mock/${table.name}?count=15&format=${outputFormat}${includeHeaderQueryParam}`;
  const mockApiAllUrl = `${window.location.origin}/api/mock/all/${activeSetId}?format=${outputFormat}${includeHeaderQueryParam}`;

  const handleCopyMockUrl = () => {
    navigator.clipboard.writeText(mockApiUrl);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1500);
  };

  const handleCopyMockAllUrl = () => {
    navigator.clipboard.writeText(mockApiAllUrl);
    setCopiedAllUrl(true);
    setTimeout(() => setCopiedAllUrl(false), 1500);
  };

  return (
    <div className="flex-1 bg-slate-50 flex flex-col min-h-0 border-l border-slate-200">
      {/* Tab Control Bar */}
      <div className="bg-white border-b border-slate-200 px-6 py-4 shrink-0 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 bg-slate-100 p-0.5 rounded-lg border border-slate-200 w-fit shrink-0">
          <button
            onClick={() => setViewType('grid')}
            className={`text-xs px-3.5 py-1.5 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
              viewType === 'grid'
                ? 'bg-white text-slate-800 shadow'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Table className="h-3.5 w-3.5" />
            Interactive Data Grid
          </button>
          <button
            onClick={() => setViewType('raw')}
            className={`text-xs px-3.5 py-1.5 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
              viewType === 'raw'
                ? 'bg-white text-slate-800 shadow'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            Raw Source Code
          </button>
          <button
            onClick={() => setViewType('mockApi')}
            className={`text-xs px-3.5 py-1.5 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
              viewType === 'mockApi'
                ? 'bg-white text-slate-800 shadow'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            Developer Mock API
          </button>
        </div>

        {/* Formats Selection */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-500 font-mono">FORMAT:</span>
            <select
              value={outputFormat}
              onChange={(e) => onUpdateFormat(e.target.value as OutputFormat)}
              className="text-xs bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-slate-400 font-mono text-slate-700 font-semibold"
            >
              <option value="csv">CSV (Comma-Separated)</option>
              <option value="pipe">Pipe-Separated (|)</option>
              <option value="fixedWidth">Fixed-Width Flat File</option>
              <option value="json">JSON Array</option>
              <option value="sql">SQL Insert Statements</option>
            </select>
          </div>

          <label
            className={`flex items-center gap-1.5 text-xs font-medium ${
              isDelimitedFormat ? 'text-slate-600' : 'text-slate-300 cursor-not-allowed'
            }`}
            title={isDelimitedFormat ? 'Emit a column-name header row' : 'Only applies to CSV / pipe-separated output'}
          >
            <input
              type="checkbox"
              checked={includeHeader}
              disabled={!isDelimitedFormat}
              onChange={(e) => onUpdateIncludeHeader(e.target.checked)}
              className="accent-blue-600 h-3.5 w-3.5 rounded border-slate-300 disabled:cursor-not-allowed"
            />
            Include Header Row
          </label>

          <button
            onClick={handleRegeneratePreview}
            className="p-2 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg text-slate-600 transition-colors"
            title="Regenerate Preview"
            disabled={loading}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            onClick={handleDownloadZip}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow shadow-slate-900/10 transition-colors"
          >
            <Download className="h-3.5 w-3.5" />
            Download DB (.zip)
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 p-6 min-h-0 overflow-hidden flex flex-col">
        {loading ? (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-400 gap-3 bg-white rounded-xl border border-slate-200">
            <RefreshCw className="h-6 w-6 animate-spin text-blue-500" />
            <span className="text-xs font-medium">Synthesizing relational dataset...</span>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm shadow-slate-100/40">
            
            {/* VIEW 1: DATA GRID PREVIEWER */}
            {viewType === 'grid' && (
              <div className="flex-1 flex flex-col min-h-0">
                {/* Visual HIPAA Compliance header badge */}
                <div className="bg-blue-50/40 border-b border-blue-500/10 px-4 py-2.5 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-blue-700">
                    <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
                    <span>Dynamic Client-Side HIPAA Sandbox Engine Active</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">showing first {previewRows.length} sample rows</span>
                </div>

                <div className="flex-1 overflow-x-auto overflow-y-auto">
                  {previewRows.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-slate-400 italic text-xs">
                      No columns defined to produce values. Add columns inside the Designer.
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 select-none z-10">
                        <tr>
                          {table.columns.map((col) => (
                            <th
                              key={col.id}
                              className="px-4 py-3 text-xs font-bold text-slate-500 font-mono tracking-wider bg-slate-50 border-r border-slate-150/50"
                            >
                              <div className="flex flex-col">
                                <span className="text-slate-700 text-[11px] font-bold">{col.name}</span>
                                <span className="text-[9px] text-slate-400 font-semibold normal-case">
                                  {col.type === 'sql'
                                    ? 'sql-formula'
                                    : col.config.foreignKeyTable
                                    ? `fk ➜ ${col.config.foreignKeyTable}`
                                    : col.generator}
                                </span>
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {previewRows.map((row, rowIdx) => (
                          <tr className="hover:bg-blue-50/20 transition-colors" key={rowIdx}>
                            {table.columns.map((col) => {
                              const val = row[col.name];
                              const isNull = val === null || val === undefined;
                              return (
                                <td
                                  key={col.id}
                                  className="px-4 py-2 text-xs font-mono text-slate-600 border-r border-slate-100/50 whitespace-nowrap truncate max-w-xs"
                                >
                                  {isNull ? (
                                    <span className="text-amber-600 italic bg-amber-50 px-1 py-0.5 rounded border border-amber-100 text-[10px]">
                                      null
                                    </span>
                                  ) : typeof val === 'number' && col.generator.includes('Amount') ? (
                                    <span className="text-slate-800 font-bold">${val.toFixed(2)}</span>
                                  ) : col.type === 'sql' ? (
                                    <span className="text-blue-700 font-semibold bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100/40">{String(val)}</span>
                                  ) : (
                                    String(val)
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>

                {/* Live Formula Debugger Panel */}
                <div className="border-t border-slate-200 p-4 bg-slate-50/50 flex flex-col gap-3 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <span className="p-1 bg-blue-100 text-blue-700 rounded border border-blue-200">
                      <Layers className="h-3.5 w-3.5" />
                    </span>
                    <span className="text-xs font-bold text-slate-700">Custom SQL Composite Member ID Debugger</span>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={formulaTest}
                      onChange={(e) => setFormulaTest(e.target.value)}
                      className="flex-1 bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono text-blue-800 focus:outline-none focus:border-blue-500"
                      placeholder="e.g. CONCAT('MEM-', UPPER(SUBSTR(last_name, 1, 3)), '-', SEQUENCE())"
                    />
                    <button
                      onClick={handleTestFormula}
                      className="px-4 py-1.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold uppercase tracking-wider rounded flex items-center gap-1.5 shadow-sm shadow-blue-600/10 transition-colors shrink-0"
                    >
                      <Play className="h-3 w-3 fill-current" />
                      Run Test
                    </button>
                  </div>

                  {formulaResult && (
                    <div className="flex items-center gap-2 text-xs font-mono">
                      <span className="text-slate-400 font-medium">Evaluated Output (using Row #1 context):</span>
                      <span className="font-semibold text-blue-600 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded">
                        {formulaResult}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* VIEW 2: RAW OUTPUT FILE VIEWER */}
            {viewType === 'raw' && (
              <div className="flex-1 flex flex-col min-h-0 bg-slate-950 text-slate-300">
                <div className="bg-slate-900 px-4 py-2 border-b border-slate-800 flex items-center justify-between shrink-0 font-mono text-[11px] text-slate-400">
                  <span>File Output Preview: {table.name}_export.{outputFormat === 'json' ? 'json' : outputFormat === 'sql' ? 'sql' : 'txt'}</span>
                  <span className="bg-slate-800 px-1.5 py-0.5 rounded font-medium text-[9px] uppercase tracking-wider text-slate-300">{outputFormat}</span>
                </div>
                <div className="flex-1 p-5 overflow-auto font-mono text-xs leading-relaxed select-text">
                  <pre className="whitespace-pre">
                    <code>{getRawFileContent()}</code>
                  </pre>
                </div>
              </div>
            )}

            {/* VIEW 3: DEVELOPER MOCK API INFO */}
            {viewType === 'mockApi' && (
              <div className="flex-1 p-6 flex flex-col gap-5 overflow-y-auto">
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Dynamic Live Mock API endpoints</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Developers can query TelliGenerator as an active medical Mock Server during application development.
                    This dynamically generates structured rows instantly conforming to the designed layout schema!
                  </p>
                </div>

                <div className="flex flex-col gap-2 p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">LIVE API URL (single table: {table.name})</span>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={mockApiUrl}
                      className="flex-1 bg-white border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-mono text-sky-700 select-all"
                    />
                    <button
                      onClick={handleCopyMockUrl}
                      className="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold uppercase tracking-wider rounded flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      {copiedUrl ? <Check className="h-3.5 w-3.5 text-blue-400" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy API Endpoint
                    </button>
                  </div>
                </div>

                <div className="flex flex-col gap-2 p-4 bg-emerald-50/40 rounded-xl border border-emerald-200/60">
                  <div className="flex items-center gap-1.5">
                    <Layers className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider font-mono">
                      ALL TABLES API URL (whole Set, referentially consistent)
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    The single-table endpoint above runs its own isolated generation pass per call, so hitting it
                    separately for related tables returns FK values that won't match any real row from the other
                    response. This endpoint generates every table in the current Set from one pass and returns them
                    together, so every FK column resolves against a parent row present in the same response.
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={mockApiAllUrl}
                      className="flex-1 bg-white border border-emerald-200 px-3 py-1.5 rounded-lg text-xs font-mono text-emerald-700 select-all"
                    />
                    <button
                      onClick={handleCopyMockAllUrl}
                      className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-bold uppercase tracking-wider rounded flex items-center gap-1.5 shrink-0 transition-colors"
                    >
                      {copiedAllUrl ? <Check className="h-3.5 w-3.5 text-emerald-200" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy API Endpoint
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-slate-700">Accepted Query Parameters</span>
                    <div className="border border-slate-100 rounded-lg overflow-hidden text-xs">
                      <div className="bg-slate-50 px-3 py-1.5 border-b border-slate-150 flex items-center justify-between font-mono font-medium">
                        <span className="text-slate-700 font-bold">count</span>
                        <span className="text-slate-400">number (1 - 5000)</span>
                      </div>
                      <p className="p-3 text-[11px] text-slate-500 bg-white leading-normal">
                        Sets the total number of simulated patient or claims records to compile in the API payload. Default is 10.
                      </p>
                      
                      <div className="bg-slate-50 px-3 py-1.5 border-t border-b border-slate-150 flex items-center justify-between font-mono font-medium">
                        <span className="text-slate-700 font-bold">format</span>
                        <span className="text-slate-400">csv | pipe | fixedWidth | json | sql</span>
                      </div>
                      <p className="p-3 text-[11px] text-slate-500 bg-white leading-normal">
                        Defines the stream formatting payload returned by the endpoint (JSON, CSV, delimited pipe, or fixed-width columns). Default is json.
                      </p>

                      <div className="bg-emerald-50/60 px-3 py-1.5 border-t border-b border-slate-150 flex items-center justify-between font-mono font-medium">
                        <span className="text-emerald-700 font-bold">multiplier</span>
                        <span className="text-slate-400">number (all-tables endpoint only)</span>
                      </div>
                      <p className="p-3 text-[11px] text-slate-500 bg-white leading-normal">
                        Scales every table's configured row count by the same factor. The all-tables endpoint doesn't
                        accept <code className="font-mono text-slate-600">count</code> -- a hard per-table override would
                        break the parent/child row-count ratio the referential integrity guarantee depends on. Default is 1.
                      </p>

                      <div className="bg-slate-50 px-3 py-1.5 border-t border-b border-slate-150 flex items-center justify-between font-mono font-medium">
                        <span className="text-slate-700 font-bold">includeHeader</span>
                        <span className="text-slate-400">boolean (csv | pipe only)</span>
                      </div>
                      <p className="p-3 text-[11px] text-slate-500 bg-white leading-normal">
                        Set to <code className="font-mono text-slate-600">false</code> to omit the column-name header
                        row from delimited output. Ignored for json/sql/fixedWidth. Default is true.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-slate-700 font-mono">Example Curl Queries</span>
                    <div className="bg-slate-950 text-slate-300 p-4 rounded-xl font-mono text-xs leading-relaxed relative overflow-hidden flex-1 flex flex-col justify-center gap-3">
                      <div className="w-full">
                        <span className="text-slate-500"># Fetch 25 patients in CSV format</span>
                        <div className="text-sky-450 mt-1.5 break-all">
                          curl "{mockApiUrl.split('?')[0]}?count=25&format=csv"
                        </div>
                      </div>
                      <div className="w-full">
                        <span className="text-slate-500"># Fetch the whole Set at 2x scale, referentially consistent</span>
                        <div className="text-emerald-400 mt-1.5 break-all">
                          curl "{mockApiAllUrl.split('?')[0]}?multiplier=2&format=json"
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

          </div>
        )}
      </div>
    </div>
  );
}
