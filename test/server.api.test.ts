import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../server';
import { SavedLayout } from '../src/types';

function seedLayout(): SavedLayout[] {
  return [
    {
      id: 'test-layout',
      name: 'Test Layout',
      description: '',
      createdAt: new Date(0).toISOString(),
      customVocabularies: [{ id: 'vocab-1', name: 'Regions', description: '', values: ['North', 'South'] }],
      sets: [
        {
          id: 'test-set',
          name: 'Test Set',
          tables: [
            {
              id: 't-patients',
              name: 'Patients',
              rowCount: 20,
              columns: [
                { id: 'p1', name: 'patient_id', type: 'sequence', generator: 'system.sequence', config: {} },
                { id: 'p2', name: 'region', type: 'reference', generator: 'system.reference', config: { customVocabularyId: 'vocab-1' } },
              ],
            },
            {
              id: 't-encounters',
              name: 'Encounters',
              rowCount: 15,
              columns: [
                { id: 'e1', name: 'encounter_id', type: 'sequence', generator: 'system.sequence', config: {} },
                {
                  id: 'e2',
                  name: 'patient_id',
                  type: 'faker',
                  generator: 'system.constant',
                  config: { foreignKeyTable: 'Patients', foreignKeyColumn: 'patient_id' },
                },
              ],
            },
          ],
        },
      ],
    },
  ];
}

describe('GET /api/mock/all/:setId', () => {
  it('returns every table in the set generated from one consistent pass', async () => {
    const app = createApp(seedLayout());
    const res = await request(app).get('/api/mock/all/test-set').expect(200);

    expect(res.body.setId).toBe('test-set');
    expect(res.body.tableCount).toBe(2);
    expect(Object.keys(res.body.tables).sort()).toEqual(['Encounters', 'Patients']);

    const parentIds = new Set(res.body.tables.Patients.map((r: any) => r.patient_id));
    for (const row of res.body.tables.Encounters) {
      expect(parentIds.has(row.patient_id)).toBe(true);
    }
  });

  it('resolves custom vocabulary reference columns using the layout-level vocabularies', async () => {
    const app = createApp(seedLayout());
    const res = await request(app).get('/api/mock/all/test-set').expect(200);
    for (const row of res.body.tables.Patients) {
      expect(['North', 'South']).toContain(row.region);
    }
  });

  it('scales all tables by multiplier while preserving referential integrity', async () => {
    const app = createApp(seedLayout());
    const res = await request(app).get('/api/mock/all/test-set?multiplier=2').expect(200);
    expect(res.body.tables.Patients.length).toBe(40);
    expect(res.body.tables.Encounters.length).toBe(30);
  });

  it('404s with the list of available sets when the set id is unknown', async () => {
    const app = createApp(seedLayout());
    const res = await request(app).get('/api/mock/all/nonexistent-set').expect(404);
    expect(res.body.availableSets).toEqual(
      expect.arrayContaining([expect.objectContaining({ setId: 'test-set' })])
    );
  });
});

describe('GET /api/mock/:tableName (single table, unchanged contract)', () => {
  it('still returns rows for a single table and honors ?count', async () => {
    const app = createApp(seedLayout());
    const res = await request(app).get('/api/mock/Patients?count=3').expect(200);
    const rows = JSON.parse(res.text);
    expect(rows.length).toBe(3);
  });

  it('now also resolves custom vocabulary references (previously silently dropped)', async () => {
    const app = createApp(seedLayout());
    const res = await request(app).get('/api/mock/Patients?count=4').expect(200);
    const rows = JSON.parse(res.text);
    for (const row of rows) {
      expect(['North', 'South']).toContain(row.region);
    }
  });

  it('404s with the list of available tables when the table is unknown', async () => {
    const app = createApp(seedLayout());
    const res = await request(app).get('/api/mock/NoSuchTable').expect(404);
    expect(res.body.availableTables).toEqual(expect.arrayContaining(['Patients', 'Encounters']));
  });
});

describe('POST /api/layouts row-count clamping', () => {
  it('clamps a child table rowCount down to its parent on save, even if the client sent an invalid ratio', async () => {
    const app = createApp(seedLayout());
    const badLayout = {
      id: 'bad-layout',
      name: 'Bad Layout',
      description: '',
      sets: [
        {
          id: 'bad-set',
          name: 'Bad Set',
          tables: [
            {
              id: 't-patients',
              name: 'Patients',
              rowCount: 5,
              columns: [{ id: 'p1', name: 'patient_id', type: 'sequence', generator: 'system.sequence', config: {} }],
            },
            {
              id: 't-encounters',
              name: 'Encounters',
              rowCount: 999,
              columns: [
                { id: 'e1', name: 'encounter_id', type: 'sequence', generator: 'system.sequence', config: {} },
                {
                  id: 'e2',
                  name: 'patient_id',
                  type: 'faker',
                  generator: 'system.constant',
                  config: { foreignKeyTable: 'Patients', foreignKeyColumn: 'patient_id' },
                },
              ],
            },
          ],
        },
      ],
    };

    const saveRes = await request(app).post('/api/layouts').send(badLayout).expect(200);
    const savedEncounters = saveRes.body.layout.sets[0].tables.find((t: any) => t.name === 'Encounters');
    expect(savedEncounters.rowCount).toBe(5);

    const getRes = await request(app).get('/api/layouts').expect(200);
    const persisted = getRes.body.find((l: any) => l.id === 'bad-layout');
    expect(persisted.sets[0].tables.find((t: any) => t.name === 'Encounters').rowCount).toBe(5);
  });
});
