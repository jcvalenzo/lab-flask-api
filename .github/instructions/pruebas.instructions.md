---
name: Pruebas
description: Reglas para escribir y cambiar pruebas de la API
applyTo: "**/test_*.py"
---

# Pruebas

- Simula `requests.request`; ninguna prueba debe salir a internet.
- Comprueba el código de estado y el cuerpo, no solo que «no falle».
- Cubre también el error: 404, 5xx, tiempo agotado y JSON inválido.
- Una prueba nueva debe fallar sin el cambio que la motiva.
- No borres ni relajes una prueba para que pase. Si está mal, pregunta.
