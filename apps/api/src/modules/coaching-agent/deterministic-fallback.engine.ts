import type { TrainingRoutinePlanOutput } from '@gaminghub/shared';
import type { RoutineGenerationContext } from './provider.interface.js';

interface GameRoutineBlueprint {
  displayName: string;
  primaryDrillTitle: string;
  primaryDrillCategory: 'aim_mechanics' | 'movement';
  primaryDrillInstructions: string;
  primaryBenchmark: string;
  primaryTool: string;
  tacticalDrillTitle: string;
  tacticalDrillCategory: 'game_sense' | 'utility_lineups' | 'movement';
  tacticalDrillInstructions: string;
  tacticalBenchmark: string;
  tacticalTool: string;
  challengeTitle: string;
  challengeDescription: string;
  recommendedMode: string;
}

const GAME_BLUEPRINTS: Record<string, GameRoutineBlueprint> = {
  valorant: {
    displayName: 'Valorant',
    primaryDrillTitle: 'Crosshair Placement & Deadzone Bursting',
    primaryDrillCategory: 'aim_mechanics',
    primaryDrillInstructions:
      'Practice 2-bullet bursts while counter-strafing between angles at head level without spraying.',
    primaryBenchmark: 'At least 32% headshot rate across 2 Deathmatch games.',
    primaryTool: 'The Range + Deathmatch',
    tacticalDrillTitle: 'Role Utility Timing & Site Execute',
    tacticalDrillCategory: 'utility_lineups',
    tacticalDrillInstructions:
      'Rehearse 4 default utility setups for your role on your lowest win-rate map.',
    tacticalBenchmark: 'Execute all 4 lineups cleanly under 8 seconds each.',
    tacticalTool: 'Custom Lobby (Cheats Enabled)',
    challengeTitle: 'Zero-Spray Entry Discipline',
    challengeDescription:
      'Play 2 Competitive matches committing to burst-fire duels and call out every first contact before peeking.',
    recommendedMode: 'Valorant Competitive + Aimlabs Sixshot',
  },
  'counter-strike-2': {
    displayName: 'Counter-Strike 2',
    primaryDrillTitle: 'Counter-Strafing & Recoil Transfer',
    primaryDrillCategory: 'aim_mechanics',
    primaryDrillInstructions:
      'Alternate AK-47 and M4A1-S spray transfers between 2 targets while resetting velocity on every peek.',
    primaryBenchmark: '100 bot eliminations under 65 seconds with clean stops.',
    primaryTool: 'Aim Botz Workshop + Retake Server',
    tacticalDrillTitle: 'Instant Window & Site Smoke Lineups',
    tacticalDrillCategory: 'utility_lineups',
    tacticalDrillInstructions:
      'Drill 5 instant spawn smokes and pop-flashes for your primary role.',
    tacticalBenchmark: 'Hit 5/5 throws consecutively with zero gaps.',
    tacticalTool: 'CS2 Practice Server (Refrag / Grenade Cam)',
    challengeTitle: 'First-Contact Trade Efficiency',
    challengeDescription:
      'Focus on spacing within 1.5 seconds of your teammate during 2 Premier matches to convert trade kills.',
    recommendedMode: 'Counter-Strike 2 Premier / Retakes',
  },
  'rainbow-six-siege': {
    displayName: 'Rainbow Six Siege',
    primaryDrillTitle: 'Quick-Peek Lean Precision',
    primaryDrillCategory: 'aim_mechanics',
    primaryDrillInstructions:
      'Run lean-peek head-level clears through tight doorways while minimizing body exposure.',
    primaryBenchmark: 'Clear 2 target drill runs with >75% first-shot accuracy.',
    primaryTool: 'Shooting Range + Target Drill',
    tacticalDrillTitle: 'Drone Routing & Vertical Play',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Map 3 pre-placed flank drones and vertical buck/sledge angles on your main ranked maps.',
    tacticalBenchmark: 'Preserve prep-phase drone in 3 consecutive attack rounds.',
    tacticalTool: 'Map Training / Custom Match',
    challengeTitle: 'Intel-Before-Swing Protocol',
    challengeDescription:
      'Do not take an un-droned dry gunfight for an entire Standard or Ranked match.',
    recommendedMode: 'Rainbow Six Siege Ranked + Target Drill',
  },
  fortnite: {
    displayName: 'Fortnite',
    primaryDrillTitle: 'Piece Control & High-Speed Edit Chains',
    primaryDrillCategory: 'movement',
    primaryDrillInstructions:
      'Run triple-edit tunnels into right-hand peanut-butter shotgun peeks without losing momentum.',
    primaryBenchmark: 'Complete 15 consecutive clean box-control sequences with zero scuff edits.',
    primaryTool: 'Creative Piece Control Map (Raider464)',
    tacticalDrillTitle: 'Endgame Tarp & Refresh Decision Making',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Practice moving-zone tarping while tracking material count and high-ground layer openings.',
    tacticalBenchmark: 'Survive into top 5 across 3 consecutive Zone Wars rounds.',
    tacticalTool: 'Competitive Zone Wars / Box Fights',
    challengeTitle: 'Right-Hand Peek Damage Ratio',
    challengeDescription:
      'Play 3 Arena/Ranked matches prioritizing chip damage from protected angles before committing to a box fight.',
    recommendedMode: 'Fortnite Ranked / Reload + Zone Wars',
  },
  'rocket-league': {
    displayName: 'Rocket League',
    primaryDrillTitle: 'First-Touch Control & Recovery Wave-Dashes',
    primaryDrillCategory: 'movement',
    primaryDrillInstructions:
      'Catch high clears softly into controlled dribbles and chain wall-to-ground wave-dash recoveries.',
    primaryBenchmark: '10 consecutive soft catches without booming possession away.',
    primaryTool: 'Free Play + Custom Training Packs',
    tacticalDrillTitle: 'Back-Post Rotation & Boost-Pad Pathing',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Stay supersonic using small boost pads instead of leaving the play for corner 100-boosts.',
    tacticalBenchmark: 'Zero double-commits across 3 ranked games.',
    tacticalTool: 'Competitive 2v2 / 3v3 + Replay Review',
    challengeTitle: 'Small-Pad Supersonic Discipline',
    challengeDescription:
      'Play 3 Ranked games maintaining midfield pressure using small boost lanes and back-post defensive positioning.',
    recommendedMode: 'Rocket League Competitive 2v2 + Free Play',
  },
  'gears-of-war-e-day': {
    displayName: 'Gears of War: E-Day',
    primaryDrillTitle: 'Wall-Bounce Timing & Gnasher Hip-Fire Spacing',
    primaryDrillCategory: 'movement',
    primaryDrillInstructions:
      'Chain cover-cancels into instant up-A and back-A Gnasher shots at gib range.',
    primaryBenchmark: 'Land 20 consecutive clean cover-cancel shots without accidental rolls.',
    primaryTool: 'Private Match Movement Drill',
    tacticalDrillTitle: 'Lancer Crossfire & Power Weapon Timing',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Coordinate Lancer suppression timings 10 seconds before power weapon respawns.',
    tacticalBenchmark: 'Secure map control on 70% of power weapon cycles.',
    tacticalTool: 'Competitive Execution / King of the Hill',
    challengeTitle: 'Zero-Misroll Close-Range Duels',
    challengeDescription:
      'Complete 2 competitive matches focusing on deliberate cover snaps and crossfire assists.',
    recommendedMode: 'Gears of War: E-Day Competitive Scrim / KOTH',
  },
  'league-of-legends': {
    displayName: 'League of Legends',
    primaryDrillTitle: 'Wave Management & Uncontested Last-Hitting',
    primaryDrillCategory: 'aim_mechanics',
    primaryDrillInstructions:
      'Practice freezing, slow-pushing, and hitting 85+ CS by 10 minutes without using abilities.',
    primaryBenchmark: '85+ CS @ 10m in Practice Tool with consistent camera checks.',
    primaryTool: 'Practice Tool + Ranked Solo/Duo',
    tacticalDrillTitle: 'Objective Setup & Jungle Tracking Timings',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Establish vision control 60 seconds before Dragon/Grubs and ping enemy jungle camps.',
    tacticalBenchmark: 'Zero deaths to unwarded ganks across 2 consecutive games.',
    tacticalTool: 'Ranked Match + Replay Tool',
    challengeTitle: 'Recall Tempo & Priority Discipline',
    challengeDescription:
      'Crash waves cleanly before every base timing across 2 Ranked games to arrive first to river fights.',
    recommendedMode: 'League of Legends Ranked Solo/Duo + Practice Tool',
  },
  'dota-2': {
    displayName: 'Dota 2',
    primaryDrillTitle: 'Last-Hit / Deny Precision & Creep Aggro Pulling',
    primaryDrillCategory: 'aim_mechanics',
    primaryDrillInstructions:
      'Pull melee creeps onto your ranged creep while maintaining 80%+ last-hit efficiency.',
    primaryBenchmark: 'Score Gold tier in Last Hit Trainer twice consecutively.',
    primaryTool: 'Last Hit Trainer + Demo Hero',
    tacticalDrillTitle: 'Stack Timings & Smoke Gank Windows',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Hit minute-mark camp stacks and coordinate power-spike Smoke timings around key item completions.',
    tacticalBenchmark: 'Convert at least 2 decisive Smoke objectives per match.',
    tacticalTool: 'Ranked All Pick + Match Replay',
    challengeTitle: 'Zero-Wasted-Minute Farming Pattern',
    challengeDescription:
      'Optimize lane-to-jungle transitions while keeping TP scroll ready for counter-initiations.',
    recommendedMode: 'Dota 2 Ranked + Last Hit Trainer',
  },
  'street-fighter-6': {
    displayName: 'Street Fighter 6',
    primaryDrillTitle: 'Anti-Air Reactions & Hit-Confirm Combos',
    primaryDrillCategory: 'aim_mechanics',
    primaryDrillInstructions:
      'Set training dummy to random block/jump-in and convert anti-airs and Drive Rush confirms cleanly.',
    primaryBenchmark: '10/10 clean anti-airs and 90% hit-confirm accuracy.',
    primaryTool: 'Training Mode (Random Guard + Jump Recording)',
    tacticalDrillTitle: 'Drive Gauge Economy & Corner Escape',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Drill neutral pokes without burning out and practice delay-tech against corner throw loops.',
    tacticalBenchmark: 'Avoid self-induced Burnout across a Best-of-5 set.',
    tacticalTool: 'Ranked Match / Battle Hub Long Sets',
    challengeTitle: 'Disciplined Anti-Air Wall',
    challengeDescription:
      'Play 5 Ranked sets prioritizing anti-air reactions and safe neutral spacing over risky Drive Impacts.',
    recommendedMode: 'Street Fighter 6 Ranked + Training Mode',
  },
  'ea-sports-fc': {
    displayName: 'EA Sports FC',
    primaryDrillTitle: 'Right-Stick Switching & Timed Finishing',
    primaryDrillCategory: 'movement',
    primaryDrillInstructions:
      'Chain precise right-stick defensive switches and green-timed shots from inside the box.',
    primaryBenchmark: 'Hit 8/10 green-timed finishes in Skill Games.',
    primaryTool: 'Skill Games + Practice Arena',
    tacticalDrillTitle: 'Build-Up Passing Triangles & Pressing Triggers',
    tacticalDrillCategory: 'game_sense',
    tacticalDrillInstructions:
      'Break high-press shapes using patient extra passes and trigger defensive press on wide traps.',
    tacticalBenchmark: 'Maintain >86% pass accuracy across 2 Rivals/Champions games.',
    tacticalTool: 'Division Rivals / UT Champions',
    challengeTitle: 'Composed Defensive Shape',
    challengeDescription:
      'Play 2 competitive matches cutting passing lanes with midfielders instead of pulling center-backs out.',
    recommendedMode: 'EA Sports FC Champions / Rivals',
  },
};

