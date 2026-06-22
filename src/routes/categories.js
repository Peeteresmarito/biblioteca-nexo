const express = require('express');
const { body, param } = require('express-validator');
const { validateRequest } = require('../middleware/validation');

const categoryRules = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('El nombre debe tener entre 2 y 80 caracteres.'),
  body('description').optional().trim().isLength({ max: 1000 }).withMessage('La descripción no puede superar 1000 caracteres.')
];

function createCategoriesRouter({ db, requireAuth }) {
  const router = express.Router();

  router.get('/', (_req, res) => {
    const rows = db.prepare(`
      SELECT c.*, COUNT(b.id) AS book_count
      FROM categories c LEFT JOIN books b ON b.category_id = c.id
      GROUP BY c.id ORDER BY c.name COLLATE NOCASE
    `).all();
    res.json(rows);
  });

  router.get('/:id', [param('id').isInt({ min: 1 }), validateRequest], (req, res) => {
    const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id);
    if (!category) return res.status(404).json({ error: 'Categoría no encontrada.' });
    return res.json(category);
  });

  router.post('/', requireAuth, [...categoryRules, validateRequest], (req, res, next) => {
    try {
      const result = db.prepare('INSERT INTO categories (name, description) VALUES (?, ?)')
        .run(req.body.name, req.body.description || '');
      res.status(201).json(db.prepare('SELECT * FROM categories WHERE id = ?').get(result.lastInsertRowid));
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Ya existe una categoría con ese nombre.' });
      next(error);
    }
  });

  router.put('/:id', requireAuth, [param('id').isInt({ min: 1 }), ...categoryRules, validateRequest], (req, res, next) => {
    try {
      const result = db.prepare(`
        UPDATE categories SET name = ?, description = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `).run(req.body.name, req.body.description || '', req.params.id);
      if (!result.changes) return res.status(404).json({ error: 'Categoría no encontrada.' });
      return res.json(db.prepare('SELECT * FROM categories WHERE id = ?').get(req.params.id));
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Ya existe una categoría con ese nombre.' });
      return next(error);
    }
  });

  router.delete('/:id', requireAuth, [param('id').isInt({ min: 1 }), validateRequest], (req, res) => {
    try {
      const result = db.prepare('DELETE FROM categories WHERE id = ?').run(req.params.id);
      if (!result.changes) return res.status(404).json({ error: 'Categoría no encontrada.' });
      return res.status(204).end();
    } catch (error) {
      if (error.code?.startsWith('SQLITE_CONSTRAINT')) {
        return res.status(409).json({ error: 'No se puede eliminar una categoría que tiene libros asociados.' });
      }
      throw error;
    }
  });

  return router;
}

module.exports = { createCategoriesRouter };
