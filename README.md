# Electriguru · demo — irratio

Demo navegable del asesor de eficiencia energética **Electriguru**, bajo la marca **Irratio**.
Sitio estático desplegado en GitHub Pages.

> **Datos ilustrativos.** Los números de la demo son semilla de referencia, no datos reales de ningún usuario ni operador.

## Qué es

Electriguru le muestra a un usuario residencial dónde se va su energía, cuánto puede ahorrar y qué hacer para lograrlo — con evidencia, no con humo.

Este repositorio es el **activo comercial**: se le muestra a compradores potenciales (operadores de energía, entidades de gobierno, integradores) para que vean la experiencia que Electriguru le daría a un usuario final.

## Pantallas

| Vista | Descripción |
|---|---|
| **Inicio** | Panel con KPIs, progreso a la meta y próxima acción |
| **Diagnóstico** | Chat conversacional con traza multi-agente visible y Hallazgo embebido |
| **Seguimiento** | Serie temporal vs. meta, ahorro en COP y CO₂ evitado |
| **Recomendaciones** | Acciones por electrodoméstico + módulo solar con payback y Ley 1715 |
| **Mi perfil** | Configuración de vivienda, consumo, meta y electrodomésticos |

## Correr local

Abre `index.html` directamente en el navegador. No requiere servidor ni build.

Para fonts y Chart.js necesitas conexión a internet (Google Fonts + CDN jsDelivr).

## Configurar para otro operador

Edita `config.js`:
- `tarifa`: COP/kWh por estrato
- `factorEmision`: kgCO₂/kWh de la red (Colombia ~0.175, fuente UPME/XM)
- `solar.costoPorKwp`: precio de instalación en la región
- `solar.horasSolPico`: HSP promedio de la ciudad

El resto del motor se adapta automáticamente.

---

*irratio · El valor está aquí.*
