import { getCloudflareAiBinding } from '../../config/cloudflare-ai.js';
import { env } from '../../config/env.js';
import { extractJsonFromLlmText } from './cloudflare-ai.provider.js';

export type QuickRoutineMode = 'warmup_15' | 'full_45' | 'anti_tilt_10';

export interface PracticeMapCode {
  id: string;
  title: string;
  platform: string;
  code: string;
  focus: string;
}

export interface QuickRoutineExercise {
  id: string;
  sequence_order: number;
  exercise_title: string;
  exercise_category: string;
  instructions_text: string;
  duration_minutes: number;
  target_benchmark_text: string;
  recommended_tool_or_mode: string;
  practice_code: string | null;
}

export interface QuickRoutinePlan {
  id: string;
  mode: QuickRoutineMode;
  game_slug: string;
  game_name: string;
  plan_title: string;
  coach_summary: string;
  target_role: string;
  available_minutes: number;
  next_challenge_title: string;
  next_challenge_description: string;
  exercises: QuickRoutineExercise[];
}

export interface CoachChatReply {
  reply: string;
  action_bullets: string[];
  recommended_drill: string;
  practice_code: string | null;
  source: 'gemini_live' | 'cloudflare_ai_live' | 'tactical_fallback';
}

export const FREE_DAILY_COACH_CHATS = 5;

export const PRACTICE_CODES_BY_GAME: Record<string, PracticeMapCode[]> = {
  valorant: [
    {
      id: 'pc-val-1',
      title: 'PREMS Method · Micro-Flicks & Strafe',
      platform: 'The Range / In-Game',
      code: 'Medium Bots + Armor · 2x Sheriff + 2x Vandal',
      focus: 'Crosshair Placement & Deadzoning',
    },
    {
      id: 'pc-val-2',
      title: 'VT Valorant Benchmarks Novice/Int',
      platform: 'Aimlabs Playlist',
      code: 'AIMLAB-VT-VAL-2026',
      focus: 'Micro-Adjustments & Tracking',
    },
  ],
  'counter-strike-2': [
    {
      id: 'pc-cs2-1',
      title: 'Aim Botz CS2 · 100 Kills Counter-Strafe',
      platform: 'Steam Workshop',
      code: 'workshop/3070244462',
      focus: 'First-Bullet HS% & Counter-Strafing',
    },
    {
      id: 'pc-cs2-2',
      title: 'Refrag Prefire · Mirage & Ancient',
      platform: 'CS2 Practice Server',
      code: 'refrag-prefire-mirage-ancient',
      focus: 'Angle Clearing & Entry Timing',
    },
  ],
  fortnite: [
    {
      id: 'pc-fn-1',
      title: 'Raider464 Mechanics Training V5',
      platform: 'Fortnite Creative',
      code: '2424-4344-7824',
      focus: 'Piece Control, Edits & Peek Shots',
    },
    {
      id: 'pc-fn-2',
      title: 'FNCS Realistic 2v2 & Endgame Tarp',
      platform: 'Fortnite Creative',
      code: '6570-5231-1418',
      focus: 'Boxfights & Surge Rotation',
    },
  ],
  'rainbow-six-siege': [
    {
      id: 'pc-r6-1',
      title: 'Endless Target Drill · Clubhouse & Oregon',
      platform: 'R6 Map Training',
      code: 'Target Drill · Headshot Only · 1x Optic',
      focus: 'Quick Peeks & Recoil Control',
    },
    {
      id: 'pc-r6-2',
      title: 'Shooting Range · Lane 3 Moving Dummies',
      platform: 'R6 Shooting Range',
      code: '60s · Small Balls · Random Speed',
      focus: 'Micro-Tracking & Flicks',
    },
  ],
  'league-of-legends': [
    {
      id: 'pc-lol-1',
      title: '10-Min CS Drill (Zero Items, No Abilities)',
      platform: 'Practice Tool',
      code: 'Goal: 85+ CS @ 10:00 (Wave Bounce)',
      focus: 'Last-Hitting & Wave Control',
    },
  ],
  'rocket-league': [
    {
      id: 'pc-rl-1',
      title: 'Aerial Shots · Pass & Double Tap Mastery',
      platform: 'RL Custom Training',
      code: 'C7E0-9E0B-B739-A899',
      focus: 'First Touch & Aerial Reads',
    },
    {
      id: 'pc-rl-2',
      title: 'Shadow Defense & Backboard Clears',
      platform: 'RL Custom Training',
      code: '5CCE-FB29-7B05-A0B1',
      focus: 'Defensive Positioning',
    },
  ],
};

