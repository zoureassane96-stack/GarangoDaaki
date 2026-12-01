import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import annonceHandler from './api/annonce.js';
import shareHandler from './api/share.js';
import sitemapHandler from './api/sitemap.js';

const app = express();
const PORT = process.env.PORT || 10000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.get('/api/annonce', annonceHandler);
app.get('/api/share', shareHandler);
app.get('/api/sitemap', sitemapHandler);

app.get('/health', (_req, res) => {
  res.status(200).send('GarangoDaaki is running');
});

app.use(express.static(__dirname));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`GarangoDaaki server listening on port ${PORT}`);
});
