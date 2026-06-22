const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { body, param, query } = require('express-validator');
const { validateRequest } = require('../middleware/validation');

const currentYear = new Date().getFullYear();
const bookRules = [
  body('title').trim().isLength({ min: 2, max: 180 }).withMessage('El título debe tener entre 2 y 180 caracteres.'),
  body('isbn').trim().matches(/^[0-9-]{10,17}$/).withMessage('El ISBN debe contener entre 10 y 17 dígitos o guiones.'),
  body('publication_year').isInt({ min: 1000, max: currentYear + 1 }).withMessage('El año de publicación no es válido.'),
  body('description').optional().trim().isLength({ max: 3000 }).withMessage('La descripción no puede superar 3000 caracteres.'),
  body('author_id').isInt({ min: 1 }).withMessage('Debe seleccionar un autor.'),
  body('category_id').isInt({ min: 1 }).withMessage('Debe seleccionar una categoría.')
];

function createUpload(uploadDir) {
  fs.mkdirSync(uploadDir, { recursive: true });
  return multer({
    storage: multer.diskStorage({
      destination: (_req, _file, cb) => cb(null, uploadDir),
      filename: (_req, file, cb) => cb(null, `${Date.now()}-${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
    }),
    limits: { fileSize: 3 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      const allowed = ['image/jpeg', 'image/png', 'image/webp'];
      cb(allowed.includes(file.mimetype) ? null : new Error('Solo se admiten imágenes JPG, PNG o WEBP.'), allowed.includes(file.mimetype));
    }
  });
}

function bookSelect(where = '') {
  return `
    SELECT b.*, a.name AS author_name, c.name AS category_name
    FROM books b
    JOIN authors a ON a.id = b.author_id
    JOIN categories c ON c.id = b.category_id
    ${where}
  `;
}

function createBooksRouter({ db, requireAuth, uploadDir }) {
  const router = express.Router();
  const upload = createUpload(uploadDir);

  router.get('/', [
    query('search').optional().trim().isLength({ max: 120 }),
    query('author_id').optional().isInt({ min: 1 }),
    query('category_id').optional().isInt({ min: 1 }),
    validateRequest
  ], (req, res) => {
    const filters = [];
    const params = {};
    if (req.query.search) {
      filters.push('(b.title LIKE @search OR b.isbn LIKE @search OR a.name LIKE @search)');
      params.search = `%${req.query.search}%`;
    }
    if (req.query.author_id) { filters.push('b.author_id = @author_id'); params.author_id = req.query.author_id; }
    if (req.query.category_id) { filters.push('b.category_id = @category_id'); params.category_id = req.query.category_id; }
    const where = filters.length ? `WHERE ${filters.join(' AND ')}` : '';
    res.json(db.prepare(`${bookSelect(where)} ORDER BY b.title COLLATE NOCASE`).all(params));
  });

  router.get('/:id', [param('id').isInt({ min: 1 }), validateRequest], (req, res) => {
    const book = db.prepare(bookSelect('WHERE b.id = ?')).get(req.params.id);
    if (!book) return res.status(404).json({ error: 'Libro no encontrado.' });
    return res.json(book);
  });

  router.post('/', requireAuth, [...bookRules, validateRequest], (req, res, next) => {
    try {
      const author = db.prepare('SELECT id FROM authors WHERE id = ?').get(req.body.author_id);
      const category = db.prepare('SELECT id FROM categories WHERE id = ?').get(req.body.category_id);
      if (!author || !category) return res.status(422).json({ error: 'El autor o la categoría seleccionados no existen.' });

      const result = db.prepare(`
        INSERT INTO books (title, isbn, publication_year, description, author_id, category_id)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(req.body.title, req.body.isbn, req.body.publication_year, req.body.description || '', req.body.author_id, req.body.category_id);
      res.status(201).json(db.prepare(bookSelect('WHERE b.id = ?')).get(result.lastInsertRowid));
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Ya existe un libro con ese ISBN.' });
      return next(error);
    }
  });

  router.put('/:id', requireAuth, [param('id').isInt({ min: 1 }), ...bookRules, validateRequest], (req, res, next) => {
    try {
      const author = db.prepare('SELECT id FROM authors WHERE id = ?').get(req.body.author_id);
      const category = db.prepare('SELECT id FROM categories WHERE id = ?').get(req.body.category_id);
      if (!author || !category) return res.status(422).json({ error: 'El autor o la categoría seleccionados no existen.' });

      const result = db.prepare(`
        UPDATE books SET title = ?, isbn = ?, publication_year = ?, description = ?,
          author_id = ?, category_id = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(req.body.title, req.body.isbn, req.body.publication_year, req.body.description || '', req.body.author_id, req.body.category_id, req.params.id);
      if (!result.changes) return res.status(404).json({ error: 'Libro no encontrado.' });
      return res.json(db.prepare(bookSelect('WHERE b.id = ?')).get(req.params.id));
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Ya existe un libro con ese ISBN.' });
      return next(error);
    }
  });

  router.post('/:id/cover', requireAuth, [param('id').isInt({ min: 1 }), validateRequest], upload.single('cover'), (req, res) => {
    const existing = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!existing) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(404).json({ error: 'Libro no encontrado.' });
    }
    if (!req.file) return res.status(422).json({ error: 'Debe adjuntar una imagen en el campo cover.' });

    if (existing.cover_image) {
      const oldFile = path.join(uploadDir, path.basename(existing.cover_image));
      if (fs.existsSync(oldFile)) fs.unlinkSync(oldFile);
    }
    const coverPath = `/uploads/${req.file.filename}`;
    db.prepare('UPDATE books SET cover_image = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(coverPath, req.params.id);
    return res.json(db.prepare(bookSelect('WHERE b.id = ?')).get(req.params.id));
  });

  router.delete('/:id', requireAuth, [param('id').isInt({ min: 1 }), validateRequest], (req, res) => {
    const book = db.prepare('SELECT * FROM books WHERE id = ?').get(req.params.id);
    if (!book) return res.status(404).json({ error: 'Libro no encontrado.' });
    db.prepare('DELETE FROM books WHERE id = ?').run(req.params.id);
    if (book.cover_image) {
      const imageFile = path.join(uploadDir, path.basename(book.cover_image));
      if (fs.existsSync(imageFile)) fs.unlinkSync(imageFile);
    }
    return res.status(204).end();
  });

  return router;
}

module.exports = { createBooksRouter };
