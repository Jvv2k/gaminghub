# GamingHub — Guía de Cumplimiento para Apple App Store y Google Play

Checklist técnico y legal diseñado específicamente para publicar **GamingHub** sin rechazos comunes en revisión.

---

## 1. Reglas Críticas Ya Cubiertas en Código

| Requisito de Tienda | Norma | Implementación en GamingHub |
| :--- | :--- | :--- |
| **Eliminación de cuenta in-app** | Apple 5.1.1(v) / Google Play Data Deletion | `DELETE /api/v1/profile/me` (limpia Storage `profile-media`, cascada en BD y usuario Auth si `SUPABASE_SERVICE_ROLE_KEY` está configurado) + botón con confirmación doble en **Perfil**. |
| **URL pública de eliminación y privacidad** | Google Play / App Store Connect | Páginas HTML listas en `/legal/privacy`, `/legal/terms` y `/legal/account-deletion`. |
| **Restaurar compras y aviso de renovación** | Apple 3.1.1 y 3.1.2 / Google Play Subscriptions | `ProPaywallModal` incluye botón **Restaurar compras**, texto de renovación automática y enlaces a Privacidad y EULA. |
| **Sin botones de prueba/sandbox en producción** | Apple 2.1 / 3.1.1 | El toggle Sandbox de GamingHub Pro está oculto con `__DEV__` en móvil y bloqueado con `403` si `NODE_ENV=production` en la API. |
| **Moderación de contenido generado por usuarios (UGC)** | Apple 1.2 / Google Play UGC | Tabla `content_reports` con RLS + endpoint `POST /api/v1/moderation/reports` + acción **Reportar** en presets públicos. |
| **Cifrado de exportación iOS y permisos** | Apple Export Compliance / Privacy | `ITSAppUsesNonExemptEncryption: false`, `supportsTablet: false` (evita rechazos de diseño iPad en v1), texto claro en `expo-image-picker` y `.easignore` para excluir secretos. |
| **Propiedad Intelectual (6 juegos de terceros)** | Apple 4.1 / 5.2.1 / Play Impersonation | Aviso explícito de aplicación independiente no afiliada a Riot, Valve, Ubisoft, Epic, Psyonix ni Microsoft/The Coalition. |

---

## 2. Reglas Obligatorias Antes de Subir el Binario de Producción

### A. Compras Integradas Reales (GamingHub Pro)
- **NO uses Stripe ni enlaces web de pago dentro de iOS/Android** para desbloquear avatares o portadas animadas (son bienes digitales consumidos dentro de la app).
- Integra **RevenueCat (`react-native-purchases`)** conectado a **StoreKit 2** (App Store Connect) y **Google Play Billing** (Play Console).
- Crea el producto de suscripción en ambas consolas (p. ej. `gaminghub_pro_monthly`) y conecta el webhook de RevenueCat para escribir en `membership_entitlement_events` y actualizar `user_profiles.membership_tier`.

### B. Sign in with Apple (Trampa Clásica — Guideline 4.8)
- Con **Email + Contraseña** únicamente, **NO** necesitas Sign in with Apple.
- **Regla estricta:** Si en el futuro agregas inicio de sesión con **Google** o **Discord**, **DEBERÁS agregar Sign in with Apple** obligatoriamente o Apple rechazará la actualización.

### C. Imágenes, Íconos y Capturas de Pantalla (Trampa de Marcas Registradas)
- **Ícono de la app:** Usa únicamente el logotipo original de **GamingHub** (sin logos de Valorant, CS2, Fortnite, Rocket League, R6 ni Gears).
- **Capturas de tienda:** Muestra tu propia interfaz, datos genéricos/estadísticas propias y arte original; evita usar capturas oficiales con copyright de los videojuegos en las imágenes promocionales.

### D. Privacidad y Seguridad en Producción
- **Supabase:** Activa **Leaked Password Protection** en *Supabase Dashboard → Authentication → Settings → Password Security* (recomendación del Security Advisor).
- **Backend en Producción:** Despliega `apps/api` sobre HTTPS (Render / Railway / Fly.io) y configura `SUPABASE_SERVICE_ROLE_KEY` en variables de entorno seguras del servidor para que `DELETE /api/v1/profile/me` elimine también el registro en `auth.users`.
- **Declaración de Privacidad (Apple App Privacy & Google Play Data Safety):**
  - **Recolecta:** Correo electrónico (Autenticación), Contenido de usuario (Avatar/Portada/Presets/Scrims), ID de usuario interno.
  - **NO recolecta:** Ubicación, Contactos, Datos financieros directos (los maneja Apple/Google), ni rastreo publicitario entre apps (**No requiere prompt ATT / IDFA**).

### E. Proceso de Revisión en Cada Tienda
- **Apple App Store:**
  - Crea una **cuenta demo activa** (correo y contraseña) y pégala en *App Store Connect → App Review Information* para que el revisor pueda probar Perfil, Presets, Scrims y Coach IA sin fricción.
  - Sube primero a **TestFlight** (`npx --yes eas-cli@latest build -p ios --profile production`) y verifica en un iPhone real.
- **Google Play Console:**
  - Si tu cuenta de desarrollador es **personal nueva**, Google Play exige completar una **prueba cerrada con mínimo 12 testers activos durante 14 días continuos** antes de habilitar el botón de lanzamiento a Producción.
  - Sube inicialmente al track `internal` (ya configurado en `apps/mobile/eas.json`), luego promueve a `closed` y finalmente `production`.
