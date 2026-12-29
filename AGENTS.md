# lab-flask-api

## Comandos
- Instalar backend: `pip install -r back/requirements.txt pytest`.
- Instalar frontend: `npm --prefix front ci` y `(cd front && npx playwright install chromium)`.
- Ejecutar: `python back/app.py` y `npm --prefix front run dev`.
- Probar backend: `(cd back && python -m pytest -q)`.
- Probar frontend: `npm --prefix front test`.

## Reglas
- JSONPlaceholder simula escrituras y no las guarda.
- Las pruebas no salen a internet: simulan `requests.request`.
- Traduce los errores externos en `jsonplaceholder()`, no en cada ruta.
- Distingue «no existe» de «no pude consultarlo».
- Una prueba nueva debe fallar antes del cambio; no borres ni relajes pruebas.
- No añadas dependencias sin preguntar.
- Si añades o cambias una ruta, actualiza la tabla del README.
- Al terminar, muestra el comando y su salida; cita archivo y línea e indica lo no comprobado.

## Para y pregunta si
- Cambia una ruta, un código de estado o un campo ya documentado.
- Los requisitos se contradicen o falta una regla.
- La misma prueba falla tres veces seguidas por el mismo motivo.