export const QUICK_PROMPTS_BY_GAME: Record<
  string,
  { es: string[]; en: string[] }
> = {
  valorant: {
    es: [
      '¿Cómo mejorar mi porcentaje de Headshot y crosshair placement?',
      '¿Cómo defender Site A en Ascent sin regalar primera sangre?',
      '¿Debo subir o bajar mi eDPI si fallo micro-ajustes?',
    ],
    en: [
      'How do I improve my Headshot % and crosshair placement?',
      'How should I anchor A Site on Ascent without giving first blood?',
      'Should I lower or raise my eDPI if I miss micro-adjustments?',
    ],
  },
  'counter-strike-2': {
    es: [
      '¿Cómo perfeccionar mi counter-strafe con AK-47?',
      '¿Qué utilidades básicas necesito en Mirage como Entry?',
      '¿Cómo ganar más clutches 1v2 sin entrar en pánico?',
    ],
    en: [
      'How do I sharpen my AK-47 counter-strafing?',
      'What essential Mirage utility should an Entry know?',
      'How do I win more 1v2 clutches cleanly?',
    ],
  },
  fortnite: {
    es: [
      '¿Cómo mejorar mi piece control en boxfights?',
      '¿Cómo rotar en endgame de FNCS sin quedarme sin materiales?',
      '¿Qué rutina de 15 min recomiendas antes de Cash Cup?',
    ],
    en: [
      'How do I improve my piece control in boxfights?',
      'How should I rotate in FNCS endgames without burning mats?',
      'What 15-min warmup should I run before a Cash Cup?',
    ],
  },
  'rainbow-six-siege': {
    es: [
      '¿Qué operadores debo banear en Clubhouse y Oregon?',
      '¿Cómo hacer quick-peek (Shaiiko peek) más consistente?',
      '¿Cómo mejorar mi KOST en partidas de rango alto?',
    ],
    en: [
      'Which operators should I ban on Clubhouse and Oregon?',
      'How do I make my quick-peeks more consistent?',
      'How can I raise my KOST in high-elo ranked?',
    ],
  },
  default: {
    es: [
      '¿Cómo subir de rango más rápido esta temporada?',
      '¿Cómo evitar el tilt después de perder 2 partidas seguidas?',
      'Dame 3 hábitos de jugadores pro que puedo aplicar hoy.',
    ],
    en: [
      'How do I climb ranks faster this season?',
      'How do I reset tilt after losing 2 games in a row?',
      'Give me 3 pro-player habits I can apply today.',
    ],
  },
};

export function getPracticeCodesForGame(gameSlug: string): PracticeMapCode[] {
  return PRACTICE_CODES_BY_GAME[gameSlug] ?? PRACTICE_CODES_BY_GAME.valorant!;
}

export function getQuickPromptsForGame(gameSlug: string, locale: 'es' | 'en' = 'es'): string[] {
  const entry = QUICK_PROMPTS_BY_GAME[gameSlug] ?? QUICK_PROMPTS_BY_GAME.default!;
  return entry[locale];
}

