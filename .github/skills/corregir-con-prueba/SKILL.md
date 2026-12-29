---
name: corregir-con-prueba
description: Corrige un fallo de lab-flask-api escribiendo primero una prueba que lo reproduzca
argument-hint: "[descripción del fallo]"
disable-model-invocation: true
---

Corrige el fallo descrito junto al comando. Si no hay descripción, pídela.

1. Localiza la causa y cita archivo y línea. Mira si otras rutas la comparten.
2. Escribe una prueba que reproduzca el fallo y enseña que falla.
3. Haz el cambio mínimo en el punto común, no en cada ruta.
4. Ejecuta `python -m pytest -q` y enseña la salida completa.
5. Di qué no comprobaste.

Si corregirlo cambia una ruta, un código de estado o un campo, pregunta antes.
