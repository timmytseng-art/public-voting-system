import React, { useEffect, useState } from 'react';
import type { OrgReply, OrgThread, UserProfile } from './types';
import { listOrgReplies, saveOrgReply, deleteOrgReply, describeError } from './storage';
import { isCurrentlyRestricted } from './permissions';
import { AdSlot } from './AdSlot';
import { EmptyState, ErrorBanner, LoadingState } from './Common';
import { LinkDisplay } from './LinkDisplay';
import { ImageThumbnailWithLightbox } from './ImageLightbox';
import { ReportButton } from './ReportButton';

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

export const OrgThreadDetail: React.FC<{
    thread: OrgThread;
    profile: UserProfile;
    canModerate: boolean;
    onBack: () => void;
    onDelete: () => void;
}> = ({ thread, profile, canModerate, onBack, onDelete }) => {
    const [replies, setReplies] = useState<OrgReply[]>([]);
    const [loading, setLoading] = useState(true);
    const [content, setContent] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = async () => {
        setLoading(true);
        try {
            setReplies(await listOrgReplies(thread.id));
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [thread.id]);

    const handleReply = async () => {
        if (isCurrentlyRestricted(profile)) {
            setError('您目前僅能觀看,無法發言。');
            return;
        }
        if (!content.trim()) return;
        setBusy(true);
        setError(null);
        try {
            const reply: OrgReply = {
                id: `reply_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                threadId: thread.id,
                authorId: profile.userId,
                authorName: profile.displayName,
                content: content.trim(),
                createdAt: Date.now(),
            };
            await saveOrgReply(reply);
            setContent('');
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const handleDeleteReply = async (replyId: string) => {
        try {
            await deleteOrgReply(replyId);
            await load();
        } catch (e) {
            setError(describeError(e));
        }
    };

    return (
        <div style={styles.page}>
            <button type="button" style={styles.backLink} onClick={onBack}>
                ← 返回討論列表
            </button>
            {error && <ErrorBanner message={error} />}
            <div style={styles.threadHeaderRow}>
                <h1 style={styles.heading}>{thread.title}</h1>
                <ReportButton targetKind="orgThread" targetId={thread.id} profile={profile} />
                {canModerate && (
                    <button type="button" style={styles.deleteBtn} onClick={onDelete}>
                        刪除議題
                    </button>
                )}
            </div>
            <div style={styles.cardMeta}>
                {thread.authorName} · {formatDate(thread.createdAt)}
            </div>
            <p style={styles.threadContent}>{thread.content}</p>
            <LinkDisplay url={thread.linkUrl} />
            {thread.imageDataUrl && <ImageThumbnailWithLightbox src={thread.imageDataUrl} alt="議題附圖" />}

            <h2 style={styles.subHeading}>回覆</h2>
            {loading ? (
                <LoadingState />
            ) : replies.length === 0 ? (
                <EmptyState title="尚無回覆" />
            ) : (
                <div style={styles.list}>
                    {replies.map((r) => (
                        <div key={r.id} style={styles.replyCard}>
                            <div style={styles.replyTopRow}>
                                <div style={styles.cardMeta}>
                                    {r.authorName} · {formatDate(r.createdAt)}
                                </div>
                                {canModerate && (
                                    <button type="button" style={styles.deleteReplyBtn} onClick={() => handleDeleteReply(r.id)}>
                                        刪除
                                    </button>
                                )}
                            </div>
                            <div style={styles.replyContent}>{r.content}</div>
                        </div>
                    ))}
                </div>
            )}

            {!isCurrentlyRestricted(profile) && (
                <div style={styles.composeBox}>
                    <textarea
                        style={styles.textarea}
                        rows={3}
                        value={content}
                        onChange={(e) => setContent(e.target.value)}
                        placeholder="輸入回覆內容..."
                    />
                    <button type="button" style={styles.primaryBtn} onClick={handleReply} disabled={busy}>
                        {busy ? '送出中...' : '送出回覆'}
                    </button>
                </div>
            )}
            <AdSlot label="廣告" height={90} />
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '720px', margin: '0 auto' },
    backLink: { border: 'none', backgroundColor: 'transparent', color: '#2563eb', fontSize: '13px', cursor: 'pointer', padding: 0, marginBottom: '14px' },
    heading: { fontSize: '19px', fontWeight: 700, color: '#1a1d23', margin: '0 0 4px' },
    subHeading: { fontSize: '15px', fontWeight: 700, color: '#1a1d23', margin: '20px 0 10px' },
    hintText: { fontSize: '12px', color: '#9ca3af', margin: '8px 0' },
    composeBox: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '14px', backgroundColor: '#f9fafb', marginTop: '14px', marginBottom: '16px' },
    textarea: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '9px 11px',
        fontSize: '13.5px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#1a1d23',
        fontFamily: 'inherit',
        resize: 'vertical',
    },
    primaryBtn: {
        marginTop: '10px',
        padding: '9px 16px',
        fontSize: '13.5px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
    list: { display: 'flex', flexDirection: 'column', gap: '10px' },
    cardMeta: { fontSize: '12px', color: '#6b7280', marginTop: '2px' },
    deleteBtn: {
        flexShrink: 0,
        padding: '6px 12px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '6px',
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        cursor: 'pointer',
    },
    threadHeaderRow: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px' },
    threadContent: { fontSize: '14px', color: '#374151', lineHeight: 1.7, margin: '12px 0 0' },
    replyCard: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '12px 14px', backgroundColor: '#fff' },
    replyContent: { fontSize: '13.5px', color: '#374151', marginTop: '6px', lineHeight: 1.6 },
    replyTopRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' },
    deleteReplyBtn: {
        flexShrink: 0,
        padding: '3px 9px',
        fontSize: '11.5px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '6px',
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        cursor: 'pointer',
    },
};