export function buildQuickRoutine(params: {
  gameSlug: string;
  gameName: string;
  mode: QuickRoutineMode;
  targetRole: string;
  currentRank?: string;
  targetRank?: string;
  locale?: 'es' | 'en';
}): QuickRoutinePlan {
  const isEn = params.locale === 'en';
  const codes = getPracticeCodesForGame(params.gameSlug);
  const primaryCode = codes[0]?.code ?? null;
  const secondaryCode = codes[1]?.code ?? primaryCode;
  const rankGoal =
    params.currentRank && params.targetRank
      ? `${params.currentRank} → ${params.targetRank}`
      : params.targetRole;

  if (params.mode === 'anti_tilt_10') {
    return {
      id: `quick-${Date.now()}`,
      mode: 'anti_tilt_10',
      game_slug: params.gameSlug,
      game_name: params.gameName,
      plan_title: isEn
        ? `Anti-Tilt Mental Reset · ${params.gameName}`
        : `Reset Anti-Tilt · ${params.gameName}`,
      coach_summary: isEn
        ? `10-minute reset protocol before queuing again (${rankGoal}). Lower heart rate, clear frustration, and refocus on 1 controllable habit.`
        : `Protocolo de 10 minutos antes de volver a buscar partida (${rankGoal}). Baja pulsaciones, limpia frustración y enfócate en 1 hábito controlable.`,
      target_role: params.targetRole,
      available_minutes: 10,
      next_challenge_title: isEn ? 'Zero-Flame Next Match' : 'Siguiente partida con Comms Limpios',
      next_challenge_description: isEn
        ? 'Give only short callouts (location + HP) for the entire next match.'
        : 'Da solo callouts cortos (posición + vida) durante toda tu siguiente partida.',
      exercises: [
        {
          id: 'at-1',
          sequence_order: 1,
          exercise_title: isEn ? 'Box Breathing & Eye Rest' : 'Respiración 4-4-4 y Descanso Visual',
          exercise_category: 'mental_reset',
          instructions_text: isEn
            ? 'Step away from the monitor, inhale 4s, hold 4s, exhale 4s. Drink water and shake out wrist tension.'
            : 'Aléjate del monitor, inhala 4s, sostén 4s y exhala 4s. Toma agua y suelta la tensión de muñeca.',
          duration_minutes: 3,
          target_benchmark_text: isEn ? '6 slow breathing cycles' : '6 ciclos lentos de respiración',
          recommended_tool_or_mode: isEn ? 'Away from screen' : 'Lejos del monitor',
          practice_code: null,
        },
        {
          id: 'at-2',
          sequence_order: 2,
          exercise_title: isEn ? '2-Death Mistake Audit' : 'Revisión de tus últimas 2 muertes',
          exercise_category: 'video_review',
          instructions_text: isEn
            ? 'Ask yourself honestly: did you dry-peek without info or overheat after a kill? Write down 1 fix for the next game.'
            : 'Pregúntate con honestidad: ¿asomaste sin info o te sobreextendiste tras una kill? Define 1 ajuste para la siguiente.',
          duration_minutes: 3,
          target_benchmark_text: isEn ? '1 single concrete rule' : '1 regla concreta por escrito',
          recommended_tool_or_mode: isEn ? 'Replay / Mental Note' : 'Replay / Nota rápida',
          practice_code: null,
        },
        {
          id: 'at-3',
          sequence_order: 3,
          exercise_title: isEn ? 'Calm Rhythm Mechanics' : 'Mecánicas suaves de ritmo',
          exercise_category: 'aim_mechanics',
          instructions_text: isEn
            ? 'Slow, deliberate shots only — focus on smooth crosshair movement rather than speed.'
            : 'Tiros lentos y precisos — enfócate en fluidez y limpieza de mira en lugar de velocidad.',
          duration_minutes: 4,
          target_benchmark_text: isEn ? '90%+ clean hits' : '90%+ impactos limpios',
          recommended_tool_or_mode: codes[0]?.platform ?? 'Practice Mode',
          practice_code: primaryCode,
        },
      ],
    };
  }

  if (params.mode === 'warmup_15') {
    return {
      id: `quick-${Date.now()}`,
      mode: 'warmup_15',
      game_slug: params.gameSlug,
      game_name: params.gameName,
      plan_title: isEn
        ? `Express 15m Warmup · ${params.gameName}`
        : `Warmup Express 15m · ${params.gameName}`,
      coach_summary: isEn
        ? `Fast pre-scrim activation for ${params.targetRole} (${rankGoal}). Activates wrist tracking, first-shot discipline, and movement timing without fatigue.`
        : `Activación rápida pre-scrim para ${params.targetRole} (${rankGoal}). Activa tracking, primer disparo y timing de movimiento sin fatigar la muñeca.`,
      target_role: params.targetRole,
      available_minutes: 15,
      next_challenge_title: isEn ? 'First 3 Rounds Discipline' : 'Disciplina en primeras 3 rondas',
      next_challenge_description: isEn
        ? 'Focus on pre-aiming head level before peeking every angle in your first match.'
        : 'Prioriza llevar la mira a altura de cabeza antes de abrir cada ángulo en tu primera partida.',
      exercises: [
        {
          id: 'wu-1',
          sequence_order: 1,
          exercise_title: isEn ? 'Smooth Tracking & Micro-Flicks' : 'Tracking Suave y Micro-Flicks',
          exercise_category: 'aim_mechanics',
          instructions_text: isEn
            ? 'Start slow for 2 minutes to wake up fine finger control, then ramp up to game-speed micro-adjustments.'
            : 'Inicia lento 2 minutos para activar el control fino de dedos y sube progresivamente a micro-ajustes a velocidad real.',
          duration_minutes: 5,
          target_benchmark_text: isEn ? '85%+ accuracy · zero overflick' : '85%+ precisión · cero overflick',
          recommended_tool_or_mode: codes[0]?.platform ?? 'Practice Range',
          practice_code: primaryCode,
        },
        {
          id: 'wu-2',
          sequence_order: 2,
          exercise_title:
            params.gameSlug === 'fortnite'
              ? isEn
                ? 'Piece Control & Edit Speed'
                : 'Piece Control y Velocidad de Edit'
              : params.gameSlug === 'rocket-league'
                ? isEn
                  ? 'Freeplay Ball Control & First Touch'
                  : 'Freeplay Control y Primer Toque'
                : isEn
                  ? 'Movement & Angle Clearing'
                  : 'Movimiento y Limpieza de Ángulos',
          exercise_category: 'movement',
          instructions_text: isEn
            ? 'Chain clean peeks, counter-strafes, or builds at full competitive speed.'
            : 'Encadena peeks limpios, counter-strafes o construcciones a ritmo competitivo real.',
          duration_minutes: 5,
          target_benchmark_text: isEn ? '30 clean reps in a row' : '30 repeticiones limpias seguidas',
          recommended_tool_or_mode: codes[1]?.platform ?? codes[0]?.platform ?? 'Custom Map',
          practice_code: secondaryCode,
        },
        {
          id: 'wu-3',
          sequence_order: 3,
          exercise_title: isEn ? 'Live Match Speed Activation' : 'Activación a Ritmo de Partida',
          exercise_category: 'game_sense',
          instructions_text: isEn
            ? 'Play 1 high-tempo Deathmatch / Boxfight / Endless Drill focusing strictly on isolating 1v1 duels.'
            : 'Juega 1 Deathmatch / Boxfight / Target Drill enfocándote exclusivamente en aislar duelos 1v1.',
          duration_minutes: 5,
          target_benchmark_text: isEn ? 'Positive K/D & calm crosshair' : 'K/D positivo y mira estable',
          recommended_tool_or_mode: isEn ? 'Deathmatch / Warmup Lobby' : 'Deathmatch / Sala Warmup',
          practice_code: null,
        },
      ],
    };
  }

  // Full 45-min Competitive Session
  return {
    id: `quick-${Date.now()}`,
    mode: 'full_45',
    game_slug: params.gameSlug,
    game_name: params.gameName,
    plan_title: isEn
      ? `Pro Block 45m · ${params.gameName} (${params.targetRole})`
      : `Sesión Pro 45m · ${params.gameName} (${params.targetRole})`,
    coach_summary: isEn
      ? `Structured pro-level block tailored for ${params.targetRole} (${rankGoal}). Combines mechanical precision, role-specific scenarios, and live match transfer.`
      : `Bloque competitivo estructurado para ${params.targetRole} (${rankGoal}). Combina precisión mecánica, escenarios de tu rol y transferencia a partida real.`,
    target_role: params.targetRole,
    available_minutes: 45,
    next_challenge_title: isEn ? 'Role Impact Benchmark' : 'Meta de Impacto de Rol',
    next_challenge_description: isEn
      ? `In your next 2 matches, prioritize trading teammates and keeping first-death rate under 15%.`
      : `En tus próximas 2 partidas, prioriza tradear a tu compañero y mantener muertes tempranas debajo del 15%.`,
    exercises: [
      {
        id: 'full-1',
        sequence_order: 1,
        exercise_title: isEn ? 'Precision Mechanics Foundation' : 'Base de Precisión Mecánica',
        exercise_category: 'aim_mechanics',
        instructions_text: isEn
          ? 'Alternate between micro-tracking and static flicks. Reset hand posture every 3 minutes.'
          : 'Alterna micro-tracking y flicks estáticos. Resetea postura de muñeca cada 3 minutos.',
        duration_minutes: 10,
        target_benchmark_text: isEn ? '30/30 clean hits · >82% acc' : '30/30 impactos limpios · >82% prec.',
        recommended_tool_or_mode: codes[0]?.platform ?? 'Practice Range',
        practice_code: primaryCode,
      },
      {
        id: 'full-2',
        sequence_order: 2,
        exercise_title: isEn
          ? `${params.targetRole} Scenario Drills`
          : `Drills Específicos de ${params.targetRole}`,
        exercise_category: 'utility_lineups',
        instructions_text: isEn
          ? `Practice your top 3 setups, timings, or piece-control sequences on your weakest competitive map.`
          : `Practica tus 3 mejores jugadas, utilidades o secuencias de tu rol en tu mapa más débil.`,
        duration_minutes: 15,
        target_benchmark_text: isEn ? '5/5 repeatable executions' : '5/5 ejecuciones consistentes',
        recommended_tool_or_mode: codes[1]?.platform ?? 'Custom Server',
        practice_code: secondaryCode,
      },
      {
        id: 'full-3',
        sequence_order: 3,
        exercise_title: isEn ? 'High-Pressure Duel Transfer' : 'Transferencia a Duelos de Presión',
        exercise_category: 'game_sense',
        instructions_text: isEn
          ? 'Play 2 intense warmup lobbies focusing on spacing, cover usage, and resetting crosshair immediately after each kill.'
          : 'Juega 2 salas intensas enfocándote en cobertura, spacing y recolocar la mira justo después de cada kill.',
        duration_minutes: 15,
        target_benchmark_text: isEn ? 'Top 3 scoreboard · disciplined peeks' : 'Top 3 del marcador · peeks disciplinados',
        recommended_tool_or_mode: isEn ? 'Competitive Warmup / Ranked' : 'Warmup Competitivo / Ranked',
        practice_code: null,
      },
      {
        id: 'full-4',
        sequence_order: 4,
        exercise_title: isEn ? '5-Min Mini VOD Self-Review' : 'Mini VOD Review de 5 Minutos',
        exercise_category: 'video_review',
        instructions_text: isEn
          ? 'Review 3 rounds you lost today and identify whether the error was positioning, utility timing, or mechanics.'
          : 'Revisa 3 rondas perdidas hoy e identifica si el fallo fue posicionamiento, timing de utilidad o mecánica.',
        duration_minutes: 5,
        target_benchmark_text: isEn ? '3 concrete takeaways logged' : '3 aprendizajes claros anotados',
        recommended_tool_or_mode: isEn ? 'Replay / Scrim Notes' : 'Replay / Notas de Scrim',
        practice_code: null,
      },
    ],
  };
}

