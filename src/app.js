const express = require('express');
const cors = require('cors');
const path = require('path');
const multer = require('multer');
const { createAuthMiddleware } = require('./middleware/auth');
const { createAuthRouter } = require('./routes/auth');
const { createAuthorsRouter } = require('./routes/authors');
const { createCategoriesRouter } = require('./routes/categories');
const { createBooksRouter } = require('./routes/books');

function createApp({ db, jwtSecret, uploadDir }) {
  const app = express();
  const requireAuth = createAuthMiddleware(jwtSecret);

  app.disable('x-powered-by');
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use('/uploads', express.static(uploadDir));

  app.get('/api/health', (_req, res) => res.json({ status: 'ok', database: 'sqlite' }));
  app.use('/api/auth', createAuthRouter({ db, jwtSecret }));
  app.use('/api/authors', createAuthorsRouter({ db, requireAuth }));
  app.use('/api/categories', createCategoriesRouter({ db, requireAuth }));
  app.use('/api/books', createBooksRouter({ db, requireAuth, uploadDir }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta API no encontrada.' }));

  app.use(express.static(path.join(__dirname, '..', 'public')));
  app.get(/.*/, (_req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

  app.use((error, _req, res, _next) => {
    if (error instanceof multer.MulterError) {
      return res.status(422).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'La imagen no puede superar 3 MB.' : error.message });
    }
    if (error?.message?.startsWith('Solo se admiten imágenes')) return res.status(422).json({ error: error.message });
    console.error(error);
    return res.status(500).json({ error: 'Se ha producido un error interno.' });
  });

  return app;
}

module.exports = { createApp };
