---
name: nueva-funcionalidad
description: Añade una funcionalidad a lab-flask-api, acordando primero el comportamiento
argument-hint: "[qué debe hacer]"
disable-model-invocation: true
---

Añade la funcionalidad descrita junto al comando. Si no hay descripción, pídela.

Primero, sin editar archivos:
1. Lee el código que se verá afectado y cita archivo y línea.
2. Escribe una especificación breve: qué entra, qué queda fuera, respuesta en
   cada caso (normal, vacío, no existe, falla el servicio externo) y qué cambia
   para quien ya usa la API.
3. Lista tus preguntas. Si hay dos opciones razonables, da el coste de cada una.
4. Para y espera mi aprobación.

Después de que apruebe:
5. Escribe una prueba por caso y enseña que fallan.
6. Haz el cambio mínimo, reutilizando lo que ya existe.
7. Ejecuta `python -m pytest -q` y enseña la salida completa.
8. Actualiza el README y di qué no comprobaste.
