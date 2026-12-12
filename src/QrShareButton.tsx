import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { WEB_APP_URL, withOpenExternalBrowser } from './platform';

// Builds the shareable web link for a vote topic or chatter topic. The web
// version (App.tsx) reads this query param on startup and jumps straight to
// the matching detail screen — see the share-link useEffect in App.tsx.
export function buildShareUrl(kind: 'vote' | 'chatter', topicId: string): string {
    const base = WEB_APP_URL.endsWith('/') ? WEB_APP_URL : `${WEB_APP_URL}/`;
    // 附加 openExternalBrowser=1:從 LINE 點開時直接用外部瀏覽器,才能 Google 登入
    return withOpenExternalBrowser(`${base}?${kind}=${encodeURIComponent(topicId)}`);
}

interface QrShareButtonProps {
    kind: 'vote' | 'chatter';
    topicId: string;
    title?: string; // topic title, used as the shared message's subject/text
}

const canUseWebShare = () => typeof navigator !== 'undefined' && typeof (navigator as any).share === 'function';

// 小小的「分享」按鈕,放在議題卡片右下角。優先呼叫裝置/瀏覽器內建的
// 分享功能(Web Share API)——這會直接叫出系統分享選單,列出使用者裝置
// 上已安裝的 App(Gmail、LINE、Teams、Messenger 等皆由系統決定,網頁
// 本身無法指定或保證哪些一定會出現)。不支援 Web Share 的環境(多數
// 桌面瀏覽器)則彈出 QR 碼 + 可複製連結的備援畫面。
export const QrShareButton: React.FC<QrShareButtonProps> = ({ kind, topicId, title }) => {
    const [open, setOpen] = useState(false);
    const canvasRef = useRef<HTMLCanvasElement>(null);
    const [copied, setCopied] = useState(false);
    const url = buildShareUrl(kind, topicId);
    const shareText = title ? `邀請您參與議題:${title}` : '邀請您參與這個議題';

    useEffect(() => {
        if (!open || !canvasRef.current) return;
        QRCode.toCanvas(canvasRef.current, url, { width: 200, margin: 1 }).catch(() => {
            // best-effort — if QR generation fails, the link text below is
            // still shown so sharing isn't completely blocked.
        });
    }, [open, url]);

    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // clipboard API unavailable — user can still select the text manually
        }
    };

    const handleMainButtonClick = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (canUseWebShare()) {
            try {
                await (navigator as any).share({ title: shareText, text: shareText, url });
                return; // system share sheet handled it (Gmail/LINE/Teams/... per device)
            } catch {
                // user cancelled the share sheet, or it failed — fall back to the
                // QR/copy-link dialog below instead of doing nothing.
            }
        }
        setOpen(true);
    };

    return (
        <>
            <button type="button" style={styles.shareBtn} onClick={handleMainButtonClick} title="分享此議題">
                📤 分享
            </button>
            {open && (
                <div style={styles.overlay} onClick={() => setOpen(false)}>
                    <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
                        <h3 style={styles.title}>分享此議題</h3>
                        <div style={styles.qrWrap}>
                            <canvas ref={canvasRef} />
                        </div>
                        <p style={styles.hint}>掃描 QR 碼,或複製連結貼到 Gmail、LINE、Teams 等應用程式分享。</p>
                        <div style={styles.linkRow}>
                            <input style={styles.linkInput} value={url} readOnly onFocus={(e) => e.target.select()} />
                            <button type="button" style={styles.copyBtn} onClick={handleCopy}>
                                {copied ? '已複製' : '複製連結'}
                            </button>
                        </div>
                        <button type="button" style={styles.closeBtn} onClick={() => setOpen(false)}>
                            關閉
                        </button>
                    </div>
                </div>
            )}
        </>
    );
};

const styles: Record<string, React.CSSProperties> = {
    shareBtn: {
        padding: '4px 10px',
        fontSize: '11.5px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '999px',
        backgroundColor: '#fff',
        color: '#4b5563',
        cursor: 'pointer',
    },
    overlay: {
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px',
    },
    dialog: {
        backgroundColor: '#fff',
        borderRadius: '10px',
        padding: '22px',
        maxWidth: '320px',
        width: '100%',
        boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
        textAlign: 'center',
    },
    title: { fontSize: '15px', fontWeight: 700, color: '#1a1d23', margin: '0 0 14px' },
    qrWrap: { display: 'flex', justifyContent: 'center', marginBottom: '10px' },
    hint: { fontSize: '12px', color: '#6b7280', lineHeight: 1.6, margin: '0 0 12px' },
    linkRow: { display: 'flex', gap: '6px', marginBottom: '14px' },
    linkInput: {
        flex: 1,
        minWidth: 0,
        padding: '8px 10px',
        fontSize: '12px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#f9fafb',
        color: '#374151',
    },
    copyBtn: {
        flexShrink: 0,
        padding: '8px 12px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #2563eb',
        borderRadius: '6px',
        backgroundColor: '#eff6ff',
        color: '#2563eb',
        cursor: 'pointer',
    },
    closeBtn: {
        width: '100%',
        padding: '9px',
        fontSize: '13px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#374151',
        cursor: 'pointer',
    },
};
