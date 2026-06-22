const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

function createDatabase(filename) {
  const absolutePath = path.resolve(filename);
  fs.mkdirSync(path.dirname(absolutePath), { recursive: true });

  const db = new Database(absolutePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS authors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      nationality TEXT NOT NULL,
      birth_year INTEGER,
      biography TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      isbn TEXT NOT NULL UNIQUE,
      publication_year INTEGER NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      cover_image TEXT,
      author_id INTEGER NOT NULL,
      category_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (author_id) REFERENCES authors(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      FOREIGN KEY (category_id) REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT
    );

    CREATE INDEX IF NOT EXISTS idx_books_author ON books(author_id);
    CREATE INDEX IF NOT EXISTS idx_books_category ON books(category_id);
    CREATE INDEX IF NOT EXISTS idx_books_title ON books(title);
  `);

  return db;
}

function seedDatabase(db, { adminUser, adminPassword }) {
  const existingAdmin = db.prepare('SELECT id FROM users WHERE username = ?').get(adminUser);
  if (!existingAdmin) {
    const passwordHash = bcrypt.hashSync(adminPassword, 12);
    db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(adminUser, passwordHash);
  }

  const existingContent = db.prepare('SELECT COUNT(*) AS total FROM authors').get().total;
  if (existingContent > 0) return;

  const insertAuthor = db.prepare(`
    INSERT INTO authors (name, nationality, birth_year, biography)
    VALUES (@name, @nationality, @birth_year, @biography)
  `);
  const insertCategory = db.prepare(`
    INSERT INTO categories (name, description) VALUES (@name, @description)
  `);
  const insertBook = db.prepare(`
    INSERT INTO books (title, isbn, publication_year, description, author_id, category_id)
    VALUES (@title, @isbn, @publication_year, @description, @author_id, @category_id)
  `);

  const seed = db.transaction(() => {
    const cervantes = Number(insertAuthor.run({
      name: 'Miguel de Cervantes', nationality: 'Española', birth_year: 1547,
      biography: 'Novelista, poeta y dramaturgo del Siglo de Oro.'
    }).lastInsertRowid);
    const allende = Number(insertAuthor.run({
      name: 'Isabel Allende', nationality: 'Chilena', birth_year: 1942,
      biography: 'Escritora reconocida por sus novelas de realismo y memoria histórica.'
    }).lastInsertRowid);
    const orwell = Number(insertAuthor.run({
      name: 'George Orwell', nationality: 'Británica', birth_year: 1903,
      biography: 'Novelista y ensayista conocido por su crítica política y social.'
    }).lastInsertRowid);

    const classic = Number(insertCategory.run({
      name: 'Clásicos', description: 'Obras fundamentales de la literatura universal.'
    }).lastInsertRowid);
    const novel = Number(insertCategory.run({
      name: 'Novela', description: 'Narrativa extensa de ficción.'
    }).lastInsertRowid);
    const dystopia = Number(insertCategory.run({
      name: 'Distopía', description: 'Ficción sobre sociedades futuras o alternativas.'
    }).lastInsertRowid);

    insertBook.run({
      title: 'Don Quijote de la Mancha', isbn: '9788420412146', publication_year: 1605,
      description: 'Las aventuras de don Quijote y Sancho Panza.', author_id: cervantes, category_id: classic
    });
    insertBook.run({
      title: 'La casa de los espíritus', isbn: '9788401352898', publication_year: 1982,
      description: 'Saga familiar que recorre varias generaciones.', author_id: allende, category_id: novel
    });
    insertBook.run({
      title: '1984', isbn: '9788499890944', publication_year: 1949,
      description: 'Una sociedad vigilada por un poder totalitario.', author_id: orwell, category_id: dystopia
    });
  });

  seed();
}

module.exports = { createDatabase, seedDatabase };
