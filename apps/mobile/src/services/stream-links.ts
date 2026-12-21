import { Linking } from 'react-native';

/**
 * Opens Twitch, YouTube, Kick, Discord, or X/Instagram links directly in the
 * native mobile app when installed, falling back seamlessly to the OS handler/URL.
 */
export async function openExternalStreamOrApp(rawUrl: string): Promise<void> {
  const url = rawUrl.trim();
  if (!url) return;

  const normalized = /^https?:\/\//i.test(url) ? url : `https://${url}`;

  try {
    const parsed = new URL(normalized);
    const host = parsed.hostname.toLowerCase();
    const pathParts = parsed.pathname.split('/').filter(Boolean);

    // Twitch native app deep link
    if (host.includes('twitch.tv') && pathParts[0]) {
      const channel = pathParts[0];
      const nativeUrl = `twitch://stream/${encodeURIComponent(channel)}`;
      try {
        const canOpen = await Linking.canOpenURL(nativeUrl);
        if (canOpen) {
          await Linking.openURL(nativeUrl);
          return;
        }
      } catch {
        // Fallback to universal link below
      }
    }

    // YouTube native app deep link
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      const videoId =
        host.includes('youtu.be')
          ? pathParts[0]
          : parsed.searchParams.get('v') ?? (pathParts[0] === 'live' ? pathParts[1] : null);
      if (videoId) {
        const nativeYt = `vnd.youtube://${encodeURIComponent(videoId)}`;
        try {
          const canOpen = await Linking.canOpenURL(nativeYt);
          if (canOpen) {
            await Linking.openURL(nativeYt);
            return;
          }
        } catch {
          // Fallback to universal link below
        }
      }
    }

    // Universal link via Linking.openURL lets Android App Links / iOS Universal Links
    // hand off directly to Twitch, YouTube, Discord, X, Instagram, or Steam apps.
    await Linking.openURL(normalized);
  } catch {
    try {
      await Linking.openURL(normalized);
    } catch {
      // Ignore unopenable malformed links
    }
  }
}