const DEFAULT_BLUEPRINT = GAME_BLUEPRINTS.valorant!;

export class DeterministicRoutineEngine {
  public generate(context: RoutineGenerationContext): TrainingRoutinePlanOutput {
    const { request, performanceSnapshot } = context;
    const blueprint = GAME_BLUEPRINTS[request.game_slug] ?? DEFAULT_BLUEPRINT;

    const totalMinutes = request.available_minutes;
    const warmupMinutes = Math.max(5, Math.round(totalMinutes * 0.35));
    const tacticalMinutes = Math.max(5, Math.round(totalMinutes * 0.4));
    const reviewMinutes = Math.max(5, totalMinutes - warmupMinutes - tacticalMinutes);

    const weakestMapNote = performanceSnapshot.weakest_map_name
      ? ` Prioritize reps on ${performanceSnapshot.weakest_map_name}.`
      : '';

    const lowHeadshotNote =
      performanceSnapshot.average_headshot_percentage != null &&
      performanceSnapshot.average_headshot_percentage < 22
        ? ` Recent HS% (${performanceSnapshot.average_headshot_percentage}%) is below target—emphasize head-level crosshair height.`
        : '';

    const lowWinRateNote =
      performanceSnapshot.win_rate_percentage != null &&
      performanceSnapshot.win_rate_percentage < 45 &&
      performanceSnapshot.recent_matches_count >= 3
        ? ` Recent win rate (${performanceSnapshot.win_rate_percentage}%) signals high-impact mid-round errors.`
        : '';

    const focusNote =
      request.focus_areas.length > 0
        ? ` Focus areas: ${request.focus_areas.join(', ')}.`
        : '';

    return {
      plan_title: `${blueprint.displayName} ${request.target_role} Block (${totalMinutes}m)`,
      coach_summary: `Structured ${totalMinutes}-minute session tailored for your ${request.target_role} role in ${blueprint.displayName} (generated via resilient deterministic rules engine).${weakestMapNote}${lowHeadshotNote}${lowWinRateNote}${focusNote}`,
      next_challenge_title: blueprint.challengeTitle,
      next_challenge_description: `${blueprint.challengeDescription}${weakestMapNote}`,
      recommended_game_or_mode: blueprint.recommendedMode,
      exercises: [
        {
          sequence_order: 1,
          exercise_title: blueprint.primaryDrillTitle,
          exercise_category: blueprint.primaryDrillCategory,
          instructions_text: `${blueprint.primaryDrillInstructions}${lowHeadshotNote}`,
          duration_minutes: warmupMinutes,
          target_benchmark_text: blueprint.primaryBenchmark,
          recommended_tool_or_mode: blueprint.primaryTool,
        },
        {
          sequence_order: 2,
          exercise_title: blueprint.tacticalDrillTitle,
          exercise_category: blueprint.tacticalDrillCategory,
          instructions_text: `${blueprint.tacticalDrillInstructions}${weakestMapNote}`,
          duration_minutes: tacticalMinutes,
          target_benchmark_text: blueprint.tacticalBenchmark,
          recommended_tool_or_mode: blueprint.tacticalTool,
        },
        {
          sequence_order: 3,
          exercise_title: 'Targeted Death & Decision Review',
          exercise_category: 'video_review',
          instructions_text:
            'Review 3 rounds or engagements where you died first or lost positioning, writing down one concrete alternative play for each.',
          duration_minutes: reviewMinutes,
          target_benchmark_text: 'Log 3 actionable takeaways before queuing again.',
          recommended_tool_or_mode: 'Match Replay / Recording Clip',
        },
      ],
    };
  }
}
