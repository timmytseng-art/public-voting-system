import React, { useState } from 'react';
import { detectInAppBrowser, withOpenExternalBrowser } from './platform';

// 在 LINE / Facebook / Instagram 等 App 內建瀏覽器中顯示的提示。
// Google 會封鎖這些瀏覽器的登入(錯誤 403 disallowed_useragent),網站無法繞過,
// 只能引導使用者改用 Chrome 或 Safari 開啟。
export const InAppBrowserNotice: React.FC = () => {
    const kind = detectInAppBrowser();
    const [copied, setCopied] = useState(false);
    if (!kind) return null;

    const url = withOpenExternalBrowser(window.location.href);
    const appName = kind === 'line' ? 'LINE' : kind === 'facebook' ? 'Facebook' : kind === 'instagram' ? 'Instagram' : 'App';

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href.replace(/[?&]openExternalBrowser=1/, ''));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            /* ignore */
        }
    };

    return (
        <div style={styles.box}>
            <div style={styles.title}>無法在 {appName} 內建瀏覽器中使用 Google 登入</div>
            <div style={styles.text}>
                Google 的安全規定不允許在 App 內建瀏覽器登入。請改用 Chrome 或 Safari 開啟本頁:
                {kind === 'line' ? ' 點下方按鈕,或點右上角「⋮」選「以其他應用程式開啟」。' : ' 點右上角「⋯」選「在瀏覽器中開啟」。'}
            </div>
            <div style={styles.row}>
                {kind === 'line' && (
                    <a href={url} style={styles.primary}>
                        用外部瀏覽器開啟
                    </a>
                )}
                <button type="button" style={styles.secondary} onClick={copy}>
                    {copied ? '已複製網址' : '複製網址'}
                </button>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    box: { textAlign: 'left', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '8px', padding: '12px 14px', margin: '0 0 14px' },
    title: { fontSize: '13.5px', fontWeight: 700, color: '#92400e', marginBottom: '4px' },
    text: { fontSize: '12.5px', color: '#92400e', lineHeight: 1.6 },
    row: { display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' },
    primary: { padding: '7px 12px', fontSize: '12.5px', fontWeight: 600, borderRadius: '6px', backgroundColor: '#2563eb', color: '#fff', textDecoration: 'none' },
    secondary: { padding: '7px 12px', fontSize: '12.5px', fontWeight: 600, borderRadius: '6px', border: '1px solid #d1d5db', backgroundColor: '#fff', color: '#374151', cursor: 'pointer' },
};
