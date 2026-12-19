import { Router } from 'express';

export const legalRouter = Router();

function renderLegalHtml(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} — GamingHub</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #060911; color: #f8fafc; max-width: 720px; margin: 0 auto; padding: 32px 20px; line-height: 1.65; }
    h1, h2 { color: #00e5ff; }
    p, li { color: #cbd5e1; }
    .box { background: #0e1422; border: 1px solid #202b43; border-radius: 12px; padding: 16px; margin-top: 20px; }
  </style>
</head>
<body>
  <h1>${title}</h1>
  ${bodyHtml}
  <div class="box">
    <strong>Aviso de Independencia:</strong> GamingHub es una aplicación independiente y no está afiliada, patrocinada ni respaldada por Riot Games, Valve, Ubisoft, Epic Games, Psyonix ni Microsoft / The Coalition. Todas las marcas registradas pertenecen a sus respectivos propietarios.
  </div>
</body>
</html>`;
}

legalRouter.get('/privacy', (_req, res) => {
  res.type('html').send(
    renderLegalHtml(
      'Política de Privacidad',
      `
      <p>Última actualización: 2026.</p>
      <h2>1. Datos que recopilamos</h2>
      <ul>
        <li>Correo electrónico y credenciales de autenticación gestionadas por Supabase Auth.</li>
        <li>Información de perfil opcional: nombre visible, usuario, biografía, avatar y foto de portada.</li>
        <li>Configuraciones competitivas (presets), registros de scrimmages, favoritos y rutinas generadas.</li>
        <li>Token de notificaciones push (solo si autorizas alertas de partidos).</li>
      </ul>
      <h2>2. Uso de datos y terceros</h2>
      <p>No vendemos tus datos personales ni usamos rastreadores publicitarios de terceros (ATT/IDFA). Al solicitar una rutina de IA, se envían únicamente métricas agregadas de juego (rol, tiempo disponible y estadísticas anónimas de scrims) al proveedor de modelo configurado.</p>
      <h2>3. Eliminación de cuenta y datos</h2>
      <p>Puedes eliminar tu cuenta y todos tus datos de forma permanente en cualquier momento desde la pestaña <strong>Perfil &gt; Eliminar mi cuenta</strong> dentro de la aplicación.</p>
      `,
    ),
  );
});

legalRouter.get('/terms', (_req, res) => {
  res.type('html').send(
    renderLegalHtml(
      'Términos de Uso (EULA)',
      `
      <p>Al crear una cuenta o utilizar GamingHub aceptas las siguientes condiciones:</p>
      <h2>1. Contenido generado por usuarios</h2>
      <p>Eres responsable de las imágenes de avatar, portadas y presets públicos que subas. No se permite contenido ofensivo, ilegal o que infrinja derechos de autor. Otros usuarios pueden reportar contenido inapropiado y nos reservamos el derecho de retirarlo.</p>
      <h2>2. Suscripción GamingHub Pro</h2>
      <p>Las funciones digitales premium (como avatares y portadas animadas) se adquieren mediante compras integradas en Apple App Store o Google Play. Las suscripciones se renuevan automáticamente salvo cancelación con al menos 24 horas de anticipación desde la configuración de tu tienda.</p>
      `,
    ),
  );
});

legalRouter.get('/account-deletion', (_req, res) => {
  res.type('html').send(
    renderLegalHtml(
      'Eliminación de Cuenta y Datos',
      `
      <p>En cumplimiento con las políticas de Google Play y Apple App Store, puedes eliminar tu cuenta de GamingHub y todos los datos asociados de manera permanente:</p>
      <ol>
        <li>Abre la app <strong>GamingHub</strong> e inicia sesión.</li>
        <li>Ve a la pestaña <strong>Perfil</strong> y baja hasta la sección <strong>Zona de Cuenta y Privacidad</strong>.</li>
        <li>Pulsa <strong>Eliminar mi cuenta y datos</strong> y confirma la acción.</li>
      </ol>
      <p>Esto elimina inmediatamente tu perfil, avatar, portada en almacenamiento, presets personales, scrimmages, seguimientos y rutinas de entrenamiento.</p>
      `,
    ),
  );
});
