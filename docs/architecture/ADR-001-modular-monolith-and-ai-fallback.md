# ADR-001: Monolito Modular, Supabase + Express y Agente IA con Fallback Determinista

## Estado
Aceptado

## Contexto
GamingHub integra 4 módulos de dominio (Esports Tracker + Widgets, Settings Hub, Scrimmage Analytics y AI Routine Coach) con objetivo de publicación real en Apple App Store y Google Play, además de servir como proyecto insignia de portafolio en GitHub.

## Decisiones
1. **Monorepo pnpm (`apps/mobile`, `apps/api`, `packages/shared`, `packages/database`):**
   Permite compartir esquemas Zod, tipos TypeScript y calculadoras competitivas (`eDPI`, `cm/360`, `KDA`, `Win Rate`) entre cliente móvil y servidor sin duplicación.
2. **Separación Supabase vs. Express:**
   - **Supabase** gestiona PostgreSQL con RLS estricto, Auth (JWT) y Storage (`profile-media`).
   - **Express** centraliza toda la lógica de negocio, agregaciones estadísticas, adaptadores externos (LLM y PandaScore), validación de entitlements Pro y eliminación integral de cuentas.
3. **Agente IA Dual + Fallback Determinista:**
   - Interfaz `LanguageModelProvider` desacoplada con implementaciones para **Google Gemini** y **OpenAI**.
   - Toda respuesta externa se valida con `TrainingRoutinePlanOutputSchema` (Zod).
   - Ante timeout (>8s), error HTTP, clave ausente o JSON malformado, el sistema conmuta de forma transparente a `DeterministicRoutineEngine` (reglas para los 6 juegos + métricas reales del jugador) y registra observabilidad en `agent_execution_logs`.
4. **Esquema PostgreSQL sin abreviaturas en columnas:**
   Todas las columnas de negocio usan nombres completos en inglés (`mouse_dots_per_inch`, `effective_dots_per_inch`, `average_damage_per_round`, `headshot_percentage`, `cover_banner_image_address`) para máxima claridad de mantenimiento.

## Consecuencias
- Alta resiliencia: la app nunca se rompe por fallos o cuotas de APIs externas (IA o datos de esports).
- Cumplimiento listo para tiendas: entitlements Pro validados en servidor + trigger SQL, eliminación de cuenta atómica y moderación UGC desde la v1.
