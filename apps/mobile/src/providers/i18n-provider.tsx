import * as SecureStore from 'expo-secure-store';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { NativeModules, Platform } from 'react-native';

export type SupportedLocale = 'es' | 'en';
export type LanguagePreference = 'auto' | SupportedLocale;

const STORAGE_KEY = 'gaminghub_language_preference';

function detectDeviceLocale(): SupportedLocale {
  try {
    const intlLocale = Intl.DateTimeFormat().resolvedOptions().locale;
    if (intlLocale) {
      return intlLocale.toLowerCase().startsWith('es') ? 'es' : 'en';
    }
  } catch {
    // Fallback below
  }

  try {
    if (Platform.OS === 'ios') {
      const settings = NativeModules.SettingsManager?.settings;
      const raw = settings?.AppleLocale || settings?.AppleLanguages?.[0] || 'es';
      return String(raw).toLowerCase().startsWith('es') ? 'es' : 'en';
    }
    if (Platform.OS === 'android') {
      const raw = NativeModules.I18nManager?.localeIdentifier || 'es';
      return String(raw).toLowerCase().startsWith('es') ? 'es' : 'en';
    }
  } catch {
    // Fallback to Spanish
  }

  return 'es';
}

const TRANSLATIONS = {
  es: {
    // Tabs
    'tab.matches': 'Partidos',
    'tab.settings': 'Setups',
    'tab.scrims': 'Scrims',
    'tab.coach': 'Coach IA',
    'tab.profile': 'Perfil',

    // Common
    'common.all': 'Todos',
    'common.cancel': 'Cancelar',
    'common.save': 'Guardar',
    'common.saving': 'Guardando...',
    'common.delete': 'Eliminar',
    'common.signIn': 'Iniciar sesión',
    'common.signInPrompt': 'Ir a Perfil',
    'common.new': 'Nuevo',
    'common.register': 'Registrar',
    'common.copy': 'Copiar',
    'common.copied': 'Copiado',
    'common.report': 'Reportar',
    'common.soon': 'Pronto',
    'common.live': 'EN VIVO',
    'common.upcoming': 'PRÓXIMO',
    'common.finished': 'FINAL',

    // Matches
    'matches.title': 'Partidos',
    'matches.subtitle': 'Marcadores, torneos y equipos en tiempo real',
    'matches.tabAll': 'Todos',
    'matches.tabFollowing': 'Siguiendo',
    'matches.tabTeams': 'Equipos',
    'matches.featuredLive': 'Destacado en vivo',
    'matches.featuredNext': 'Próximo partido destacado',
    'matches.upcomingSchedule': 'Calendario',
    'matches.watchStream': 'Ver stream',
    'matches.searchPlaceholder': 'Buscar equipo o tag (T1, KRÜ, SEN...)',
    'matches.missingTeamTitle': '¿No aparece tu equipo?',
    'matches.missingTeamSubtitle': 'Regístralo aquí para agregarlo al catálogo y seguirlo.',
    'matches.organizations': 'Organizaciones',
    'matches.proPlayers': 'Jugadores Pro',
    'matches.follow': 'Seguir',
    'matches.following': 'Siguiendo',
    'matches.alerts': 'Alertas',
    'matches.muted': 'Silenciado',
    'matches.inWidget': 'En widget',
    'matches.noWidget': 'Sin widget',
    'matches.community': 'Comunidad',
    'matches.rosterSingular': 'roster',
    'matches.rosterPlural': 'rosters',
    'matches.signInToFollowTitle': 'Sigue a tus equipos favoritos',
    'matches.signInToFollowBody':
      'Inicia sesión para recibir alertas antes de cada partido y fijar marcadores en tu widget.',
    'matches.noMatchesFilter': 'No hay partidos para este filtro',
    'matches.noMatchesFollowing': 'Sin partidos de tus favoritos',
    'matches.tryOtherGame': 'Prueba seleccionando otro juego o explora equipos.',
    'matches.exploreTeams': 'Explorar equipos',
    'matches.noConnectionTitle': 'Sin conexión al servidor',
    'matches.noConnectionBody': 'Verifica que el backend esté activo para cargar el calendario.',
    'matches.notFoundOrg': 'No encontramos',
    'matches.notFoundOrgBody': 'Puedes registrarlo tú mismo en segundos para que aparezca en el catálogo.',
    'matches.registerNow': 'Registrar equipo ahora',
    'matches.attribution': 'Datos y medios esports vía PandaScore y Liquipedia (CC-BY-SA 3.0)',
    'matches.tabMatches': 'Partidos',
    'matches.dayYesterday': 'Ayer',
    'matches.dayToday': 'Hoy',
    'matches.dayTomorrow': 'Mañana',
    'matches.favoritesSection': 'Tus Favoritos',
    'matches.favoritesEmptyHint': 'Marca partidos con ★ o sigue equipos para verlos aquí arriba.',
    'matches.pickFavoritesCta': 'Elegir equipos',
    'matches.viewLeague': 'Ver torneo',
    'matches.tapForDetails': 'Toca para ver detalle y stats',

    // Match Detail
    'matchDetail.tabLive': 'En vivo',
    'matchDetail.tabFinal': 'Resultado',
    'matchDetail.tabLineups': 'Alineaciones',
    'matchDetail.tabPreview': 'Previa y H2H',
    'matchDetail.startsIn': 'Empieza en',
    'matchDetail.winner': 'GANADOR',
    'matchDetail.mvpTitle': 'MVP del Partido',
    'matchDetail.seriesMaps': 'Mapas de la serie',
    'matchDetail.pickedBy': 'Pick',
    'matchDetail.scoreboard': 'Estadísticas en vivo',
    'matchDetail.scoreboardFinal': 'Estadísticas finales',
    'matchDetail.mains': 'Mains',
    'matchDetail.predictionTitle': '¿Quién gana?',
    'matchDetail.votes': 'votos',
    'matchDetail.whereToWatch': 'Dónde ver',
    'matchDetail.remindMe': 'Activar alerta',
    'matchDetail.reminded': 'Alerta activa',
    'matchDetail.recentForm': 'Últimos partidos',
    'matchDetail.h2hTitle': 'Cara a cara (H2H)',
    'matchDetail.teamStats': 'Comparativa de equipos',
    'matchDetail.winRate': 'Win Rate',
    'matchDetail.bestMap': 'Mejor mapa',
    'matchDetail.worldRank': 'Ranking mundial',
    'matchDetail.avgDiff': 'Dif. promedio',

    // Tournament Detail
    'tournament.standings': 'Posiciones',
    'tournament.topPlayers': 'Top Jugadores',
    'tournament.matches': 'Partidos',
    'tournament.prizePool': 'Premio',
    'tournament.playoffs': 'Playoffs',
    'tournament.playin': 'Play-In',
    'tournament.eliminated': 'Eliminado',
    'tournament.colTeam': 'Equipo',
    'tournament.colPlayed': 'PJ',
    'tournament.colWL': 'G-P',
    'tournament.colDiff': 'Dif',
    'tournament.colPts': 'Pts',
    'tournament.noMatches': 'Sin partidos programados en este torneo.',

    // Setups (ProSettings + Comunidad)
    'settings.title': 'Setups',
    'settings.subtitle': 'Configs de pros, periféricos y setups de la comunidad',
    'settings.tabPro': 'Pro',
    'settings.tabCommunity': 'Comunidad',
    'settings.tabMine': 'Mis Setups',
    'settings.allCommunity': 'Comunidad',
    'settings.mySetups': 'Mis Setups',
    'settings.createSetup': 'Crear',
    'settings.searchPlaceholder': 'Buscar jugador, equipo, mouse o teclado (Wooting, zekken...)',
    'settings.quotaLabel': 'setups gratis usados',
    'settings.quotaUnlimited': 'GamingHub Pro · Setups ilimitados',
    'settings.upgradeCta': 'Hazte Pro ∞',
    'settings.limitTitle': 'Llegaste al límite de 10 setups gratis',
    'settings.limitBody':
      'En el plan gratuito puedes guardar hasta 10 setups personalizados. Desbloquea GamingHub Pro para crear setups ilimitados, perfil animado y badge exclusivo.',
    'settings.limitCta': 'Ver GamingHub Pro',
    'settings.verifiedPro': 'PRO VERIFICADO',
    'settings.communityBadge': 'COMUNIDAD',
    'settings.publishPublic': 'Publicar en Comunidad',
    'settings.keepPrivate': 'Solo para mí (Privado)',
    'settings.visibilityHint': 'Los setups públicos aparecen en Comunidad para que otros los clonen.',
    'settings.sectionMouseSens': 'Mouse y Sensibilidad',
    'settings.sectionVideo': 'Video y Gráficos',
    'settings.sectionPeripherals': 'Periféricos (Mouse y Teclado)',
    'settings.sectionCrosshair': 'Mira (Crosshair)',
    'settings.sectionCamera': 'Cámara y Juego',
    'settings.sectionController': 'Control y Sensibilidad',
    'settings.mouseLabel': 'Mouse',
    'settings.keyboardLabel': 'Teclado',
    'settings.converterTitle': 'Conversor de sensibilidad',
    'settings.converterSubtitle': 'Mismo cm/360° convertido al instante a otro juego:',
    'settings.compareTitle': 'Comparativa vs tu setup',
    'settings.claimBannerTitle': '¿Eres este pro player?',
    'settings.claimBannerSubtitle': 'Reclama tu perfil verificado para subir tu banner oficial y actualizar tu setup.',
    'settings.claimCta': 'Reclamar perfil Pro',
    'settings.claimModalTitle': 'Reclamar perfil Pro',
    'settings.claimContactPlaceholder': 'Red oficial o correo del equipo (ej. @tuhandle en X)',
    'settings.claimSubmit': 'Enviar verificación',
    'settings.claimSuccess': 'Solicitud enviada. Nuestro equipo verificará tu cuenta para activar tu banner Pro.',
    'settings.resolution': 'Resolución',
    'settings.aspectRatio': 'Aspecto',
    'settings.refreshRate': 'Monitor Hz',
    'settings.pollingRate': 'Polling Hz',
    'settings.scopedSens': 'Zoom / ADS',
    'settings.keyboardPlaceholder': 'Teclado (ej. Wooting 60HE+)',
    'settings.mousePlaceholder': 'Mouse (ej. Razer Viper V3 Pro)',
    'settings.resolutionPlaceholder': 'Resolución (ej. 1920x1080)',
    'settings.aspectPlaceholder': 'Aspecto (ej. 16:9 Native o 4:3 Stretched)',
    'settings.clone': 'Clonar a Mis Setups',
    'settings.cloning': 'Clonando...',
    'settings.kbm': 'Teclado y ratón',
    'settings.controller': 'Control',
    'settings.emptyMineTitle': 'Crea tu primer setup competitivo',
    'settings.emptyMineBody':
      'Guarda tu DPI, sensibilidad, resolución, gráficos, mouse y teclado. Tienes hasta 10 gratis.',
    'settings.noPresetsTitle': 'Sin setups para este filtro',
    'settings.noPresetsBody': 'Prueba con otro juego o crea tu propio setup para la comunidad.',
    'settings.newPresetTitle': 'Nuevo setup',
    'settings.presetNamePlaceholder': 'Nombre del setup (ej. Torneo 2026 / Ranked)',
    'settings.sensitivity': 'Sensibilidad',
    'settings.crosshairPlaceholder': 'Código de mira (opcional)',
    'settings.peripheralPlaceholder': 'Periférico principal (ratón o control)',
    'settings.savePreset': 'Guardar setup',
    'settings.cameraFov': 'FOV Cámara',

    // Scrims (Scrim Finder, LFT, Stats & Linked Accounts)
    'scrims.title': 'Scrims',
    'scrims.subtitle': 'Pacta scrims, encuentra equipo y sincroniza tus stats',
    'scrims.tabScrims': 'Scrims',
    'scrims.tabLft': 'Busco Equipo',
    'scrims.tabStats': 'Mis Stats',
    'scrims.scheduledTitle': 'Scrims Programadas',
    'scrims.openFinderTitle': 'Tablón de Scrims Abiertas',
    'scrims.postScrim': 'Publicar Scrim',
    'scrims.acceptScrim': 'Aceptar Scrim',
    'scrims.openRoom': 'Sala · Veto · Resultado',
    'scrims.reliable': 'Confiable',
    'scrims.discordChannelTitle': 'Canal automático de Discord',
    'scrims.openDiscord': 'Abrir canal en Discord',
    'scrims.lobbyCode': 'Código de sala',
    'scrims.mapVetoTitle': 'Pick & Ban de Mapas',
    'scrims.vetoTurn': 'Turno de',
    'scrims.vetoBan': 'Banear',
    'scrims.vetoPick': 'Elegir',
    'scrims.vetoComplete': 'Mapas confirmados',
    'scrims.vetoOfficial': 'Oficial del juego',
    'scrims.vetoQuick': 'Rápido (2B · 1P)',
    'scrims.vetoStep': 'Paso',
    'scrims.rosterCheckInTitle': 'Check-in del Roster',
    'scrims.rosterVerified': 'Roster Verificado',
    'scrims.rosterReady': 'listos',
    'scrims.inviteLinkCta': 'Invitar (Link)',
    'scrims.confirmSlot': 'Voy',
    'scrims.declineSlot': 'No puedo',
    'scrims.requestFill': 'Pedir Suplente',
    'scrims.markExternal': 'Invitado',
    'scrims.myTeamTitle': 'Mi Equipo (Roster)',
    'scrims.editTeam': 'Gestionar roster',
    'scrims.fillPostedMsg': 'Alerta de suplente publicada en Busco Equipo (LFP).',
    'scrims.resultTitle': 'Resultado de la Scrim',
    'scrims.scanAiCta': 'Escanear captura con IA',
    'scrims.scanningAi': 'Analizando scoreboard...',
    'scrims.autoDetectCta': 'Auto-detectar por cuenta',
    'scrims.saveResult': 'Guardar y confirmar',
    'scrims.verifiedBadge': 'Resultado Verificado',
    'scrims.pendingConfirm': 'Pendiente de confirmación rival',
    'scrims.lftPlayers': 'Busco Equipo (LFT)',
    'scrims.lfpTeams': 'Busco Jugador (LFP)',
    'scrims.postLft': 'Publicar anuncio',
    'scrims.contactDiscord': 'Copiar Discord',
    'scrims.linkedAccountsTitle': 'Cuentas conectadas y stats in-game',
    'scrims.linkedAccountsSubtitle':
      'Vincula Steam, Riot, Epic/Fortnite, Battle.net, Xbox o PlayStation para jalar tus stats y activar el bot de Discord.',
    'scrims.connectAccount': 'Conectar',
    'scrims.connected': 'Conectada',
    'scrims.syncing': 'Sincronizando...',
    'scrims.disconnect': 'Desvincular',
    'scrims.previewBadge': 'Vista previa de telemetría',
    'scrims.guestTitle': 'Mide tu rendimiento real',
    'scrims.guestBody':
      'Inicia sesión para registrar tus scrims, ver tu Win Rate por mapa y alimentar al Coach IA.',
    'scrims.recentForm': 'Racha reciente',
    'scrims.byMap': 'Win Rate por mapa',
    'scrims.byRole': 'Rendimiento por rol',
    'scrims.history': 'Historial de scrims',
    'scrims.emptyTitle': 'Aún no hay partidas registradas',
    'scrims.emptyBody': 'Pulsa + Registrar para guardar tu primer scrimmage.',
    'scrims.matchesCount': 'partidas',

    // Coach IA (Rutina, Chat Coach, Progreso)
    'coach.title': 'Coach IA',
    'coach.subtitle': 'Entrenamiento diario, análisis de capturas y táctica con IA',
    'coach.tabRoutine': 'Rutina',
    'coach.tabChat': 'Chat Coach',
    'coach.tabProgress': 'Progreso',
    'coach.diagnosisTitle': 'Diagnóstico del Coach',
    'coach.rankGoalLabel': 'Meta de rango',
    'coach.modeWarmup': 'Warmup Express',
    'coach.modeWarmupSub': '15 min · Pre-scrim',
    'coach.modeFull': 'Sesión Pro',
    'coach.modeFullSub': '45 min · Completa',
    'coach.modeAntiTilt': 'Reset Anti-Tilt',
    'coach.modeAntiTiltSub': '10 min · Mental',
    'coach.practiceCode': 'Código de práctica',
    'coach.completeRoutine': 'Completar rutina (+min)',
    'coach.chatQuotaLabel': 'consultas gratis hoy',
    'coach.chatLimitTitle': 'Llegaste a tus 5 consultas gratis de hoy',
    'coach.chatLimitBody':
      'En el plan gratuito tienes 5 preguntas o análisis de capturas diarios. Con GamingHub Pro desbloqueas Chat Coach y escaneo táctico ilimitados.',
    'coach.chatPlaceholder': 'Pregúntale al Coach o sube captura de tu partida...',
    'coach.attachScreenshot': 'Analizar captura',
    'coach.screenshotAttached': 'Captura lista para análisis',
    'coach.send': 'Enviar',
    'coach.thinking': 'Analizando táctica...',
    'coach.streakLabel': 'días de racha activa',
    'coach.weeklyGoalTitle': 'Meta semanal de entrenamiento',
    'coach.practiceCodesTitle': 'Códigos de entrenamiento recomendados',
    'coach.tabSession': 'Sesión',
    'coach.tabHistory': 'Historial',
    'coach.game': 'Juego',
    'coach.role': 'Rol',
    'coach.duration': 'Duración',
    'coach.focus': 'Enfoque',
    'coach.generate': 'Generar rutina',
    'coach.preview': 'Previsualizar rutina',
    'coach.generating': 'Generando bloque...',
    'coach.sampleTitle': 'Ejemplo de bloque estructurado',
    'coach.sampleSubtitle': 'Pulsa el botón superior para generar una rutina personalizada al instante.',
    'coach.progress': 'Progreso',
    'coach.nextChallenge': 'Siguiente reto',
    'coach.start': 'Iniciar',
    'coach.pause': 'Pausar',
    'coach.reset': 'Reiniciar',
    'coach.completed': 'Completada',
    'coach.active': 'En curso',
    'coach.archived': 'Archivada',
    'coach.exercises': 'ejercicios',
    'coach.noHistoryTitle': 'Sin rutinas guardadas',
    'coach.noHistoryBody': 'Genera tu primera rutina en Rutina para llevar registro.',
    'coach.focus.aim_mechanics': 'Mecánicas',
    'coach.focus.positioning': 'Posicionamiento',
    'coach.focus.utility': 'Utilidad',
    'coach.focus.clutch': 'Clutch',
    'coach.focus.rotations': 'Rotaciones',

    // Profile & App Settings
    'profile.title': 'Perfil',
    'profile.guestSubtitle': 'Crea tu tarjeta competitiva y sincroniza tus datos',
    'profile.loginTab': 'Iniciar sesión',
    'profile.signupTab': 'Crear cuenta',
    'profile.emailPlaceholder': 'Correo electrónico',
    'profile.passwordPlaceholder': 'Contraseña',
    'profile.continue': 'Continuar',
    'profile.connecting': 'Conectando...',
    'profile.appSettings': 'Configuración de la app',
    'profile.languageTitle': 'Idioma',
    'profile.languageSubtitle': 'Detecta tu región automáticamente o elige el idioma manualmente.',
    'profile.langAuto': 'Automático',
    'profile.langEs': 'Español',
    'profile.langEn': 'English',
    'profile.detected': 'Región detectada',
    'profile.proBannerTitle': 'GamingHub Pro',
    'profile.proBannerSubtitle': 'Desbloquea avatares y portadas animadas (GIF) para tu tarjeta competitiva.',
    'profile.managePro': 'Gestionar GamingHub Pro',
    'profile.identity': 'Identidad competitiva',
    'profile.displayName': 'Nombre visible',
    'profile.username': 'Usuario',
    'profile.preferredRole': 'Rol principal (Duelist, IGL, Striker...)',
    'profile.bio': 'Biografía breve',
    'profile.saveChanges': 'Guardar cambios',
    'profile.privacy': 'Política de Privacidad',
    'profile.terms': 'Términos de Uso',
    'profile.signOut': 'Cerrar sesión',
    'profile.deleteAccount': 'Eliminar cuenta y datos',
    'profile.deletingAccount': 'Eliminando cuenta...',
    'profile.cover': 'Portada',
    'profile.uploading': 'Subiendo...',
    'profile.plan': 'Plan',
    'profile.avatar': 'Avatar',
    'profile.animated': 'Animado',
    'profile.static': 'Estático',
    'profile.legalFooter':
      'GamingHub es una app independiente sin afiliación oficial con Riot Games, Valve, Ubisoft, Epic Games, Psyonix ni Microsoft / The Coalition.',
  },
  en: {
    // Tabs
    'tab.matches': 'Matches',
    'tab.settings': 'Setups',
    'tab.scrims': 'Scrims',
    'tab.coach': 'AI Coach',
    'tab.profile': 'Profile',

    // Common
    'common.all': 'All',
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.saving': 'Saving...',
    'common.delete': 'Delete',
    'common.signIn': 'Sign in',
    'common.signInPrompt': 'Go to Profile',
    'common.new': 'New',
    'common.register': 'Log match',
    'common.copy': 'Copy',
    'common.copied': 'Copied',
    'common.report': 'Report',
    'common.soon': 'Soon',
    'common.live': 'LIVE',
    'common.upcoming': 'UPCOMING',
    'common.finished': 'FINAL',

    // Matches
    'matches.title': 'Matches',
    'matches.subtitle': 'Live scores, tournaments, and pro rosters',
    'matches.tabAll': 'All',
    'matches.tabFollowing': 'Following',
    'matches.tabTeams': 'Teams',
    'matches.featuredLive': 'Featured Live',
    'matches.featuredNext': 'Next Featured Match',
    'matches.upcomingSchedule': 'Schedule',
    'matches.watchStream': 'Watch stream',
    'matches.searchPlaceholder': 'Search team or tag (T1, KRÜ, SEN...)',
    'matches.missingTeamTitle': 'Missing your team?',
    'matches.missingTeamSubtitle': 'Register it here to add it to the catalog and follow it.',
    'matches.organizations': 'Organizations',
    'matches.proPlayers': 'Pro Players',
    'matches.follow': 'Follow',
    'matches.following': 'Following',
    'matches.alerts': 'Alerts',
    'matches.muted': 'Muted',
    'matches.inWidget': 'In widget',
    'matches.noWidget': 'No widget',
    'matches.community': 'Community',
    'matches.rosterSingular': 'roster',
    'matches.rosterPlural': 'rosters',
    'matches.signInToFollowTitle': 'Follow your favorite teams',
    'matches.signInToFollowBody':
      'Sign in to get match-start alerts and pin live scores to your home widget.',
    'matches.noMatchesFilter': 'No matches for this filter',
    'matches.noMatchesFollowing': 'No matches from your favorites',
    'matches.tryOtherGame': 'Try selecting another title or explore teams.',
    'matches.exploreTeams': 'Explore teams',
    'matches.noConnectionTitle': 'Server unreachable',
    'matches.noConnectionBody': 'Make sure the API server is running to load schedules.',
    'matches.notFoundOrg': 'No results for',
    'matches.notFoundOrgBody': 'You can register this team yourself in seconds.',
    'matches.registerNow': 'Register team now',
    'matches.attribution': 'Esports schedules & media powered by PandaScore & Liquipedia (CC-BY-SA 3.0)',
    'matches.tabMatches': 'Matches',
    'matches.dayYesterday': 'Yesterday',
    'matches.dayToday': 'Today',
    'matches.dayTomorrow': 'Tomorrow',
    'matches.favoritesSection': 'Your Favorites',
    'matches.favoritesEmptyHint': 'Star matches with ★ or follow teams to pin them here.',
    'matches.pickFavoritesCta': 'Pick teams',
    'matches.viewLeague': 'View league',
    'matches.tapForDetails': 'Tap for details & stats',

    // Match Detail
    'matchDetail.tabLive': 'Live Stats',
    'matchDetail.tabFinal': 'Summary',
    'matchDetail.tabLineups': 'Lineups',
    'matchDetail.tabPreview': 'Preview & H2H',
    'matchDetail.startsIn': 'Starts in',
    'matchDetail.winner': 'WINNER',
    'matchDetail.mvpTitle': 'Match MVP',
    'matchDetail.seriesMaps': 'Series Maps',
    'matchDetail.pickedBy': 'Pick',
    'matchDetail.scoreboard': 'Live Scoreboard',
    'matchDetail.scoreboardFinal': 'Final Scoreboard',
    'matchDetail.mains': 'Mains',
    'matchDetail.predictionTitle': 'Who wins?',
    'matchDetail.votes': 'votes',
    'matchDetail.whereToWatch': 'Where to watch',
    'matchDetail.remindMe': 'Set reminder',
    'matchDetail.reminded': 'Alert active',
    'matchDetail.recentForm': 'Recent matches',
    'matchDetail.h2hTitle': 'Head-to-Head (H2H)',
    'matchDetail.teamStats': 'Team comparison',
    'matchDetail.winRate': 'Win Rate',
    'matchDetail.bestMap': 'Best map',
    'matchDetail.worldRank': 'World rank',
    'matchDetail.avgDiff': 'Avg diff',

    // Tournament Detail
    'tournament.standings': 'Standings',
    'tournament.topPlayers': 'Top Players',
    'tournament.matches': 'Matches',
    'tournament.prizePool': 'Prize Pool',
    'tournament.playoffs': 'Playoffs',
    'tournament.playin': 'Play-In',
    'tournament.eliminated': 'Eliminated',
    'tournament.colTeam': 'Team',
    'tournament.colPlayed': 'GP',
    'tournament.colWL': 'W-L',
    'tournament.colDiff': 'Diff',
    'tournament.colPts': 'Pts',
    'tournament.noMatches': 'No scheduled matches in this tournament.',

    // Setups (ProSettings + Community)
    'settings.title': 'Setups',
    'settings.subtitle': 'Pro configs, peripherals, and community setups',
    'settings.tabPro': 'Pro',
    'settings.tabCommunity': 'Community',
    'settings.tabMine': 'My Setups',
    'settings.allCommunity': 'Community',
    'settings.mySetups': 'My Setups',
    'settings.createSetup': 'Create',
    'settings.searchPlaceholder': 'Search player, team, mouse or keyboard (Wooting, zekken...)',
    'settings.quotaLabel': 'free setups used',
    'settings.quotaUnlimited': 'GamingHub Pro · Unlimited setups',
    'settings.upgradeCta': 'Go Pro ∞',
    'settings.limitTitle': 'You reached the 10 free setups limit',
    'settings.limitBody':
      'The free plan includes up to 10 custom setups. Upgrade to GamingHub Pro for unlimited setups, animated profile media, and an exclusive badge.',
    'settings.limitCta': 'View GamingHub Pro',
    'settings.verifiedPro': 'VERIFIED PRO',
    'settings.communityBadge': 'COMMUNITY',
    'settings.publishPublic': 'Publish to Community',
    'settings.keepPrivate': 'Only me (Private)',
    'settings.visibilityHint': 'Public setups appear in Community so others can explore and clone them.',
    'settings.sectionMouseSens': 'Mouse & Sensitivity',
    'settings.sectionVideo': 'Video & Graphics',
    'settings.sectionPeripherals': 'Peripherals (Mouse & Keyboard)',
    'settings.sectionCrosshair': 'Crosshair',
    'settings.sectionCamera': 'Camera & Game',
    'settings.sectionController': 'Controller & Sensitivity',
    'settings.mouseLabel': 'Mouse',
    'settings.keyboardLabel': 'Keyboard',
    'settings.converterTitle': 'Sensitivity Converter',
    'settings.converterSubtitle': 'Same cm/360° converted instantly to another title:',
    'settings.compareTitle': 'Compare vs your setup',
    'settings.claimBannerTitle': 'Are you this pro player?',
    'settings.claimBannerSubtitle': 'Claim your verified profile to upload your official banner and keep your setup updated.',
    'settings.claimCta': 'Claim Pro Profile',
    'settings.claimModalTitle': 'Claim Pro Profile',
    'settings.claimContactPlaceholder': 'Official social or team contact (e.g. @handle on X)',
    'settings.claimSubmit': 'Submit verification',
    'settings.claimSuccess': 'Request received. Our team will verify your identity to unlock your Pro banner.',
    'settings.resolution': 'Resolution',
    'settings.aspectRatio': 'Aspect',
    'settings.refreshRate': 'Monitor Hz',
    'settings.pollingRate': 'Polling Hz',
    'settings.scopedSens': 'Zoom / ADS',
    'settings.keyboardPlaceholder': 'Keyboard (e.g. Wooting 60HE+)',
    'settings.mousePlaceholder': 'Mouse (e.g. Razer Viper V3 Pro)',
    'settings.resolutionPlaceholder': 'Resolution (e.g. 1920x1080)',
    'settings.aspectPlaceholder': 'Aspect Ratio (e.g. 16:9 Native or 4:3 Stretched)',
    'settings.clone': 'Clone to My Setups',
    'settings.cloning': 'Cloning...',
    'settings.kbm': 'Keyboard & Mouse',
    'settings.controller': 'Controller',
    'settings.emptyMineTitle': 'Create your first competitive setup',
    'settings.emptyMineBody':
      'Store your DPI, sensitivity, resolution, graphics, mouse, and keyboard. Up to 10 free.',
    'settings.noPresetsTitle': 'No setups for this filter',
    'settings.noPresetsBody': 'Try another title or publish your own setup to Community.',
    'settings.newPresetTitle': 'New setup',
    'settings.presetNamePlaceholder': 'Setup title (e.g. Tournament 2026 / Ranked)',
    'settings.sensitivity': 'Sensitivity',
    'settings.crosshairPlaceholder': 'Crosshair code (optional)',
    'settings.peripheralPlaceholder': 'Main peripheral (mouse or controller)',
    'settings.savePreset': 'Save setup',
    'settings.cameraFov': 'Camera FOV',

    // Scrims (Scrim Finder, LFT, Stats & Linked Accounts)
    'scrims.title': 'Scrims',
    'scrims.subtitle': 'Book scrims, find a team, and sync live stats',
    'scrims.tabScrims': 'Scrims',
    'scrims.tabLft': 'Find Team',
    'scrims.tabStats': 'My Stats',
    'scrims.scheduledTitle': 'Scheduled Scrims',
    'scrims.openFinderTitle': 'Open Scrim Finder',
    'scrims.postScrim': 'Post Scrim',
    'scrims.acceptScrim': 'Accept Scrim',
    'scrims.openRoom': 'Room · Veto · Result',
    'scrims.reliable': 'Reliable',
    'scrims.discordChannelTitle': 'Automatic Discord Channel',
    'scrims.openDiscord': 'Open Discord Channel',
    'scrims.lobbyCode': 'Lobby Code',
    'scrims.mapVetoTitle': 'Map Pick & Ban',
    'scrims.vetoTurn': 'Turn:',
    'scrims.vetoBan': 'Ban',
    'scrims.vetoPick': 'Pick',
    'scrims.vetoComplete': 'Maps locked',
    'scrims.vetoOfficial': 'Official rules',
    'scrims.vetoQuick': 'Quick (2B · 1P)',
    'scrims.vetoStep': 'Step',
    'scrims.rosterCheckInTitle': 'Roster Check-in',
    'scrims.rosterVerified': 'Verified Roster',
    'scrims.rosterReady': 'ready',
    'scrims.inviteLinkCta': 'Invite (Link)',
    'scrims.confirmSlot': 'In',
    'scrims.declineSlot': 'Out',
    'scrims.requestFill': 'Find Fill (LFP)',
    'scrims.markExternal': 'Guest',
    'scrims.myTeamTitle': 'My Team (Roster)',
    'scrims.editTeam': 'Manage roster',
    'scrims.fillPostedMsg': 'Urgent fill request posted to Find Team (LFP).',
    'scrims.resultTitle': 'Scrim Result',
    'scrims.scanAiCta': 'Scan Scoreboard with AI',
    'scrims.scanningAi': 'Scanning scoreboard...',
    'scrims.autoDetectCta': 'Auto-detect from account',
    'scrims.saveResult': 'Save & confirm',
    'scrims.verifiedBadge': 'Verified Result',
    'scrims.pendingConfirm': 'Waiting for opponent confirmation',
    'scrims.lftPlayers': 'Looking for Team (LFT)',
    'scrims.lfpTeams': 'Looking for Player (LFP)',
    'scrims.postLft': 'Post Listing',
    'scrims.contactDiscord': 'Copy Discord',
    'scrims.linkedAccountsTitle': 'Linked Accounts & In-Game Stats',
    'scrims.linkedAccountsSubtitle':
      'Connect Steam, Riot, Epic/Fortnite, Battle.net, Xbox, or PlayStation to pull in-game stats and enable Discord scrim channels.',
    'scrims.connectAccount': 'Connect',
    'scrims.connected': 'Connected',
    'scrims.syncing': 'Syncing...',
    'scrims.disconnect': 'Unlink',
    'scrims.previewBadge': 'Telemetry preview',
    'scrims.guestTitle': 'Track your real match performance',
    'scrims.guestBody':
      'Sign in to log scrims, track Win Rate per map, and feed real stats to AI Coach.',
    'scrims.recentForm': 'Recent form',
    'scrims.byMap': 'Win Rate by map',
    'scrims.byRole': 'Performance by role',
    'scrims.history': 'Scrimmage history',
    'scrims.emptyTitle': 'No scrims logged yet',
    'scrims.emptyBody': 'Tap + Log match to record your first scrimmage.',
    'scrims.matchesCount': 'matches',

    // Coach IA (Routine, Coach Chat, Progress)
    'coach.title': 'AI Coach',
    'coach.subtitle': 'Daily drills, screenshot reviews, and tactical coaching',
    'coach.tabRoutine': 'Routine',
    'coach.tabChat': 'Coach Chat',
    'coach.tabProgress': 'Progress',
    'coach.diagnosisTitle': 'Coach Diagnosis',
    'coach.rankGoalLabel': 'Rank Goal',
    'coach.modeWarmup': 'Express Warmup',
    'coach.modeWarmupSub': '15 min · Pre-scrim',
    'coach.modeFull': 'Pro Session',
    'coach.modeFullSub': '45 min · Full block',
    'coach.modeAntiTilt': 'Anti-Tilt Reset',
    'coach.modeAntiTiltSub': '10 min · Mental',
    'coach.practiceCode': 'Practice code',
    'coach.completeRoutine': 'Complete routine (+min)',
    'coach.chatQuotaLabel': 'free questions today',
    'coach.chatLimitTitle': 'You used your 5 free coach chats today',
    'coach.chatLimitBody':
      'Free tier includes 5 daily tactical questions or screenshot analyses. Upgrade to GamingHub Pro for unlimited AI Coach & vision reviews.',
    'coach.chatPlaceholder': 'Ask your Coach or attach a match screenshot...',
    'coach.attachScreenshot': 'Analyze screenshot',
    'coach.screenshotAttached': 'Screenshot attached for review',
    'coach.send': 'Send',
    'coach.thinking': 'Analyzing tactics...',
    'coach.streakLabel': 'day training streak',
    'coach.weeklyGoalTitle': 'Weekly training goal',
    'coach.practiceCodesTitle': 'Recommended practice codes',
    'coach.tabSession': 'Session',
    'coach.tabHistory': 'History',
    'coach.game': 'Game',
    'coach.role': 'Role',
    'coach.duration': 'Duration',
    'coach.focus': 'Focus',
    'coach.generate': 'Generate routine',
    'coach.preview': 'Preview routine',
    'coach.generating': 'Generating block...',
    'coach.sampleTitle': 'Sample structured training block',
    'coach.sampleSubtitle': 'Tap the button above to build a tailored drill sequence right away.',
    'coach.progress': 'Progress',
    'coach.nextChallenge': 'Next challenge',
    'coach.start': 'Start',
    'coach.pause': 'Pause',
    'coach.reset': 'Reset',
    'coach.completed': 'Completed',
    'coach.active': 'Active',
    'coach.archived': 'Archived',
    'coach.exercises': 'drills',
    'coach.noHistoryTitle': 'No saved routines',
    'coach.noHistoryBody': 'Generate your first routine in Routine to track your drills.',
    'coach.focus.aim_mechanics': 'Mechanics',
    'coach.focus.positioning': 'Positioning',
    'coach.focus.utility': 'Utility',
    'coach.focus.clutch': 'Clutch',
    'coach.focus.rotations': 'Rotations',

    // Profile & App Settings
    'profile.title': 'Profile',
    'profile.guestSubtitle': 'Build your competitive player card and sync across devices',
    'profile.loginTab': 'Sign in',
    'profile.signupTab': 'Create account',
    'profile.emailPlaceholder': 'Email address',
    'profile.passwordPlaceholder': 'Password',
    'profile.continue': 'Continue',
    'profile.connecting': 'Connecting...',
    'profile.appSettings': 'App settings',
    'profile.languageTitle': 'Language',
    'profile.languageSubtitle': 'Automatically matches your device region or pick manually.',
    'profile.langAuto': 'Auto',
    'profile.langEs': 'Español',
    'profile.langEn': 'English',
    'profile.detected': 'Detected region',
    'profile.proBannerTitle': 'GamingHub Pro',
    'profile.proBannerSubtitle': 'Unlock animated GIF avatars and cover banners for your player card.',
    'profile.managePro': 'Manage GamingHub Pro',
    'profile.identity': 'Competitive identity',
    'profile.displayName': 'Display name',
    'profile.username': 'Username',
    'profile.preferredRole': 'Main role (Duelist, IGL, Striker...)',
    'profile.bio': 'Short bio',
    'profile.saveChanges': 'Save changes',
    'profile.privacy': 'Privacy Policy',
    'profile.terms': 'Terms of Use',
    'profile.signOut': 'Sign out',
    'profile.deleteAccount': 'Delete account & data',
    'profile.deletingAccount': 'Deleting account...',
    'profile.cover': 'Cover',
    'profile.uploading': 'Uploading...',
    'profile.plan': 'Plan',
    'profile.avatar': 'Avatar',
    'profile.animated': 'Animated',
    'profile.static': 'Static',
    'profile.legalFooter':
      'GamingHub is an independent app not affiliated with Riot Games, Valve, Ubisoft, Epic Games, Psyonix, or Microsoft / The Coalition.',
  },
} as const;

