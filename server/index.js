import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const dataDirectory = new URL('../data/', import.meta.url);
mkdirSync(dataDirectory, { recursive: true });
const databasePath = fileURLToPath(new URL('candidaturas.sqlite', dataDirectory));
const { app } = createApp(databasePath);
const port = Number(process.env.PORT ?? 3000);

app.listen(port, '127.0.0.1', () => console.log(`Painel disponível em http://127.0.0.1:${port}`));
