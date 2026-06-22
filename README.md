# Biblioteca Nexo

Aplicación web full stack para gestionar el catálogo de una biblioteca. Incluye una API REST con Express, persistencia SQLite, frontend en HTML/CSS/JavaScript, autenticación JWT, validación y carga de portadas.

## Funcionalidades

- CRUD completo de **libros**, **autores** y **categorías**.
- Relación de cada libro con un autor y una categoría.
- Zona de administración protegida mediante usuario, contraseña y JWT.
- Validación del backend con `express-validator` y validación HTML/JavaScript en el frontend.
- Búsqueda de libros y filtros por autor y categoría.
- Subida de portadas JPG, PNG o WEBP con un máximo de 3 MB.
- Errores REST coherentes (`401`, `404`, `409`, `422`, `500`).
- Datos iniciales para poder probar la aplicación inmediatamente.
- Colección Postman y especificación detallada de la API.
- Pruebas automáticas de autenticación, CRUD, relaciones, validación e imágenes.

## Modelo de datos

```text
authors 1 ─────── N books N ─────── 1 categories
```

Un autor y una categoría pueden tener muchos libros. No pueden eliminarse mientras tengan libros relacionados.

## Requisitos

- Node.js 22 o posterior.
- npm.

## Instalación

```bash
git clone https://github.com/Peeteresmarito/biblioteca-nexo.git
cd biblioteca-fullstack
npm install
copy .env.example .env
npm start
```

En Linux/macOS se utiliza `cp .env.example .env`.

Abrir `http://localhost:3000`.

Credenciales iniciales:

```text
Usuario: admin
Contraseña: Admin123!
```

Es recomendable cambiar `ADMIN_PASSWORD` y `JWT_SECRET` en `.env` antes del primer arranque en un entorno real. Las credenciales se utilizan únicamente para crear el administrador inicial.

## Scripts

| Comando | Descripción |
|---|---|
| `npm start` | Inicia la aplicación. |
| `npm run dev` | Inicia con reinicio automático de Node. |
| `npm test` | Ejecuta las pruebas automáticas. |

## Estructura

```text
public/                 Frontend HTML, CSS y JavaScript
src/app.js              Configuración de Express
src/db.js               Esquema y datos iniciales SQLite
src/routes/             Endpoints REST
src/middleware/         Autenticación y validación
test/                   Pruebas automáticas
docs/API.md             Especificación de la API
postman/                 Colección de peticiones
data/                    Base de datos generada localmente
uploads/                 Portadas subidas
```

## Endpoints principales

- `POST /api/auth/login`
- `GET|POST /api/authors`
- `GET|PUT|DELETE /api/authors/:id`
- `GET|POST /api/categories`
- `GET|PUT|DELETE /api/categories/:id`
- `GET|POST /api/books`
- `GET|PUT|DELETE /api/books/:id`
- `POST /api/books/:id/cover`

La documentación completa se encuentra en [docs/API.md](docs/API.md).

## Postman

Importar `postman/Biblioteca-Nexo.postman_collection.json`. La petición de login guarda automáticamente el token en la variable de colección `token`.

## Estrategia Git y Pull Requests

Cada funcionalidad se desarrolla en una rama independiente y se integra mediante Pull Request:

1. `feature/backend-rest`
2. `feature/frontend-crud`
3. `feature/documentacion-calidad`

Los mensajes de commit describen una sola unidad de trabajo. La rama `main` conserva únicamente funcionalidades revisadas e integradas.

## Autor

Peter Esmarito — Actividad de Aprendizaje de Entornos de Desarrollo, curso 2025-2026.