export type TranslationKey = keyof typeof TRANSLATIONS.es;

interface I18nContextValue {
  preference: LanguagePreference;
  locale: SupportedLocale;
  detectedLocale: SupportedLocale;
  setPreference: (next: LanguagePreference) => Promise<void>;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const detectedLocale = useMemo(() => detectDeviceLocale(), []);
  const [preference, setPreferenceState] = useState<LanguagePreference>('auto');

  useEffect(() => {
    let active = true;
    async function loadPreference() {
      try {
        if (Platform.OS === 'web') {
          const saved = globalThis.localStorage?.getItem(STORAGE_KEY);
          if (active && (saved === 'auto' || saved === 'es' || saved === 'en')) {
            setPreferenceState(saved);
          }
          return;
        }
        const saved = await SecureStore.getItemAsync(STORAGE_KEY);
        if (active && (saved === 'auto' || saved === 'es' || saved === 'en')) {
          setPreferenceState(saved);
        }
      } catch {
        // Keep default 'auto'
      }
    }
    loadPreference();
    return () => {
      active = false;
    };
  }, []);

  const locale: SupportedLocale = preference === 'auto' ? detectedLocale : preference;

  async function setPreference(next: LanguagePreference) {
    setPreferenceState(next);
    try {
      if (Platform.OS === 'web') {
        globalThis.localStorage?.setItem(STORAGE_KEY, next);
      } else {
        await SecureStore.setItemAsync(STORAGE_KEY, next);
      }
    } catch {
      // Ignore storage persistence errors
    }
  }

  const value = useMemo<I18nContextValue>(
    () => ({
      preference,
      locale,
      detectedLocale,
      setPreference,
      t: (key) => TRANSLATIONS[locale][key] ?? TRANSLATIONS.es[key] ?? key,
    }),
    [preference, locale, detectedLocale],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return ctx;
}
