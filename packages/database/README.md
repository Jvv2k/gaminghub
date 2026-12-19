# GamingHub Database Migrations & Seeds

Las migraciones de este directorio reflejan exactamente el esquema aplicado en el proyecto aislado de Supabase (`GamingHub`):

- `migrations/0001_initial_gaminghub_schema.sql`: Tablas de los 4 módulos con nombres completos sin abreviaturas, triggers `updated_at` e índices de claves foráneas.
- `migrations/0002_row_level_security_policies.sql`: Políticas RLS estrictas en todas las tablas públicas (`TO authenticated` / `(select auth.uid())`).
- `seeds/0001_six_games_and_esports_catalog.sql`: Catálogo inicial de los 6 juegos (**Valorant, Counter-Strike 2, Rainbow Six Siege, Fortnite, Rocket League y Gears of War: E-Day**), organizaciones, rosters, jugadores, partidos y presets pro (teclado/ratón y control).