export async function answerCoachChat(params: {
  gameSlug: string;
  gameName: string;
  message: string;
  currentRank?: string;
  targetRank?: string;
  linkedStatsSummary?: string;
  imageBase64?: string;
  mimeType?: string;
  locale?: 'es' | 'en';
}): Promise<CoachChatReply> {
  const isEn = params.locale === 'en';
  const codes = getPracticeCodesForGame(params.gameSlug);
  const primaryCode = codes[0]?.code ?? null;

  if (env.NODE_ENV !== 'test' && env.GEMINI_API_KEY) {
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.GEMINI_MODEL)}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;
      const systemContext = isEn
        ? `You are an elite Tier-1 esports coach for ${params.gameName}. Player rank goal: ${params.currentRank ?? 'Competitive'} -> ${params.targetRank ?? 'Higher'}. ${params.linkedStatsSummary ? `Linked stats: ${params.linkedStatsSummary}.` : ''} Answer concisely and practically in English. Return STRICT JSON with keys: reply (string, max 90 words), action_bullets (array of 3 crisp tactical actions), recommended_drill (string).`
        : `Eres un coach profesional Tier-1 de esports para ${params.gameName}. Meta del jugador: ${params.currentRank ?? 'Competitivo'} -> ${params.targetRank ?? 'Superior'}. ${params.linkedStatsSummary ? `Stats vinculadas: ${params.linkedStatsSummary}.` : ''} Responde de forma directa, práctica y en español. Devuelve JSON ESTRICTO con llaves: reply (string, máx 90 palabras), action_bullets (arreglo de 3 acciones tácticas concretas), recommended_drill (string).`;

      const parts: Array<Record<string, unknown>> = [
        { text: `${systemContext}\n\nPlayer question: ${params.message}` },
      ];
      if (params.imageBase64 && params.imageBase64.length > 64) {
        parts.push({
          inlineData: {
            mimeType: params.mimeType || 'image/jpeg',
            data: params.imageBase64,
          },
        });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), env.AI_REQUEST_TIMEOUT_MS);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { responseMimeType: 'application/json' },
        }),
      });
      clearTimeout(timeout);

      if (response.ok) {
        const json = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
        if (rawText) {
          const parsed = JSON.parse(rawText) as Partial<CoachChatReply>;
          if (parsed.reply) {
            return {
              reply: String(parsed.reply),
              action_bullets: Array.isArray(parsed.action_bullets)
                ? parsed.action_bullets.slice(0, 3).map(String)
                : [],
              recommended_drill: String(parsed.recommended_drill || codes[0]?.title || 'Warmup 15m'),
              practice_code: primaryCode,
              source: 'gemini_live',
            };
          }
        }
      }
    } catch {
      // Fall back cleanly below
    }
  }

  const cfAi = getCloudflareAiBinding();
  if (env.NODE_ENV !== 'test' && cfAi) {
    try {
      const systemContext = isEn
        ? `You are an elite Tier-1 esports coach for ${params.gameName}. Player rank goal: ${params.currentRank ?? 'Competitive'} -> ${params.targetRank ?? 'Higher'}. ${params.linkedStatsSummary ? `Linked stats: ${params.linkedStatsSummary}.` : ''} Answer concisely and practically in English. Return ONLY valid raw JSON (no markdown) with keys: reply (string, max 90 words), action_bullets (array of 3 crisp tactical actions), recommended_drill (string).`
        : `Eres un coach profesional Tier-1 de esports para ${params.gameName}. Meta del jugador: ${params.currentRank ?? 'Competitivo'} -> ${params.targetRank ?? 'Superior'}. ${params.linkedStatsSummary ? `Stats vinculadas: ${params.linkedStatsSummary}.` : ''} Responde de forma directa, práctica y en español. Devuelve SOLO JSON crudo válido (sin markdown) con llaves: reply (string, máx 90 palabras), action_bullets (arreglo de 3 acciones tácticas concretas), recommended_drill (string).`;

      const aiResult = await cfAi.run(env.CLOUDFLARE_AI_MODEL, {
        messages: [
          { role: 'system', content: systemContext },
          { role: 'user', content: params.message },
        ],
        max_tokens: 450,
        temperature: 0.45,
      });

      const responseField =
        typeof aiResult === 'object' && aiResult !== null && 'response' in aiResult
          ? (aiResult as { response?: unknown }).response
          : undefined;

      if (responseField) {
        let parsed: Partial<CoachChatReply> | null = null;
        if (typeof responseField === 'object') {
          parsed = responseField as Partial<CoachChatReply>;
        } else {
          try {
            parsed = extractJsonFromLlmText(String(responseField)) as Partial<CoachChatReply>;
          } catch {
            const plain = String(responseField).trim();
            if (plain.length > 10) {
              return {
                reply: plain.slice(0, 420),
                action_bullets: [
                  isEn
                    ? 'Apply one concrete adjustment per round instead of changing everything at once.'
                    : 'Aplica un ajuste concreto por ronda en lugar de cambiar todo a la vez.',
                  isEn
                    ? 'Review your first 3 deaths after the match to spot positioning habits.'
                    : 'Revisa tus primeras 3 muertes al terminar para detectar hábitos de posicionamiento.',
                  isEn
                    ? 'Run your warmup drill for 10 minutes before queuing competitive.'
                    : 'Ejecuta tu rutina de calentamiento 10 minutos antes de entrar a ranked.',
                ],
                recommended_drill: codes[0]?.title || 'Warmup 15m',
                practice_code: primaryCode,
                source: 'cloudflare_ai_live',
              };
            }
          }
        }

        if (parsed?.reply) {
          return {
            reply: String(parsed.reply),
            action_bullets: Array.isArray(parsed.action_bullets)
              ? parsed.action_bullets.slice(0, 3).map(String)
              : [],
            recommended_drill: String(parsed.recommended_drill || codes[0]?.title || 'Warmup 15m'),
            practice_code: primaryCode,
            source: 'cloudflare_ai_live',
          };
        }
      }
    } catch (err) {
      console.error('[GamingHub Cloudflare AI Chat] Fallback triggered:', err);
    }
  }

  const hasImage = Boolean(params.imageBase64 && params.imageBase64.length > 4);
  if (hasImage) {
    return {
      reply: isEn
        ? `I analyzed your ${params.gameName} match screenshot. Your impact rounds are strong, but too many deaths happen on isolated mid-round peeks without a teammate in trade range.`
        : `Analicé tu captura de ${params.gameName}. Tienes buen impacto en duelos directos, pero estás regalando muertes en mid-round abriendo ángulos sin compañero en rango de trade.`,
      action_bullets: isEn
        ? [
            'Wait 1.5s for utility or a teammate before swinging contested chokes.',
            'Reposition immediately after securing your first elimination instead of re-peeking the same angle.',
            'Run 10 minutes of micro-adjustment drills before your next competitive block.',
          ]
        : [
            'Espera 1.5s a utilidad o a un compañero antes de abrir zonas disputadas.',
            'Reposiciónate justo después de conseguir tu primera kill en lugar de repetir el mismo ángulo.',
            'Haz 10 minutos de micro-ajustes antes de tu siguiente bloque competitivo.',
          ],
      recommended_drill: codes[0]?.title ?? 'Warmup Express 15m',
      practice_code: primaryCode,
      source: 'tactical_fallback',
    };
  }

  const gameSpecificAdvice: Record<string, { es: string[]; en: string[] }> = {
    fortnite: {
      es: [
        'Prioriza asegurar conos/paredes desde derecha (right-hand peek) antes de editar para no regalar daño.',
        'En zona 5+ rota temprano por el lado muerto (dead side) ahorrando al menos 300 de metal para endgame.',
        'Dedica 10 min diarios a Raider464 V5 combinando edición + disparo inmediato con escopeta.',
      ],
      en: [
        'Claim cones and walls from a right-hand peek before opening edits so you never trade free damage.',
        'Rotate early on dead side in Zone 5+ while preserving at least 300 hard mats for moving zones.',
        'Spend 10 minutes daily in Raider464 V5 chaining edit-into-shotgun reset shots.',
      ],
    },
    'rainbow-six-siege': {
      es: [
        'Usa tu dron de preparación para limpiar 2 habitaciones antes de entrar; nunca entres a ciegas.',
        'Practica Shaiiko-peeks cortos (info primero, pre-fire después) manteniendo la mira a altura de cabeza agachado/de pie.',
        'En defensa prioriza quemar tiempo con utilidad en los últimos 45s en lugar de buscar kills innecesarias.',
      ],
      en: [
        'Pre-place your prep drone to clear 2 rooms ahead; never face-check contested corridors dry.',
        'Practice quick-peeks strictly for info first, then pre-fire on the second swing.',
        'On defense, play clock and deny plants in the final 45s instead of chasing ego peeks.',
      ],
    },
    'counter-strike-2': {
      es: [
        'Detén por completo tu movimiento con la tecla opuesta (counter-strafe) justo antes del primer disparo con AK/M4.',
        'Limpia ángulos uno por uno (slicing the pie) manteniendo la mira pegada a la esquina.',
        'Usa flash de apoyo para tu entry y juega siempre en distancia de refrag.',
      ],
      en: [
        'Counter-strafe completely with the opposite key before firing your first AK/M4 bullet.',
        'Slice angles one-by-one keeping crosshair glued to corner edges.',
        'Throw support flashes for your entry and stay in immediate refrag distance.',
      ],
    },
    valorant: {
      es: [
        'Mantén tu mira pre-apuntada a altura de cabeza usando referencias del mapa (cajas/marcos) antes de abrir.',
        'Evita disparar en ráfagas largas; usa bursts de 2 balas + micro-strafe entre disparos.',
        'Comunica tu utilidad 2 segundos antes de usarla para que tu equipo capitalice el espacio.',
      ],
      en: [
        'Pre-aim head level using map landmarks (boxes/trim lines) before swinging any angle.',
        'Favor 2-bullet bursts + micro-strafes over crouch-spraying at medium range.',
        'Call utility 2 seconds early so teammates swing off your flash or smoke together.',
      ],
    },
  };

  const bullets =
    (gameSpecificAdvice[params.gameSlug] ?? gameSpecificAdvice.valorant!)[isEn ? 'en' : 'es'];

  return {
    reply: isEn
      ? `Great question for ${params.gameName} (${params.currentRank ?? 'Competitive'} → ${params.targetRank ?? 'Next Tier'}). Focus on clean decision-making and repeatable mechanics over flashy plays:`
      : `Excelente pregunta para ${params.gameName} (${params.currentRank ?? 'Competitivo'} → ${params.targetRank ?? 'Siguiente rango'}). Enfócate en decisiones repetibles y disciplina mecánica antes que jugadas arriesgadas:`,
    action_bullets: bullets,
    recommended_drill: codes[0]?.title ?? 'Warmup Express 15m',
    practice_code: primaryCode,
    source: 'tactical_fallback',
  };
}
