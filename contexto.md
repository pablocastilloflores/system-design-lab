# Contexto y Criterios Irreductibles — System Design Lab

Reglas de juicio que no pueden validarse solo con linters o tests (el resto se valida automáticamente con `npm run verify`):

1. **Audiencia y tono:** Español claro y neutro pensado para estudiantes desde 4.º semestre. Todo término técnico introducido en tablas o prosa debe acompañarse de una definición llana o entrada en `src/data/glossary.ts`.
2. **Dos capas separadas y rigor empírico:**
   - **Capa 1 (navegador):** simulación determinista didáctica para enseñar causalidad.
   - **Capa 2 (`lab-local/`):** experimentos reales a costo $0.
   - Nunca inventar benchmarks ni cifras de latencia sin fuente real, año y nivel de confianza.
3. **Estética editorial:** Tema claro cálido (pergamino) por defecto + modo oscuro carbón cálido; evitar colores oscuros duros fijos en SVG sobre fondo claro.
4. **Límite de entorno:** No modificar `D:\Escritorio\cowork-brain`.
5. **Plantilla pedagógica v2 (`template: 'v2'`):** toda lección nueva o reescrita sigue *problema → porqué → mecanismo → límites → error típico → resumen*. Usa `why`, `whenNotToUse` y `commonMistake` en los pasos; declara `prerequisites`, `introducesTerms` (claves del glosario) y `relatedChallengeIds`. Máximo 3 conceptos nuevos por paso: si un paso necesita más, se divide. Los casos HLD/LLD (módulo 09) usan 7 pasos: requisitos, estimación, API, modelo de datos, HLD, LLD a fondo, fallos y trade-offs. `src/engine/curriculumDepth.test.ts` hace cumplir estas reglas.
6. **Idiomas (ES/EN):** el español es el idioma fuente. Todo texto nuevo de interfaz va envuelto en `t('…')` (o `msg('…')` si vive en una constante) con su entrada en `src/i18n/en.ts`; `src/i18n/i18n.test.ts` falla si falta. El contenido de las lecciones se traduce aparte, en `src/i18n/content/en/lessons/<id>.ts` (solo textos, por id de paso y nodo); lo que falte o quede desfasado se muestra en español, así que reescribir una lección en español nunca rompe la versión en inglés.
