// Detects whether the app is running inside the packaged Capacitor/Android
// shell versus a normal mobile/desktop web browser. Needed because Firebase
// Auth's popup/redirect flows are unreliable inside Capacitor's embedded
// WebView — Google blocks sign-in attempts from most embedded webviews for
// security reasons. The fix: when running inside the app shell, open the
// system browser (Chrome) to the already-working web version to complete
// sign-in, then hand the signed-in identity back to the app via a deep link.

export function isCapacitorNative(): boolean {
    // @capacitor/core sets this global in the native runtime.
    return typeof (window as any).Capacitor !== 'undefined' && (window as any).Capacitor.isNativePlatform?.() === true;
}

// The web version's own URL — update this if you deploy to a different
// domain. Used as the target the system browser opens for sign-in.
export const WEB_APP_URL = 'https://timmytseng-art.github.io/public-voting-system/';

// Custom URL scheme the Android app registers (see capacitor.config.ts and
// AndroidManifest.xml) so the web version can hand control back to the app
// once Google sign-in completes in the system browser.
export const APP_DEEP_LINK_SCHEME = 'publicvotingsystem';
