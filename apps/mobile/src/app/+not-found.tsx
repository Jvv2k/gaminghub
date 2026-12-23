import { Redirect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect } from 'react';

WebBrowser.maybeCompleteAuthSession();

/**
 * Gracefully absorbs OAuth deep-link callbacks (gaminghub://oauth-callback and
 * gaminghub://auth/callback) without showing an Expo Router "Unmatched Route" error.
 */
export default function NotFoundCallbackCatchAll() {
  useEffect(() => {
    WebBrowser.maybeCompleteAuthSession();
  }, []);

  return <Redirect href="/" />;
}
