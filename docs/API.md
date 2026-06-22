# Especificación de la API

URL local: `http://localhost:3000/api`

Las respuestas se codifican como JSON. Las operaciones de escritura requieren el encabezado:

```http
Authorization: Bearer <token>
```

## Autenticación

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/auth/login` | Inicia sesión y devuelve un JWT válido durante cuatro horas. |

Ejemplo:

```json
{
  "username": "admin",
  "password": "Admin123!"
}
```

## Autores

| Método | Ruta | Protegida | Descripción |
|---|---|---:|---|
| GET | `/authors` | No | Lista autores e incluye `book_count`. |
| GET | `/authors/:id` | No | Obtiene un autor. |
| POST | `/authors` | Sí | Crea un autor. |
| PUT | `/authors/:id` | Sí | Sustituye los datos de un autor. |
| DELETE | `/authors/:id` | Sí | Elimina un autor sin libros asociados. |

Campos: `name`, `nationality`, `birth_year`, `biography`.

## Categorías

| Método | Ruta | Protegida | Descripción |
|---|---|---:|---|
| GET | `/categories` | No | Lista categorías e incluye `book_count`. |
| GET | `/categories/:id` | No | Obtiene una categoría. |
| POST | `/categories` | Sí | Crea una categoría. |
| PUT | `/categories/:id` | Sí | Actualiza una categoría. |
| DELETE | `/categories/:id` | Sí | Elimina una categoría sin libros asociados. |

Campos: `name`, `description`.

## Libros

| Método | Ruta | Protegida | Descripción |
|---|---|---:|---|
| GET | `/books` | No | Lista libros con autor y categoría. |
| GET | `/books/:id` | No | Obtiene un libro. |
| POST | `/books` | Sí | Crea un libro. |
| PUT | `/books/:id` | Sí | Actualiza un libro. |
| DELETE | `/books/:id` | Sí | Elimina el libro y su portada. |
| POST | `/books/:id/cover` | Sí | Sube una portada JPG, PNG o WEBP de hasta 3 MB. |

Campos JSON: `title`, `isbn`, `publication_year`, `description`, `author_id`, `category_id`.

Filtros de listado: `search`, `author_id`, `category_id`.

La portada se envía como `multipart/form-data` en el campo `cover`.

## Códigos de estado

| Código | Significado |
|---:|---|
| 200 | Consulta o actualización correcta. |
| 201 | Recurso creado. |
| 204 | Eliminación correcta sin cuerpo. |
| 401 | Falta autenticación o el token no es válido. |
| 404 | El recurso no existe. |
| 409 | Conflicto de unicidad o integridad referencial. |
| 422 | Los datos no superan la validación. |
| 500 | Error interno no previsto. |
