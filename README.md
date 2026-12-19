# GamingHub — Competitive Esports Companion

Aplicación móvil multiplataforma enfocada en el ámbito competitivo de esports, estructurada como monorepo profesional para portafolio en GitHub.

## Módulos Principales
1. **Esports Tracker & Widgets (estilo FotMob):** Seguimiento de organizaciones, rosters y jugadores favoritos con alertas de partidos y soporte planificado para widgets de pantalla de inicio.
2. **Hub de Configuraciones Competitivas:** CRUD completo de presets personales y profesionales de sensibilidad, cálculo en vivo de `eDPI` y `cm/360`, copiado rápido de códigos de mira, periféricos, ajustes de control (*deadzones*) y cámara (Rocket League).
3. **Gestor de Scrimmages y Estadísticas:** Registro de partidas individuales y por equipo con métricas agregadas por mapa y rol (Win Rate, KDA, ADR, HS%).
4. **Agente IA "Rutinas y Siguiente Reto":** Generador modular compatible con **Google Gemini** y **OpenAI** con salida JSON validada por Zod y motor de **fallback determinista** automático ante fallos externos.
5. **Perfil Competitivo Athetiks + Membresía GamingHub Pro:** Foto de perfil y portada almacenadas en Supabase Storage (`profile-media`), con soporte de **avatares y portadas animadas (GIF)** gated por suscripción **GamingHub Pro** (arquitectura lista para StoreKit 2 / Google Play Billing / RevenueCat).

## Juegos Iniciales Soportados
- **Valorant**
- **Counter-Strike 2**
- **Rainbow Six Siege**
- **Fortnite**
- **Rocket League**
- **Gears of War: E-Day**

## Estructura del Monorepo
```text
gaming-hub/
├── apps/
│   ├── api/            # Node.js + Express + TypeScript (Monolito Modular)
│   └── mobile/         # React Native + Expo Router (SDK 58)
├── packages/
│   ├── shared/         # Esquemas Zod, constantes y calculadoras competitivas
│   └── database/       # Migraciones SQL PostgreSQL + políticas RLS + seeds
└── .github/workflows/  # CI (typecheck, build y tests)
```

## Inicio Rápido
```bash
pnpm install
pnpm dev:api
pnpm dev:mobile
```

## Documentación Técnica y Publicación en Tiendas
- **Especificación OpenAPI 3.1:** disponible en `GET /api/docs/openapi.json`
- **Páginas Legales (App Store & Google Play):** `/legal/privacy`, `/legal/terms`, `/legal/account-deletion`
- **Checklist de Publicación en Stores:** [docs/store-compliance-checklist.md](./docs/store-compliance-checklist.md)
- **Architecture Decision Record:** [docs/architecture/ADR-001-modular-monolith-and-ai-fallback.md](./docs/architecture/ADR-001-modular-monolith-and-ai-fallback.md)

## Verificación y Pruebas
```bash
pnpm typecheck
pnpm build
pnpm test
```
