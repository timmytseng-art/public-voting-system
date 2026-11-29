import React, { useState } from 'react';
import { signInWithGoogle } from './firebase';
import { describeError } from './storage';
import { isCapacitorNative, WEB_APP_URL } from './platform';

interface GoogleSignInGateProps {
    featureLabel: string; // e.g. "發起投票" or "社區組織"
    onSignedIn: (googleUid: string, email: string | null) => void;
    onBack: () => void;
}

export const GoogleSignInGate: React.FC<GoogleSignInGateProps> = ({ featureLabel, onSignedIn, onBack }) => {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const nativeApp = isCapacitorNative();

    const handleSignIn = async () => {
        setBusy(true);
        setError(null);
        try {
            const identity = await signInWithGoogle();
            if (identity) {
                // Popup path succeeded — resolve immediately, no page reload.
                onSignedIn(identity.uid, identity.email);
            }
            // identity === null means it fell back to a full-page redirect;
            // the browser is already navigating away, so just stay in the
            // busy state until the page unloads.
        } catch (e) {
            setError(describeError(e));
            setBusy(false);
        }
    };

    const handleOpenWebVersion = async () => {
        try {
            const { Browser } = await import('@capacitor/browser');
            await Browser.open({ url: WEB_APP_URL });
        } catch {
            window.open(WEB_APP_URL, '_blank');
        }
    };

    return (
        <div style={styles.page}>
            <div style={styles.card}>
                <div style={styles.iconWrap}>
                    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="1.6">
                        <rect x="3" y="11" width="18" height="10" rx="2" />
                        <path d="M7 11V7a5 5 0 0110 0v4" />
                    </svg>
                </div>
                <h1 style={styles.title}>{featureLabel}需要 Google 帳號登入</h1>
                <p style={styles.description}>
                    為避免有人以多個身份灌水或假冒,{featureLabel}限制以 Google 帳號登入使用。
                    登入後您仍可自訂匿名顯示名稱,其他使用者不會看到您的 Google 帳號資訊。
                </p>

                {error && <div style={styles.errorBox}>{error}</div>}

                {nativeApp ? (
                    <>
                        <div style={styles.hintBox}>
                            App 內的內嵌瀏覽環境無法安全完成 Google 登入,請改用系統瀏覽器開啟網頁版操作此功能;
                            登入後產生的資料(投票、組織、討論)會與 App 共用同一份雲端資料,不會分開。
                        </div>
                        <button type="button" style={styles.googleBtn} onClick={handleOpenWebVersion}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#374151" strokeWidth="1.8">
                                <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6" />
                                <path d="M15 3h6v6M10 14L21 3" />
                            </svg>
                            用系統瀏覽器開啟網頁版
                        </button>
                    </>
                ) : (
                    <button type="button" style={styles.googleBtn} onClick={handleSignIn} disabled={busy}>
                        <svg width="18" height="18" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.4c-.3 1.5-1.2 2.7-2.5 3.6v3h4.3c2.5-2.3 3.9-5.6 3.9-9.8z" />
                            <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-4.3-3c-1.1.8-2.2 1.3-3.6 1.3-3 0-5.5-2-6.4-4.7H1.2v3c2 4 6.1 6.3 10.8 6.3z" />
                            <path fill="#FBBC05" d="M5.6 14.7c-.3-.8-.5-1.6-.5-2.5s.2-1.7.5-2.5v-3H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l4.4-2.6z" />
                            <path fill="#EA4335" d="M12 4.6c1.6 0 3 .6 4.2 1.6l3.1-3C17.7 1.4 15 .3 12 .3 7.3.3 3.2 2.6 1.2 6.6l4.4 3C6.5 6.5 9 4.6 12 4.6z" />
                        </svg>
                        {busy ? '登入中...' : '使用 Google 帳號登入'}
                    </button>
                )}

                <button type="button" style={styles.backLink} onClick={onBack}>
                    返回首頁
                </button>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: {
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f4f5f7',
        padding: '24px',
    },
    card: {
        width: '100%',
        maxWidth: '420px',
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #e2e4e9',
        padding: '32px',
        boxSizing: 'border-box',
        textAlign: 'center',
    },
    iconWrap: {
        width: '52px',
        height: '52px',
        borderRadius: '10px',
        backgroundColor: '#eff6ff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '0 auto 16px',
    },
    title: { fontSize: '17px', fontWeight: 700, color: '#1a1d23', margin: '0 0 10px' },
    description: { fontSize: '13px', color: '#6b7280', lineHeight: 1.6, margin: '0 0 22px' },
    hintBox: {
        backgroundColor: '#fffbeb',
        border: '1px solid #fde68a',
        color: '#92400e',
        borderRadius: '6px',
        padding: '10px 12px',
        fontSize: '12.5px',
        lineHeight: 1.6,
        marginBottom: '14px',
        textAlign: 'left',
    },
    googleBtn: {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        padding: '12px',
        fontSize: '14px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#374151',
        cursor: 'pointer',
    },
    backLink: {
        marginTop: '16px',
        border: 'none',
        backgroundColor: 'transparent',
        color: '#2563eb',
        fontSize: '13px',
        cursor: 'pointer',
        padding: 0,
    },
    errorBox: {
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        border: '1px solid #fecaca',
        borderRadius: '6px',
        padding: '10px 12px',
        fontSize: '13px',
        marginBottom: '14px',
        textAlign: 'left',
    },
};
