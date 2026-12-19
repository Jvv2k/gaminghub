export function calculateEffectiveDotsPerInch(
  mouseDotsPerInch: number,
  inGameSensitivity: number,
): number {
  if (mouseDotsPerInch <= 0 || inGameSensitivity <= 0) {
    throw new Error('Mouse dots per inch and in-game sensitivity must be positive numbers.');
  }
  return Number((mouseDotsPerInch * inGameSensitivity).toFixed(2));
}

export function calculateKillDeathAssistRatio(
  eliminationsCount: number,
  deathsCount: number,
  assistsCount: number,
): number {
  const safeDeaths = deathsCount === 0 ? 1 : deathsCount;
  return Number(((eliminationsCount + assistsCount * 0.5) / safeDeaths).toFixed(2));
}

export function calculateWinRatePercentage(
  victoriesCount: number,
  totalMatchesCount: number,
): number {
  if (totalMatchesCount <= 0) {
    return 0;
  }
  return Number(((victoriesCount / totalMatchesCount) * 100).toFixed(1));
}

/**
 * Estimates centimeters of mouse movement for a full 360-degree turn.
 * Yaw factor defaults to Valorant (0.07); Counter-Strike 2 uses 0.022.
 */
export function calculateCentimetersPerFullRotation(
  mouseDotsPerInch: number,
  inGameSensitivity: number,
  gameYawDegreesPerCount = 0.07,
): number {
  if (mouseDotsPerInch <= 0 || inGameSensitivity <= 0 || gameYawDegreesPerCount <= 0) {
    throw new Error('All parameters must be positive numbers.');
  }
  const inchesPerFullRotation = 360 / (mouseDotsPerInch * inGameSensitivity * gameYawDegreesPerCount);
  return Number((inchesPerFullRotation * 2.54).toFixed(2));
}
