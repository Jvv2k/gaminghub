import { describe, expect, it } from 'vitest';
import { DeterministicRoutineEngine } from '../src/modules/coaching-agent/deterministic-fallback.engine.js';
import { computePerformanceSnapshotFromMatches } from '../src/modules/coaching-agent/performance-snapshot.service.js';

describe('performance snapshot aggregator & adaptive deterministic coach', () => {
  it('computes weakest map, KDA, HS%, ADR, and most played role accurately', () => {
    const userId = 'user-1';
    const snapshot = computePerformanceSnapshotFromMatches(
      [
        {
          map_name: 'Ascent',
          match_outcome: 'victory',
          tactical_notes: 'Clean A-site executes',
          player_performances: [
            {
              user_id: userId,
              played_role: 'Duelist',
              eliminations_count: 24,
              deaths_count: 12,
              assists_count: 4,
              average_damage_per_round: 180,
              headshot_percentage: 24,
            },
          ],
        },
        {
          map_name: 'Bind',
          match_outcome: 'defeat',
          tactical_notes: 'Lost mid control on eco rounds',
          player_performances: [
            {
              user_id: userId,
              played_role: 'Duelist',
              eliminations_count: 14,
              deaths_count: 18,
              assists_count: 6,
              average_damage_per_round: 120,
              headshot_percentage: 14,
            },
          ],
        },
        {
          map_name: 'Bind',
          match_outcome: 'defeat',
          tactical_notes: null,
          player_performances: [
            {
              user_id: userId,
              played_role: 'Initiator',
              eliminations_count: 12,
              deaths_count: 16,
              assists_count: 10,
              average_damage_per_round: 110,
              headshot_percentage: 16,
            },
          ],
        },
      ],
      userId,
    );

    expect(snapshot.recent_matches_count).toBe(3);
    expect(snapshot.win_rate_percentage).toBe(33.3);
    expect(snapshot.weakest_map_name).toBe('Bind');
    expect(snapshot.most_played_role).toBe('Duelist');
    expect(snapshot.average_headshot_percentage).toBe(18);
    expect(snapshot.average_damage_per_round).toBe(136.7);
    expect(snapshot.recent_tactical_notes).toHaveLength(2);

    const engine = new DeterministicRoutineEngine();
    const routine = engine.generate({
      request: {
        game_slug: 'valorant',
        target_role: 'Duelist',
        available_minutes: 45,
        focus_areas: ['aim_mechanics'],
      },
      performanceSnapshot: snapshot,
    });

    expect(routine.coach_summary).toContain('Bind');
    expect(routine.coach_summary).toContain('18%');
    expect(routine.exercises[0]?.instructions_text).toContain('18%');
  });

  it('handles empty scrimmage history cleanly', () => {
    const snapshot = computePerformanceSnapshotFromMatches([], 'user-empty');
    expect(snapshot.recent_matches_count).toBe(0);
    expect(snapshot.weakest_map_name).toBeNull();
    expect(snapshot.average_kill_death_assist_ratio).toBeNull();
  });
});
