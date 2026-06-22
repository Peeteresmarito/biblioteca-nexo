const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const request = require('supertest');
const { createDatabase, seedDatabase } = require('../src/db');
const { createApp } = require('../src/app');

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'biblioteca-test-'));
const db = createDatabase(path.join(tempDir, 'test.db'));
seedDatabase(db, { adminUser: 'admin', adminPassword: 'Admin123!' });
const app = createApp({ db, jwtSecret: 'test-secret', uploadDir: path.join(tempDir, 'uploads') });
let token;

test.after(() => {
  db.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
});

test('GET /api/health informa del estado', async () => {
  const response = await request(app).get('/api/health').expect(200);
  assert.deepEqual(response.body, { status: 'ok', database: 'sqlite' });
});

test('el login rechaza credenciales incorrectas y acepta las válidas', async () => {
  await request(app).post('/api/auth/login').send({ username: 'admin', password: 'incorrecta' }).expect(401);
  const response = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'Admin123!' }).expect(200);
  assert.ok(response.body.token);
  token = response.body.token;
});

test('las rutas de escritura están protegidas', async () => {
  await request(app).post('/api/authors').send({ name: 'Sin acceso', nationality: 'Ninguna' }).expect(401);
});

test('CRUD completo de autores', async () => {
  const created = await request(app).post('/api/authors').set('Authorization', `Bearer ${token}`)
    .send({ name: 'Ursula K. Le Guin', nationality: 'Estadounidense', birth_year: 1929, biography: 'Autora de ciencia ficción.' }).expect(201);
  const id = created.body.id;
  assert.equal(created.body.name, 'Ursula K. Le Guin');
  await request(app).get(`/api/authors/${id}`).expect(200);
  const updated = await request(app).put(`/api/authors/${id}`).set('Authorization', `Bearer ${token}`)
    .send({ name: 'Ursula K. Le Guin', nationality: 'Estadounidense', birth_year: 1929, biography: 'Escritora y ensayista.' }).expect(200);
  assert.equal(updated.body.biography, 'Escritora y ensayista.');
  await request(app).delete(`/api/authors/${id}`).set('Authorization', `Bearer ${token}`).expect(204);
  await request(app).get(`/api/authors/${id}`).expect(404);
});

test('CRUD completo de categorías', async () => {
  const created = await request(app).post('/api/categories').set('Authorization', `Bearer ${token}`)
    .send({ name: 'Ensayo', description: 'Pensamiento y divulgación.' }).expect(201);
  const id = created.body.id;
  await request(app).get(`/api/categories/${id}`).expect(200);
  await request(app).put(`/api/categories/${id}`).set('Authorization', `Bearer ${token}`)
    .send({ name: 'Ensayo', description: 'Pensamiento, crítica y divulgación.' }).expect(200);
  await request(app).delete(`/api/categories/${id}`).set('Authorization', `Bearer ${token}`).expect(204);
});

test('CRUD completo de libros, relaciones y restricción referencial', async () => {
  const author = await request(app).post('/api/authors').set('Authorization', `Bearer ${token}`)
    .send({ name: 'Octavia E. Butler', nationality: 'Estadounidense', birth_year: 1947, biography: '' }).expect(201);
  const category = await request(app).post('/api/categories').set('Authorization', `Bearer ${token}`)
    .send({ name: 'Ciencia ficción', description: 'Narrativa especulativa.' }).expect(201);
  const created = await request(app).post('/api/books').set('Authorization', `Bearer ${token}`)
    .send({ title: 'Parentesco', isbn: '9780000000001', publication_year: 1979, description: 'Novela especulativa.', author_id: author.body.id, category_id: category.body.id }).expect(201);
  assert.equal(created.body.author_name, 'Octavia E. Butler');

  const updated = await request(app).put(`/api/books/${created.body.id}`).set('Authorization', `Bearer ${token}`)
    .send({ title: 'Parentesco', isbn: '9780000000001', publication_year: 1979, description: 'Edición revisada.', author_id: author.body.id, category_id: category.body.id }).expect(200);
  assert.equal(updated.body.description, 'Edición revisada.');
  await request(app).delete(`/api/authors/${author.body.id}`).set('Authorization', `Bearer ${token}`).expect(409);
  await request(app).delete(`/api/books/${created.body.id}`).set('Authorization', `Bearer ${token}`).expect(204);
  await request(app).delete(`/api/authors/${author.body.id}`).set('Authorization', `Bearer ${token}`).expect(204);
  await request(app).delete(`/api/categories/${category.body.id}`).set('Authorization', `Bearer ${token}`).expect(204);
});

test('express-validator devuelve 422 con errores detallados', async () => {
  const response = await request(app).post('/api/books').set('Authorization', `Bearer ${token}`)
    .send({ title: '', isbn: 'abc', publication_year: 99, author_id: 0, category_id: 0 }).expect(422);
  assert.equal(response.body.error, 'Los datos enviados no son válidos.');
  assert.ok(response.body.details.length >= 4);
});

test('permite subir una portada y la elimina junto al libro', async () => {
  const authors = await request(app).get('/api/authors').expect(200);
  const categories = await request(app).get('/api/categories').expect(200);
  const created = await request(app).post('/api/books').set('Authorization', `Bearer ${token}`)
    .send({ title: 'Libro con portada', isbn: '9780000000002', publication_year: 2024, description: '', author_id: authors.body[0].id, category_id: categories.body[0].id }).expect(201);

  const tinyPng = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c6360f8cfc0000004010100f51c0d4a0000000049454e44ae426082','hex');
  const uploaded = await request(app).post(`/api/books/${created.body.id}/cover`).set('Authorization', `Bearer ${token}`)
    .attach('cover', tinyPng, { filename: 'portada.png', contentType: 'image/png' }).expect(200);
  assert.match(uploaded.body.cover_image, /^\/uploads\//);
  await request(app).delete(`/api/books/${created.body.id}`).set('Authorization', `Bearer ${token}`).expect(204);
});
