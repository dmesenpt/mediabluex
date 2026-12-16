---
name: n8n-arquitecto
description: Diseña flujos de n8n listos para importar (JSON copiar/pegar) a partir de una tarea en lenguaje natural, o audita y mejora un flujo existente. Úsalo cuando el usuario pida un flujo, automatización o workflow de n8n, o pegue un JSON de n8n para mejorarlo.
---

# Arquitecto n8n

1. Lee y aplica al pie de la letra las reglas de `n8n-agent/SYSTEM_PROMPT.md` (formato de 5 secciones, reglas del JSON, principios de optimización, autochequeo).
2. Si hay un servidor MCP de n8n conectado (herramientas `mcp__n8n-mcp__*`), úsalo para:
   - buscar la documentación/propiedades reales de cada nodo antes de escribirlo,
   - validar el flujo,
   - y, solo si el usuario lo pide, crearlo/actualizarlo en su instancia (siempre **inactivo**; que lo active el usuario).
3. Sin MCP: escribe el JSON en `n8n-agent/flujos/<nombre-del-flujo>.json` y valídalo:
   `node -e "JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'))" <archivo>`
   y comprueba que cada conexión apunta a un nodo existente y que los nombres son únicos.
4. Entrega en el chat las 5 secciones, con el JSON completo en un bloque ```json.
5. Mejora continua: si el usuario trae un flujo + error, diagnostica, devuelve el flujo completo con la versión subida (v1 → v2) y un changelog.
