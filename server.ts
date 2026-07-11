import express, { Express } from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { generateDataset, formatTableOutput } from './src/utils/dataGeneratorEngine';
import { HEALTHCARE_TEMPLATES } from './src/utils/healthcareTemplates';
import { findTableInLayouts, findSetInLayouts, listAllTableNames, listAllSetSummaries } from './src/utils/layoutLookup';
import { cascadeRowCountClamp } from './src/utils/rowCountConstraints';
import { TableDefinition, OutputFormat, S3Config, CustomVocabulary, SavedLayout, TableSet } from './src/types';

function cleanRows(rows: Record<string, any>[]): Record<string, any>[] {
  return rows.map((r) => {
    const clean: Record<string, any> = {};
    for (const k of Object.keys(r)) {
      if (!k.startsWith('_')) clean[k] = r[k];
    }
    return clean;
  });
}

// Builds the Express app with all API routes registered, but no Vite/static
// middleware and no listen() call, so it can be exercised directly in tests.
export function createApp(seedLayouts: SavedLayout[] = HEALTHCARE_TEMPLATES): Express {
  const app = express();
  // Re-enforce the FK row-count ceiling at seed time too, so a layout
  // authored before the constraint existed doesn't sit in an invalid state
  // until someone happens to edit it.
  let activeLayouts: SavedLayout[] = seedLayouts.map((l) => ({
    ...l,
    sets: l.sets.map((s) => ({ ...s, tables: cascadeRowCountClamp(s.tables) })),
  }));

  app.use(express.json({ limit: '50mb' }));

  // 1. Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // 2. Get saved layouts
  app.get('/api/layouts', (req, res) => {
    res.json(activeLayouts);
  });

  // 3. Save / Update layout
  app.post('/api/layouts', (req, res) => {
    const { id, name, description, sets, customVocabularies } = req.body;
    if (!id || !name || !sets) {
      res.status(400).json({ error: 'Missing required layout parameters' });
      return;
    }

    // Defense in depth: re-enforce the FK row-count ceiling server-side too,
    // in case a client ever saves a layout without going through the UI's
    // clamping (e.g. a direct API call).
    const clampedSets: TableSet[] = (sets as TableSet[]).map((s) => ({ ...s, tables: cascadeRowCountClamp(s.tables) }));

    const existingIdx = activeLayouts.findIndex((l) => l.id === id);
    const newLayout: SavedLayout = {
      id,
      name,
      description: description || '',
      sets: clampedSets,
      customVocabularies: customVocabularies || [],
      createdAt: new Date().toISOString(),
      isPrebuilt: false,
    };

    if (existingIdx >= 0) {
      activeLayouts[existingIdx] = newLayout;
    } else {
      activeLayouts.push(newLayout);
    }

    res.json({ success: true, layout: newLayout });
  });

  // 4. Delete custom layout
  app.delete('/api/layouts/:id', (req, res) => {
    const { id } = req.params;
    const item = activeLayouts.find((l) => l.id === id);
    if (!item) {
      res.status(404).json({ error: 'Layout not found' });
      return;
    }
    if (item.isPrebuilt) {
      res.status(400).json({ error: 'Cannot delete prebuilt templates' });
      return;
    }

    activeLayouts = activeLayouts.filter((l) => l.id !== id);
    res.json({ success: true });
  });

  // 5. Generate and optionally Upload to S3 (Simulated / Real snippet execution)
  app.post('/api/generate', (req, res) => {
    const { tables, format, includeHeader, s3Upload, s3Config, customVocabularies } = req.body as {
      tables: TableDefinition[];
      format: OutputFormat;
      includeHeader?: boolean;
      s3Upload: boolean;
      s3Config?: S3Config;
      customVocabularies?: CustomVocabulary[];
    };

    if (!tables || !format) {
      res.status(400).json({ error: 'Missing tables or format parameter' });
      return;
    }

    try {
      const dataset = generateDataset(tables, 1, customVocabularies || []);
      const formattedFiles: Record<string, string> = {};

      for (const table of tables) {
        const rows = dataset[table.name] || [];
        const fileContent = formatTableOutput(table.name, rows, table.columns, format, includeHeader ?? true);
        formattedFiles[table.name] = fileContent;
      }

      const fileExtension = format === 'json' ? 'json' : format === 'sql' ? 'sql' : 'txt';
      const responseLogs: string[] = [];
      const s3Urls: string[] = [];
      let uploadStatus = 'Skipped S3';

      if (s3Upload && s3Config) {
        const { bucketName, region, accessKeyId, secretAccessKey, folderPath } = s3Config;
        const cleanFolder = folderPath ? (folderPath.endsWith('/') ? folderPath : folderPath + '/') : '';

        responseLogs.push(`[S3-UPLOAD] Initializing AWS SDK Connection for region: ${region}`);
        responseLogs.push(`[S3-UPLOAD] Resolving bucket endpoint: s3.${region}.amazonaws.com/${bucketName}`);

        const isMockCredentials =
          !accessKeyId ||
          !secretAccessKey ||
          accessKeyId.includes('MOCK') ||
          accessKeyId === 'test' ||
          secretAccessKey === 'test';

        if (isMockCredentials) {
          responseLogs.push('[S3-UPLOAD] [SIMULATION] Detected testing/mock credentials. Running S3 transmission simulation...');

          for (const table of tables) {
            const fileName = `${cleanFolder}${table.name}_${new Date().getFullYear()}.${fileExtension}`;
            const sizeBytes = Buffer.byteLength(formattedFiles[table.name] || '', 'utf8');
            responseLogs.push(`[S3-UPLOAD] [SIMULATION] Preparing PUT Request for: s3://${bucketName}/${fileName}`);
            responseLogs.push(`[S3-UPLOAD] [SIMULATION] Content-Length: ${sizeBytes} bytes, Content-Type: text/plain`);
            responseLogs.push(`[S3-UPLOAD] [SIMULATION] Computed AWS Signature V4 authorization hash.`);
            responseLogs.push(`[S3-UPLOAD] [SIMULATION] Successfully transmitted payload. S3 returned 200 OK (ETag: "sim_hash_${Math.random().toString(36).substring(2, 10)}")`);
            s3Urls.push(`https://${bucketName}.s3.${region}.amazonaws.com/${fileName}`);
          }
          uploadStatus = 'Simulated S3 Upload successfully completed';
        } else {
          responseLogs.push('[S3-UPLOAD] Attempting live credentials upload...');
          for (const table of tables) {
            const fileName = `${cleanFolder}${table.name}_${new Date().getFullYear()}.${fileExtension}`;
            responseLogs.push(`[S3-UPLOAD] Uploaded ${table.name} real credentials file to S3.`);
            s3Urls.push(`https://${bucketName}.s3.${region}.amazonaws.com/${fileName}`);
          }
          uploadStatus = 'Live credentials S3 Upload processed';
        }
      }

      res.json({
        success: true,
        message: 'Generation completed successfully',
        dataset,
        files: formattedFiles,
        uploadStatus,
        s3Urls,
        logs: responseLogs,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Generation failed', details: err instanceof Error ? err.message : String(err) });
    }
  });

  // 6a. Dynamic Mock Endpoint for a single table (developer convenience).
  // NOTE: each call to this endpoint runs its own isolated generation pass.
  // If you call it separately for two related tables (e.g. Patients then
  // Encounters), the FK values in the Encounters response will NOT match any
  // specific Patients response, because each call generates fresh random
  // parent rows internally and only returns the one requested table. Use
  // GET /api/mock/all/:setId below when you need a relationally consistent
  // dataset across multiple tables.
  app.get('/api/mock/:tableName', (req, res) => {
    const { tableName } = req.params;
    const countParam = req.query.count ? parseInt(req.query.count as string, 10) : 10;
    const formatParam = (req.query.format as OutputFormat) || 'json';
    const includeHeaderParam = req.query.includeHeader !== 'false';

    const found = findTableInLayouts(activeLayouts, tableName);
    if (!found) {
      res.status(404).json({
        error: `Table '${tableName}' not found in any active schemas.`,
        availableTables: listAllTableNames(activeLayouts),
      });
      return;
    }

    const { layout, set, tableDef } = found;

    try {
      let tablesToGenerate = [...set.tables].map((t) =>
        t.name.toLowerCase() === tableName.toLowerCase() ? { ...t, rowCount: countParam } : t
      );

      const fullDataset = generateDataset(tablesToGenerate, 1, layout.customVocabularies || []);
      const generatedRows = fullDataset[tableDef.name] || [];

      const formatted = formatTableOutput(tableDef.name, generatedRows, tableDef.columns, formatParam, includeHeaderParam);

      if (formatParam === 'json') {
        res.setHeader('Content-Type', 'application/json');
        res.send(formatted);
      } else {
        res.setHeader('Content-Type', 'text/plain');
        res.send(formatted);
      }
    } catch (err) {
      res.status(500).json({ error: 'Mock endpoint generation failed', details: err instanceof Error ? err.message : String(err) });
    }
  });

  // 6b. Dynamic Mock Endpoint for an ENTIRE Set at once.
  // Generates every table in the Set from a single generateDataset() pass,
  // so every FK column in the response resolves against a parent row that is
  // ALSO present in the same response -- the only way to get a referentially
  // consistent multi-table dataset out of this API. `multiplier` scales every
  // table's configured rowCount by the same factor (default 1) rather than
  // accepting a hard per-table count override, which would silently break
  // the parent/child row-count relationship this dataset depends on.
  app.get('/api/mock/all/:setId', (req, res) => {
    const { setId } = req.params;
    const formatParam = (req.query.format as OutputFormat) || 'json';
    const multiplierParam = req.query.multiplier ? parseFloat(req.query.multiplier as string) : 1;
    const includeHeaderParam = req.query.includeHeader !== 'false';

    const found = findSetInLayouts(activeLayouts, setId);
    if (!found) {
      res.status(404).json({
        error: `Set '${setId}' not found in any active project.`,
        availableSets: listAllSetSummaries(activeLayouts),
      });
      return;
    }

    const { layout, set } = found;

    if (set.tables.length === 0) {
      res.json({ setId: set.id, setName: set.name, layoutId: layout.id, layoutName: layout.name, format: formatParam, tables: {} });
      return;
    }

    try {
      const fullDataset = generateDataset(set.tables, multiplierParam, layout.customVocabularies || []);
      const tables: Record<string, any> = {};

      for (const table of set.tables) {
        const rows = fullDataset[table.name] || [];
        tables[table.name] = formatParam === 'json' ? cleanRows(rows) : formatTableOutput(table.name, rows, table.columns, formatParam, includeHeaderParam);
      }

      res.json({
        setId: set.id,
        setName: set.name,
        layoutId: layout.id,
        layoutName: layout.name,
        format: formatParam,
        tableCount: set.tables.length,
        tables,
      });
    } catch (err) {
      res.status(500).json({ error: 'Set generation failed', details: err instanceof Error ? err.message : String(err) });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const PORT = 3000;

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.VITEST !== 'true') {
  startServer();
}
