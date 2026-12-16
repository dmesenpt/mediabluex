# 🤖 Arquitecto n8n: agente de IA que crea flujos de n8n

Le das una tarea en lenguaje normal (por ejemplo: *"cuando llegue un lead del formulario web, guárdalo en Google Sheets y avísame por Telegram"*) y te devuelve:

1. 🎯 Un resumen
2. 🧭 Un diagrama del recorrido
3. 📦 El **JSON listo para copiar y pegar** en n8n (ya validado automáticamente)
4. ✅ Los pasos para activarlo (credenciales, campos, prueba)
5. 🔁 Mejoras sugeridas para la siguiente versión

## 📁 Archivos

| Archivo | Para qué sirve |
|---|---|
| `SYSTEM_PROMPT.md` | El "cerebro" del agente. Sirve en n8n, Claude, ChatGPT o cualquier LLM. |
| `n8n-arquitecto-agente.workflow.json` | El agente **dentro de tu n8n**: chat → IA → validador → corrector automático. |
| `n8n-auditor-semanal.workflow.json` | **Mejora continua**: cada lunes audita con IA todos tus flujos activos y te manda un informe por email. |
| `../.claude/skills/n8n-arquitecto/SKILL.md` | El mismo agente dentro de Claude Code (comando `/n8n-arquitecto`). |

---

## Opción A: usar el agente dentro de tu n8n (recomendada)

**Paso 1. Importar el flujo**
1. Abre `n8n-arquitecto-agente.workflow.json` y copia todo su contenido.
2. En n8n, crea un flujo nuevo, haz clic en el lienzo y pulsa **Ctrl+V** (o menú `...` → *Import from file*).

**Paso 2. Conectar la IA**
1. Doble clic en **"Claude (arquitecto)"** → *Credential* → *Create new* → pega tu API key de Anthropic (console.anthropic.com → API Keys).
2. Repite en **"Claude (corrector)"** eligiendo la misma credencial.
3. ¿Prefieres OpenAI? Borra esos 2 nodos, añade "OpenAI Chat Model" y conéctalo a los mismos puntos *Chat Model* de los dos agentes.

**Paso 3. Usarlo**
1. Pulsa **Open chat** (abajo en el lienzo).
2. Escribe tu tarea. Cuanto más concreta, mejor: *app de origen → qué pasa → app de destino → condiciones*.
3. Copia el bloque JSON de la respuesta → en un flujo nuevo, **Ctrl+V** → configura las credenciales que te indique → prueba con *Test workflow*.

**Cómo funciona por dentro:**
```
Chat → Arquitecto n8n (Claude + memoria) → Validar JSON → ¿válido?
                                                        ├─ sí → Respuesta final ✅
                                                        └─ no → Corrector n8n → Validar de nuevo → Respuesta final
```
El validador comprueba lo que suele romper una importación: JSON mal formado, nodos sin campos obligatorios, nombres duplicados, conexiones a nodos que no existen, flujo sin trigger y claves API pegadas por error.

## Opción B: el auditor semanal (mejora continua)

1. Importa `n8n-auditor-semanal.workflow.json` igual que arriba.
2. En n8n: **Settings → n8n API → Create an API key**. En el nodo **"Obtener flujos activos"** crea la credencial *n8n API* con esa key y la URL base de tu n8n (`https://tu-n8n.com/api/v1`).
3. Pon la credencial de Anthropic en **"Claude (auditor)"** (usa Haiku, el modelo barato).
4. En **"Enviar informe"** conecta Gmail y cambia `tu-email@ejemplo.com` por tu correo.
5. Actívalo. Cada lunes a las 8:00 recibirás por flujo: nota 1-10, riesgos, optimizaciones y **la mejora nº1 de la semana**.

## Opción C: que Claude trabaje directamente dentro de tu n8n (MCP)

Así Claude no solo te da el JSON: puede leer tus flujos, consultar la documentación real de cada nodo, validar y crear o actualizar flujos en tu instancia.

**Paso 1. Saca la API key de n8n:** *Settings → n8n API → Create an API key*. Guárdala, porque solo se muestra una vez.

**Paso 2. Conecta el servidor MCP `n8n-mcp`** (es open source: github.com/czlonkowski/n8n-mcp):

- **Claude Code en tu ordenador** (terminal):
  ```bash
  claude mcp add n8n-mcp \
    -e MCP_MODE=stdio -e LOG_LEVEL=error -e DISABLE_CONSOLE_OUTPUT=true \
    -e N8N_API_URL=https://TU-N8N.com \
    -e N8N_API_KEY=TU_API_KEY \
    -- npx n8n-mcp
  ```
- **Claude Desktop**: en *Settings → Developer → Edit config*, añade el mismo comando (`npx n8n-mcp` con esas variables) dentro de `mcpServers`.

**Paso 3. Úsalo:** escribe `/n8n-arquitecto` + tu tarea, o simplemente *"créame en mi n8n un flujo que…"*.

> Alternativa nativa: las versiones recientes de n8n incluyen acceso MCP en *Settings → MCP Access*. Te da una URL y un token que puedes añadir como conector personalizado en Claude. Con él Claude puede **buscar y ejecutar** los flujos que marques como disponibles. Para **crearlos y editarlos**, usa `n8n-mcp`.

🔐 **Seguridad:** nunca pegues la API key en un chat. Ponla solo en la configuración del MCP o en las credenciales de n8n. Pide que los flujos se creen **desactivados** y actívalos tú tras probarlos.

---

## 🔁 Ciclo de mejora continua (la regla de oro)

1. **Generar**: el agente crea el flujo v1.
2. **Probar**: con *Test workflow* y datos reales.
3. **Revisar**: el auditor semanal te dice qué falla o qué sobra.
4. **Mejorar**: pega en el chat del agente el JSON + el error o el informe del auditor y escribe *"mejóralo"*. Te devuelve la v2 con changelog.
5. **Mejorar al propio agente**: si repite un error, añade una regla nueva en `SYSTEM_PROMPT.md` (y en el *System Message* del nodo "Arquitecto n8n"). Así cada fallo hace al agente más listo.
