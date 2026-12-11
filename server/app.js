import express from 'express';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { stageLabels } from '../shared/stages.js';

export function createApp(databasePath = ':memory:') {
  const db = new DatabaseSync(databasePath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS applications (
      id INTEGER PRIMARY KEY,
      company TEXT NOT NULL,
      role TEXT NOT NULL,
      stage TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS stage_history (
      id INTEGER PRIMARY KEY,
      application_id INTEGER NOT NULL REFERENCES applications(id),
      stage TEXT NOT NULL,
      changed_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS stage_history_application ON stage_history(application_id, id);
  `);

  const listApplications = db.prepare('SELECT * FROM applications ORDER BY id DESC');
  const getApplication = db.prepare('SELECT * FROM applications WHERE id = ?');
  const insertApplication = db.prepare(`
    INSERT INTO applications (company, role, stage, created_at) VALUES (?, ?, ?, ?)
  `);
  const updateStage = db.prepare('UPDATE applications SET stage = ? WHERE id = ?');
  const recordStage = db.prepare(`
    INSERT INTO stage_history (application_id, stage, changed_at) VALUES (?, ?, ?)
  `);
  const listHistory = db.prepare(`
    SELECT stage, changed_at FROM stage_history WHERE application_id = ? ORDER BY id DESC
  `);

  function transaction(write) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = write();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function applicationId(rawId) {
    if (!/^\d+$/.test(rawId)) return null;
    const id = Number(rawId);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  }

  const app = express();
  app.disable('x-powered-by');
  app.use('/api', express.json({ limit: '16kb' }));

  app.get('/api/applications', (_request, response) => {
    response.json(listApplications.all());
  });

  app.post('/api/applications', (request, response) => {
    const { company: rawCompany, role: rawRole, stage = 'interesse' } = request.body ?? {};
    const company = typeof rawCompany === 'string' ? rawCompany.trim() : '';
    const role = typeof rawRole === 'string' ? rawRole.trim() : '';
    if (!company || !role || company.length > 120 || role.length > 120) {
      return response.status(400).json({ error: 'Informe empresa e cargo, com até 120 caracteres cada.' });
    }
    if (typeof stage !== 'string' || !Object.hasOwn(stageLabels, stage)) {
      return response.status(400).json({ error: 'Selecione uma etapa válida.' });
    }

    const application = transaction(() => {
      const now = new Date().toISOString();
      const { lastInsertRowid } = insertApplication.run(company, role, stage, now);
      recordStage.run(lastInsertRowid, stage, now);
      return getApplication.get(lastInsertRowid);
    });
    return response.status(201).json(application);
  });

  app.patch('/api/applications/:id/stage', (request, response) => {
    const id = applicationId(request.params.id);
    const { stage } = request.body ?? {};
    if (typeof stage !== 'string' || !Object.hasOwn(stageLabels, stage)) {
      return response.status(400).json({ error: 'Selecione uma etapa válida.' });
    }

    const application = id && transaction(() => {
      const existing = getApplication.get(id);
      if (!existing || existing.stage === stage) return existing;
      updateStage.run(stage, id);
      recordStage.run(id, stage, new Date().toISOString());
      return getApplication.get(id);
    });
    if (!application) return response.status(404).json({ error: 'Candidatura não encontrada.' });
    return response.json(application);
  });

  app.get('/api/applications/:id/history', (request, response) => {
    const id = applicationId(request.params.id);
    if (!id || !getApplication.get(id)) {
      return response.status(404).json({ error: 'Candidatura não encontrada.' });
    }
    return response.json(listHistory.all(id));
  });

  app.use('/api', (_request, response) => {
    response.status(404).json({ error: 'Rota não encontrada.' });
  });
  app.use('/api', (error, _request, response, _next) => {
    if (error.type === 'entity.parse.failed') return response.status(400).json({ error: 'JSON inválido.' });
    if (error.type === 'entity.too.large') return response.status(413).json({ error: 'Requisição muito grande.' });
    console.error(error);
    return response.status(500).json({ error: 'Não foi possível concluir a solicitação.' });
  });
  app.use(express.static(fileURLToPath(new URL('../dist', import.meta.url))));

  return { app, close: () => db.close() };
}
