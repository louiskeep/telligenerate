import { TableDefinition, ColumnDefinition, OutputFormat, CustomVocabulary } from '../types';
import { generateFakerValue } from './fakerGenerators';
import { evaluateSqlFormula } from './sqlEvaluator';

// Sort tables so parent tables (no foreign keys or whose dependencies are already resolved) are generated first
export function sortTablesByDependency(tables: TableDefinition[]): TableDefinition[] {
  const sorted: TableDefinition[] = [];
  const visited = new Set<string>();
  const visiting = new Set<string>();

  function visit(table: TableDefinition) {
    if (visiting.has(table.name)) {
      // Circular dependency detected, break out to prevent infinite recursion
      return;
    }
    if (!visited.has(table.name)) {
      visiting.add(table.name);

      // Find all tables this table depends on
      const dependencies = table.columns
        .filter(col => col.config.foreignKeyTable)
        .map(col => col.config.foreignKeyTable as string);

      for (const depName of dependencies) {
        const depTable = tables.find(t => t.name === depName);
        if (depTable) {
          visit(depTable);
        }
      }

      visiting.delete(table.name);
      visited.add(table.name);
      sorted.push(table);
    }
  }

  for (const table of tables) {
    visit(table);
  }

  return sorted;
}

// Generate data for all tables, respecting referential integrity
export function generateDataset(
  tables: TableDefinition[],
  rowCountMultiplier: number = 1,
  customVocabularies: CustomVocabulary[] = []
): Record<string, Record<string, any>[]> {
  const sortedTables = sortTablesByDependency(tables);
  const dataset: Record<string, Record<string, any>[]> = {};

  for (const table of sortedTables) {
    const tableRows: Record<string, any>[] = [];
    const count = Math.max(1, Math.round(table.rowCount * rowCountMultiplier));

    for (let i = 0; i < count; i++) {
      const rowData: Record<string, any> = {};

      // 1. Process standard, faker, constant, sequence, and reference columns
      for (const col of table.columns) {
        // Skip SQL composite columns and Foreign Key columns in first pass
        if (col.type === 'sql' || col.config.foreignKeyTable) {
          continue;
        }

        // Apply Null Percentage if defined
        if (col.config.nullable && col.config.nullPercentage !== undefined) {
          const rand = Math.random() * 100;
          if (rand < col.config.nullPercentage) {
            rowData[col.name] = null;
            continue;
          }
        }

        let val: any = '';
        if (col.type === 'sequence') {
          val = i + 1;
        } else if (col.type === 'constant') {
          val = col.config.constantValue !== undefined ? col.config.constantValue : '';
        } else if (col.type === 'reference') {
          const vocabId = col.config.customVocabularyId;
          const vocab = customVocabularies?.find(v => v.id === vocabId);
          if (vocab && vocab.values && vocab.values.length > 0) {
            val = vocab.values[Math.floor(Math.random() * vocab.values.length)];
          } else {
            val = 'REF_EMPTY';
          }
        } else if (col.type === 'faker') {
          val = generateFakerValue(col.generator, col.config, i, {
            rowData,
            previousRows: tableRows,
          });
        }

        // Add prefix / suffix
        if (val !== null && val !== undefined && val !== '') {
          if (col.config.prefix) val = col.config.prefix + val;
          if (col.config.suffix) val = val + col.config.suffix;
        }

        rowData[col.name] = val;
      }

      // 2. Process Foreign Keys (Referential Integrity)
      // Columns EXPLICITLY grouped via config.relationshipGroup (e.g.
      // patient_id + patient_last_name, both describing "this patient") must
      // agree on which parent row they came from -- pick that row once per
      // (parent table, group) per generated row, lazily, and have every FK
      // column sharing that group reuse the pick instead of rolling
      // independently. Columns WITHOUT a shared group are independent
      // relationships (e.g. primary_provider_id vs referring_provider_id,
      // both -> Providers) and keep their own random pick, unchanged from
      // before -- grouping is opt-in specifically so two distinct roles
      // pointing at the same table are never silently forced to match.
      const pickedParentRowByGroup = new Map<string, Record<string, any>>();

      for (const col of table.columns) {
        if (!col.config.foreignKeyTable || !col.config.foreignKeyColumn) {
          continue;
        }

        // Apply Null Percentage
        if (col.config.nullable && col.config.nullPercentage !== undefined) {
          const rand = Math.random() * 100;
          if (rand < col.config.nullPercentage) {
            rowData[col.name] = null;
            continue;
          }
        }

        const parentTableData = dataset[col.config.foreignKeyTable];
        if (parentTableData && parentTableData.length > 0) {
          // Ungrouped columns key on their own id so they never share a pick.
          const cacheKey = `${col.config.foreignKeyTable}::${col.config.relationshipGroup || col.id}`;
          let pickedRow = pickedParentRowByGroup.get(cacheKey);
          if (!pickedRow) {
            pickedRow = parentTableData[Math.floor(Math.random() * parentTableData.length)];
            pickedParentRowByGroup.set(cacheKey, pickedRow);
          }
          const parentVal = pickedRow[col.config.foreignKeyColumn];
          rowData[col.name] = parentVal !== undefined ? parentVal : null;
        } else {
          // Fallback if parent table wasn't generated yet or is empty
          rowData[col.name] = col.type === 'faker'
            ? generateFakerValue(col.generator, col.config, i, { rowData, previousRows: tableRows })
            : `FK_MISSING_${col.config.foreignKeyTable}`;
        }
      }

      // 3. Process SQL Composite columns (they may rely on generated standard values or FK values in the row!)
      for (const col of table.columns) {
        if (col.type !== 'sql') {
          continue;
        }

        const formula = col.config.formula || '';
        let val = evaluateSqlFormula(formula, rowData, i);

        // Add prefix / suffix
        if (col.config.prefix) val = col.config.prefix + val;
        if (col.config.suffix) val = val + col.config.suffix;

        rowData[col.name] = val;
      }

      tableRows.push(rowData);
    }

    dataset[table.name] = tableRows;
  }

  return dataset;
}

