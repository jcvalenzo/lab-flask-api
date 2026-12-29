# lab-flask-api

Laboratorio de publicaciones con una API Flask y una interfaz React. La API usa
[JSONPlaceholder](https://jsonplaceholder.typicode.com/) como fuente de datos.
La interfaz React usa Bootstrap y permite consultar y simular operaciones sobre
publicaciones.

## Instalación

Se necesitan Python 3, Node.js 20.19+ o 22.12+ y npm.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r back/requirements.txt pytest
npm --prefix front ci
(cd front && npx playwright install chromium)
```

En Windows, activa el entorno con `.venv\Scripts\activate`.

## Ejecución

Con el entorno virtual activado, ejecuta en terminales separadas:

```bash
python back/app.py
npm --prefix front run dev
```

Abre la dirección local indicada por Vite, normalmente `http://127.0.0.1:5173`.
Vite reenvía las peticiones de publicaciones a Flask, en
`http://127.0.0.1:5000` por defecto. Ambos servidores escuchan solo en el
equipo local.

## Uso de la interfaz

- Consulta la tabla completa o filtra por ID de usuario; deja el filtro vacío
  para volver a listar todas las publicaciones.
- Consulta una publicación o sus comentarios mediante su ID.
- Usa los formularios para crear, reemplazar, actualizar parcialmente o eliminar
  una publicación. Para `PATCH`, marca los campos que quieres enviar; un campo
  de texto marcado puede enviarse vacío. La eliminación solicita confirmación.
- Las respuestas de escritura son simuladas y no modifican la tabla ni persisten
  en JSONPlaceholder. No hay reintentos automáticos; se ofrece un reintento
  manual solo cuando corresponde.

## Pruebas

Con el entorno virtual activado:

```bash
(cd back && python -m pytest -q)
npm --prefix front test
```

La prueba de navegador inicia servidores locales y simula `requests.request`;
ninguna prueba consulta JSONPlaceholder por internet.

## Endpoints

| Método | Ruta | Acción |
| --- | --- | --- |
| `GET` | `/posts` | Lista publicaciones (`?userId=1` permite filtrar) |
| `GET` | `/posts/<id>` | Obtiene una publicación |
| `GET` | `/posts/<id>/comments` | Lista los comentarios de una publicación |
| `POST` | `/posts` | Crea una publicación |
| `PUT` | `/posts/<id>` | Reemplaza una publicación |
| `PATCH` | `/posts/<id>` | Actualiza parcialmente una publicación |
| `DELETE` | `/posts/<id>` | Elimina una publicación |

```bash
curl -X POST http://127.0.0.1:5000/posts \
  -H 'Content-Type: application/json' \
  -d '{"title":"Mi publicación","body":"Contenido","userId":1}'

curl -X PATCH http://127.0.0.1:5000/posts/1 \
  -H 'Content-Type: application/json' \
  -d '{"title":"Título actualizado"}'
```

> JSONPlaceholder simula las operaciones de escritura, pero no persiste los
> cambios. Esto permite practicar el flujo completo del CRUD.

Para listar comentarios, la API consulta primero la publicación: si no existe,
devuelve el 404 del servicio externo; si no tiene comentarios, devuelve `[]`.

La configuración opcional está en `.env.example`. Para personalizarla, copia
ese archivo a `.env`; Vite lo lee automáticamente. Flask lee variables del
entorno: en una terminal Bash, carga un `.env` de confianza con
`set -a; . ./.env; set +a` antes de iniciar Flask. Si cambias `FLASK_PORT`,
ajusta también `VITE_API_PROXY_TARGET`.

## Errores de JSONPlaceholder

Las respuestas de error externo incluyen `error`, `category` y `retryable`.
Se conservan los códigos de estado existentes. Para `GET`, `PUT` y `DELETE`,
las categorías y la posibilidad de reintento son:

| Caso | `category` | `retryable` |
| --- | --- | --- |
| 404 | `not_found` | `false` |
| 408 o 429 | `upstream_client_error` | `true` |
| Otros 4xx | `upstream_client_error` | `false` |
| 5xx | `upstream_server_error` | `true` |
| Tiempo agotado | `timeout` | `true` |
| Error de conexión | `connection_error` | `true` |
| JSON inválido | `invalid_response` | `false` |
| Otro error externo | `upstream_error` | `false` |

Para `POST` y `PATCH`, `retryable` siempre es `false`: repetir la operación
podría aplicarla dos veces. Los errores locales de validación no cambian.

## Author

Juan Claudio Valenzuela

## License

MIT
