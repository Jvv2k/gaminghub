import { describe, expect, it } from 'vitest';
import {
  calculateCentimetersPerFullRotation,
  calculateEffectiveDotsPerInch,
  calculateKillDeathAssistRatio,
  calculateWinRatePercentage,
} from './competitive-metrics.js';

describe('competitive metrics calculators', () => {
  it('computes effective dots per inch cleanly', () => {
    expect(calculateEffectiveDotsPerInch(1600, 0.175)).toBe(280);
    expect(calculateEffectiveDotsPerInch(800, 0.35)).toBe(280);
  });

  it('computes kill/death/assist ratio without division by zero', () => {
    expect(calculateKillDeathAssistRatio(20, 10, 6)).toBe(2.3);
    expect(calculateKillDeathAssistRatio(12, 0, 4)).toBe(14);
  });

  it('computes win rate percentage safely', () => {
    expect(calculateWinRatePercentage(7, 10)).toBe(70);
    expect(calculateWinRatePercentage(0, 0)).toBe(0);
  });

  it('estimates centimeters per 360 turn for Valorant and CS2', () => {
    expect(calculateCentimetersPerFullRotation(1600, 0.175, 0.07)).toBeCloseTo(46.65, 1);
    expect(calculateCentimetersPerFullRotation(800, 1.0, 0.022)).toBeCloseTo(51.95, 1);
  });
});