// Convert dataset to CSV
export function convertToCSV(rows: Record<string, any>[], delimiter = ',', includeHeader = true): string {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]).filter(k => !k.startsWith('_')); // skip internal hidden metadata keys

  const csvRows = [];
  if (includeHeader) {
    csvRows.push(headers.join(delimiter));
  }

  // add rows
  for (const row of rows) {
    const values = headers.map(header => {
      const val = row[header];
      if (val === null || val === undefined) {
        return '';
      }
      const str = String(val);
      // Escape quotes and wrap in quotes if contains delimiter, newline, or quotes
      if (str.includes(delimiter) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    });
    csvRows.push(values.join(delimiter));
  }

  return csvRows.join('\n');
}

// Convert dataset to Fixed-Width
export function convertToFixedWidth(rows: Record<string, any>[], columns: ColumnDefinition[]): string {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]).filter(k => !k.startsWith('_'));

  const lines: string[] = [];

  for (const row of rows) {
    let line = '';
    for (const header of headers) {
      const colDef = columns.find(c => c.name === header);
      const width = colDef?.config?.width || 15;
      const padChar = colDef?.config?.paddingChar || ' ';
      const padAlign = colDef?.config?.paddingAlign || 'left';

      let valStr = row[header] === null || row[header] === undefined ? '' : String(row[header]);

      // Truncate if too long
      if (valStr.length > width) {
        valStr = valStr.substring(0, width);
      }

      // Pad to fit exact width
      const padLength = width - valStr.length;
      const padding = padChar.repeat(padLength);

      if (padAlign === 'right') {
        line += padding + valStr;
      } else {
        line += valStr + padding;
      }
    }
    lines.push(line);
  }

  return lines.join('\n');
}

// Convert dataset to SQL Insert Script
export function convertToSQL(tableName: string, rows: Record<string, any>[]): string {
  if (!rows || rows.length === 0) return '';
  const headers = Object.keys(rows[0]).filter(k => !k.startsWith('_'));

  const sqlStatements = [];
  for (const row of rows) {
    const columnsPart = headers.join(', ');
    const valuesPart = headers
      .map(header => {
        const val = row[header];
        if (val === null || val === undefined) {
          return 'NULL';
        }
        if (typeof val === 'number') {
          return val;
        }
        // Escape single quotes for SQL
        return `'${String(val).replace(/'/g, "''")}'`;
      })
      .join(', ');

    sqlStatements.push(`INSERT INTO ${tableName} (${columnsPart}) VALUES (${valuesPart});`);
  }

  return sqlStatements.join('\n');
}

// Format a single table's generated records based on format option
export function formatTableOutput(
  tableName: string,
  rows: Record<string, any>[],
  columns: ColumnDefinition[],
  format: OutputFormat,
  includeHeader = true
): string {
  switch (format) {
    case 'csv':
      return convertToCSV(rows, ',', includeHeader);
    case 'pipe':
      return convertToCSV(rows, '|', includeHeader);
    case 'json':
      // Filter out internal variables from JSON
      const cleanRows = rows.map(r => {
        const clean: Record<string, any> = {};
        for (const k of Object.keys(r)) {
          if (!k.startsWith('_')) {
            clean[k] = r[k];
          }
        }
        return clean;
      });
      return JSON.stringify(cleanRows, null, 2);
    case 'sql':
      return convertToSQL(tableName, rows);
    case 'fixedWidth':
      return convertToFixedWidth(rows, columns);
    default:
      return '';
  }
}
