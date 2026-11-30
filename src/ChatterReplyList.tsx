import React from 'react';
import type { ChatterReply } from './types';
import { EmptyState, LoadingState } from './Common';

export const ThumbIcon: React.FC<{ up: boolean }> = ({ up }) => (
    <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        style={{ transform: up ? 'none' : 'scaleY(-1)' }}
    >
        <path d="M7 11v10H4a1 1 0 01-1-1v-8a1 1 0 011-1h3zm0 0l4.5-9A2 2 0 0113 1a2 2 0 012 2v6h5a2 2 0 012 2.3l-1.5 7A2 2 0 0118.5 20H9a2 2 0 01-2-2v-7z" />
    </svg>
);

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

interface ChatterReplyListProps {
    replies: ChatterReply[];
    loading: boolean;
    currentUserId: string;
    onReact: (reply: ChatterReply, kind: 'like' | 'dislike') => void;
    onDelete?: (replyId: string) => void;
}

export const ChatterReplyList: React.FC<ChatterReplyListProps> = ({ replies, loading, currentUserId, onReact, onDelete }) => {
    if (loading) return <LoadingState />;
    if (replies.length === 0) return <EmptyState title="尚無回覆內容" />;

    return (
        <div style={styles.list}>
            {replies.map((r) => (
                <div key={r.id} style={styles.replyCard}>
                    <div style={styles.replyMetaRow}>
                        <span style={styles.replyAuthor}>{r.authorName}</span>
                        <span style={styles.cardMeta}>{formatDate(r.createdAt)}</span>
                        {onDelete && (
                            <button type="button" style={styles.deleteBtn} onClick={() => onDelete(r.id)}>
                                刪除
                            </button>
                        )}
                    </div>
                    <div style={styles.replyContentLabel}>回覆內容</div>
                    <div style={styles.replyContent}>{r.content}</div>
                    <div style={styles.reactRow}>
                        <button
                            type="button"
                            style={r.likes.includes(currentUserId) ? styles.reactBtnActiveUp : styles.reactBtn}
                            onClick={() => onReact(r, 'like')}
                        >
                            <ThumbIcon up /> {r.likes.length}
                        </button>
                        <button
                            type="button"
                            style={r.dislikes.includes(currentUserId) ? styles.reactBtnActiveDown : styles.reactBtn}
                            onClick={() => onReact(r, 'dislike')}
                        >
                            <ThumbIcon up={false} /> {r.dislikes.length}
                        </button>
                    </div>
                </div>
            ))}
        </div>
    );
};

export const reactButtonStyles = {
    reactRow: { display: 'flex', gap: '8px' } as React.CSSProperties,
    reactBtn: {
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        padding: '5px 10px',
        fontSize: '12.5px',
        border: '1px solid #d1d5db',
        borderRadius: '999px',
        backgroundColor: '#fff',
        color: '#6b7280',
        cursor: 'pointer',
    } as React.CSSProperties,
    reactBtnActiveUp: {
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        padding: '5px 10px',
        fontSize: '12.5px',
        border: '1px solid #22c55e',
        borderRadius: '999px',
        backgroundColor: '#dcfce7',
        color: '#15803d',
        cursor: 'pointer',
    } as React.CSSProperties,
    reactBtnActiveDown: {
        display: 'flex',
        alignItems: 'center',
        gap: '5px',
        padding: '5px 10px',
        fontSize: '12.5px',
        border: '1px solid #ef4444',
        borderRadius: '999px',
        backgroundColor: '#fee2e2',
        color: '#b91c1c',
        cursor: 'pointer',
    } as React.CSSProperties,
};

const styles: Record<string, React.CSSProperties> = {
    list: { display: 'flex', flexDirection: 'column', gap: '10px' },
    replyCard: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '12px 14px', backgroundColor: '#fff' },
    replyMetaRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' },
    replyAuthor: { fontSize: '13px', fontWeight: 600, color: '#1a1d23' },
    cardMeta: { fontSize: '12px', color: '#6b7280' },
    replyContentLabel: { fontSize: '11px', color: '#9ca3af', marginTop: '8px' },
    replyContent: { fontSize: '13.5px', color: '#374151', margin: '2px 0 10px', lineHeight: 1.6 },
    deleteBtn: {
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
    ...reactButtonStyles,
};
