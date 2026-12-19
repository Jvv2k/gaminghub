import { describe, expect, it } from 'vitest';
import { hasActiveProMembership, isAnimatedMediaMimeType } from './profile.js';

describe('membership and animated media helpers', () => {
  it('allows animated media only for active non-expired pro members', () => {
    const futureDate = new Date(Date.now() + 86_400_000).toISOString();
    const pastDate = new Date(Date.now() - 86_400_000).toISOString();

    expect(
      hasActiveProMembership({
        membership_tier: 'pro',
        membership_status: 'active',
        membership_expires_at: futureDate,
      }),
    ).toBe(true);

    expect(
      hasActiveProMembership({
        membership_tier: 'pro',
        membership_status: 'active',
        membership_expires_at: pastDate,
      }),
    ).toBe(false);

    expect(
      hasActiveProMembership({
        membership_tier: 'free',
        membership_status: 'inactive',
        membership_expires_at: null,
      }),
    ).toBe(false);
  });

  it('detects animated media MIME types accurately', () => {
    expect(isAnimatedMediaMimeType('image/gif')).toBe(true);
    expect(isAnimatedMediaMimeType('video/mp4')).toBe(true);
    expect(isAnimatedMediaMimeType('image/png')).toBe(false);
    expect(isAnimatedMediaMimeType('image/jpeg')).toBe(false);
  });
});
