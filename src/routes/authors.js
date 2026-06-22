const express = require('express');
const { body, param } = require('express-validator');
const { validateRequest } = require('../middleware/validation');

const authorRules = [
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('El nombre debe tener entre 2 y 120 caracteres.'),
  body('nationality').trim().isLength({ min: 2, max: 80 }).withMessage('La nacionalidad debe tener entre 2 y 80 caracteres.'),
  body('birth_year').optional({ nullable: true, checkFalsy: true }).isInt({ min: 500, max: new Date().getFullYear() }).withMessage('El año de nacimiento no es válido.'),
  body('biography').optional().trim().isLength({ max: 2000 }).withMessage('La biografía no puede superar 2000 caracteres.')
];

function createAuthorsRouter({ db, requireAuth }) {
  const router = express.Router();

  router.get('/', (_req, res) => {
    const rows = db.prepare(`
      SELECT a.*, COUNT(b.id) AS book_count
      FROM authors a LEFT JOIN books b ON b.author_id = a.id
      GROUP BY a.id ORDER BY a.name COLLATE NOCASE
    `).all();
    res.json(rows);
  });

  router.get('/:id', [param('id').isInt({ min: 1 }), validateRequest], (req, res) => {
    const author = db.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id);
    if (!author) return res.status(404).json({ error: 'Autor no encontrado.' });
    return res.json(author);
  });

  router.post('/', requireAuth, [...authorRules, validateRequest], (req, res) => {
    const data = {
      name: req.body.name, nationality: req.body.nationality,
      birth_year: req.body.birth_year || null, biography: req.body.biography || ''
    };
    const result = db.prepare(`
      INSERT INTO authors (name, nationality, birth_year, biography)
      VALUES (@name, @nationality, @birth_year, @biography)
    `).run(data);
    res.status(201).json(db.prepare('SELECT * FROM authors WHERE id = ?').get(result.lastInsertRowid));
  });

  router.put('/:id', requireAuth, [param('id').isInt({ min: 1 }), ...authorRules, validateRequest], (req, res) => {
    const result = db.prepare(`
      UPDATE authors SET name = ?, nationality = ?, birth_year = ?, biography = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(req.body.name, req.body.nationality, req.body.birth_year || null, req.body.biography || '', req.params.id);
    if (!result.changes) return res.status(404).json({ error: 'Autor no encontrado.' });
    return res.json(db.prepare('SELECT * FROM authors WHERE id = ?').get(req.params.id));
  });

  router.delete('/:id', requireAuth, [param('id').isInt({ min: 1 }), validateRequest], (req, res) => {
    try {
      const result = db.prepare('DELETE FROM authors WHERE id = ?').run(req.params.id);
      if (!result.changes) return res.status(404).json({ error: 'Autor no encontrado.' });
      return res.status(204).end();
    } catch (error) {
      if (error.code?.startsWith('SQLITE_CONSTRAINT')) {
        return res.status(409).json({ error: 'No se puede eliminar un autor que tiene libros asociados.' });
      }
      throw error;
    }
  });

  return router;
}

module.exports = { createAuthorsRouter };
