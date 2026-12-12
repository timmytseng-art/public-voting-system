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

// ---------- App 內建瀏覽器偵測 ----------
// Google 禁止在 LINE、Facebook、Instagram 等 App 內建瀏覽器(WebView)登入,
// 會直接顯示 403 disallowed_useragent,網站端無法繞過,只能改用外部瀏覽器。
export type InAppBrowser = 'line' | 'facebook' | 'instagram' | 'other' | null;

export function detectInAppBrowser(): InAppBrowser {
    if (isCapacitorNative()) return null; // 我們自己的 APK 走原生登入,不受影響
    const ua = navigator.userAgent || '';
    if (/\bLine\//i.test(ua)) return 'line';
    if (/FBAN|FBAV|FB_IAB/i.test(ua)) return 'facebook';
    if (/Instagram/i.test(ua)) return 'instagram';
    if (/; wv\)|WebView|MicroMessenger/i.test(ua)) return 'other';
    return null;
}

// LINE 支援在網址加上 openExternalBrowser=1,讓連結改用 Safari / Chrome 開啟。
export function withOpenExternalBrowser(url: string): string {
    if (/[?&]openExternalBrowser=1\b/.test(url)) return url;
    return url + (url.includes('?') ? '&' : '?') + 'openExternalBrowser=1';
}

// 在 LINE 內建瀏覽器開啟時,自動用同一個網址加上 openExternalBrowser=1 重新導向,
// LINE 會把它交給外部瀏覽器。每個分頁只嘗試一次,避免來回跳轉。
export function escapeLineInAppBrowser(): void {
    if (detectInAppBrowser() !== 'line') return;
    if (/[?&]openExternalBrowser=1\b/.test(window.location.search)) return;
    try {
        if (sessionStorage.getItem('line-escape-tried')) return;
        sessionStorage.setItem('line-escape-tried', '1');
    } catch {
        /* sessionStorage 不可用時仍嘗試一次 */
    }
    window.location.replace(withOpenExternalBrowser(window.location.href));
}
