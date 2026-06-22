require('dotenv').config();
const path = require('path');
const { createDatabase, seedDatabase } = require('./src/db');
const { createApp } = require('./src/app');

const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET || 'desarrollo-local-cambiar-en-produccion';
const adminUser = process.env.ADMIN_USER || 'admin';
const adminPassword = process.env.ADMIN_PASSWORD || 'Admin123!';
const dbFile = process.env.DB_FILE || './data/biblioteca.db';
const uploadDir = path.resolve('./uploads');

const db = createDatabase(dbFile);
seedDatabase(db, { adminUser, adminPassword });

const app = createApp({ db, jwtSecret, uploadDir });
const server = app.listen(port, () => {
  console.log(`Biblioteca abierta en http://localhost:${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = { app, db, server };
