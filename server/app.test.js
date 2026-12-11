import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { createApp } from './app.js';

test('API stores an application and records each actual stage change', async (t) => {
  const { app, close } = createApp();
  const server = app.listen(0, '127.0.0.1');
  t.after(async () => {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    close();
  });
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api/applications`;

  async function call(path, method, body) {
    const response = await fetch(`${base}${path}`, {
      method,
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    return { status: response.status, data: await response.json() };
  }

  assert.equal((await call('', 'POST', { company: ' ', role: 'Dev' })).status, 400);
  const created = await call('', 'POST', { company: ' Estúdio Exemplo ', role: 'Desenvolvimento web' });
  assert.equal(created.status, 201);
  assert.equal(created.data.company, 'Estúdio Exemplo');
  assert.equal(created.data.stage, 'interesse');
  const { id } = created.data;
  assert.deepEqual((await call('', 'GET')).data, [created.data]);

  assert.equal((await call(`/${id}/stage`, 'PATCH', { stage: 'invalida' })).status, 400);
  assert.equal((await call('/999/stage', 'PATCH', { stage: 'entrevista' })).status, 404);
  for (const stage of ['enviada', 'entrevista', 'entrevista']) {
    const updated = await call(`/${id}/stage`, 'PATCH', { stage });
    assert.equal(updated.status, 200);
    assert.equal(updated.data.stage, stage);
  }
  assert.equal((await call('', 'GET')).data[0].stage, 'entrevista');
  const history = await call(`/${id}/history`, 'GET');
  assert.deepEqual(history.data.map(item => item.stage), ['entrevista', 'enviada', 'interesse']);
});
