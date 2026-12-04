import React, { useState } from 'react';
import type { ChatterCategory, ChatterTopic, UserProfile } from './types';
import { EmptyState } from './Common';
import { AdSlot } from './AdSlot';
import { isCurrentlyRestricted } from './permissions';
import { LinkOnlyField } from './AttachmentFields';
import { RulesAgreementModal } from './RulesAgreementModal';
import { QrShareButton } from './QrShareButton';

const CATEGORIES: ChatterCategory[] = ['民生議題', '教育議題', '消費議題', '政治議題', '其它議題'];

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

interface ChatterHomeScreenProps {
    onSelectCategory: (cat: ChatterCategory) => void;
    onBack: () => void;
}

export const ChatterHomeScreen: React.FC<ChatterHomeScreenProps> = ({ onSelectCategory, onBack }) => (
    <div style={styles.page}>
        <div style={styles.headerRow}>
            <h1 style={styles.heading}>七嘴八舌</h1>
            <button type="button" style={styles.secondaryBtn} onClick={onBack}>
                回首頁
            </button>
        </div>
        <p style={styles.subheading}>所有人都可以參與討論,請選擇議題分類</p>
        <div style={styles.grid}>
            {CATEGORIES.map((cat) => (
                <button type="button" key={cat} style={styles.catCard} onClick={() => onSelectCategory(cat)}>
                    {cat}
                </button>
            ))}
        </div>
        <AdSlot label="廣告" height={90} />
    </div>
);

interface ChatterListScreenProps {
    category: ChatterCategory;
    topics: ChatterTopic[];
    profile: UserProfile;
    onCreate: (title: string, content: string, endAt: number, linkUrl?: string) => Promise<void>;
    onOpen: (topicId: string) => void;
    onBack: () => void;
}

export const ChatterListScreen: React.FC<ChatterListScreenProps> = ({
    category,
    topics,
    profile,
    onCreate,
    onOpen,
    onBack,
}) => {
    const [showCompose, setShowCompose] = useState(false);
    const [title, setTitle] = useState('');
    const [content, setContent] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [endDate, setEndDate] = useState(() => {
        const d = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        return d.toISOString().slice(0, 16);
    });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showRules, setShowRules] = useState(false);

    const sorted = [...topics.filter((t) => !t.removed)].sort((a, b) => {
        if (b.participantIds.length !== a.participantIds.length) {
            return b.participantIds.length - a.participantIds.length;
        }
        return b.createdAt - a.createdAt;
    });

    const validateAndOpenRules = () => {
        if (isCurrentlyRestricted(profile)) {
            setError('您目前僅能觀看,無法發表議題。');
            return;
        }
        if (!title.trim() || !content.trim()) {
            setError('請輸入標題與內容');
            return;
        }
        if (!endDate) {
            setError('請設定截止日期');
            return;
        }
        const endAt = new Date(endDate).getTime();
        if (!(endAt > Date.now())) {
            setError('截止日期必須晚於現在');
            return;
        }
        setError(null);
        setShowRules(true);
    };

    const handleCreate = async () => {
        const endAt = new Date(endDate).getTime();
        setBusy(true);
        setError(null);
        try {
            await onCreate(title.trim(), content.trim(), endAt, linkUrl.trim() || undefined);
            setTitle('');
            setContent('');
            setLinkUrl('');
            setShowCompose(false);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div style={styles.page}>
            <button type="button" style={styles.backLink} onClick={onBack}>
                ← 返回分類
            </button>
            <div style={styles.headerRow}>
                <h1 style={styles.heading}>{category}</h1>
                {!isCurrentlyRestricted(profile) && (
                    <button type="button" style={styles.primaryBtnSmall} onClick={() => setShowCompose((v) => !v)}>
                        {showCompose ? '取消' : '+ 發起議題'}
                    </button>
                )}
            </div>

            {error && <div style={styles.errorBox}>{error}</div>}

            {showCompose && (
                <div style={styles.composeBox}>
                    <label style={styles.label}>發起人</label>
                    <input style={styles.input} value={profile.displayName} disabled />
                    <label style={styles.label}>發佈日期</label>
                    <input style={styles.input} value={formatDate(Date.now())} disabled />
                    <label style={styles.label}>截止日期</label>
                    <input
                        style={styles.input}
                        type="datetime-local"
                        value={endDate}
                        onChange={(e) => setEndDate(e.target.value)}
                    />
                    <label style={styles.label}>議題</label>
                    <input style={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="請輸入議題標題" />
                    <label style={styles.label}>議題內容</label>
                    <textarea style={styles.textarea} rows={4} value={content} onChange={(e) => setContent(e.target.value)} placeholder="請輸入議題內容" />
                    <LinkOnlyField linkUrl={linkUrl} onLinkChange={setLinkUrl} />
                    <div style={styles.hintText}>提醒:議題發起超過10日,若參與人數(投票+留言)未達30人,將由系統自動撤除。</div>
                    <button type="button" style={styles.primaryBtn} onClick={validateAndOpenRules} disabled={busy}>
                        {busy ? '發佈中...' : '發佈議題'}
                    </button>
                </div>
            )}
            {showRules && (
                <RulesAgreementModal
                    onAgree={() => {
                        setShowRules(false);
                        handleCreate();
                    }}
                    onCancel={() => setShowRules(false)}
                />
            )}

            {sorted.length === 0 ? (
                <EmptyState title="此分類尚無議題" />
            ) : (
                <div style={styles.table}>
                    <div style={styles.tableHeader}>
                        <span style={{ flex: 0.5 }}>項次</span>
                        <span style={{ flex: 3 }}>議題</span>
                        <span style={{ flex: 1.2 }}>結束日期</span>
                        <span style={{ flex: 1 }}>參與人數</span>
                        <span style={{ flex: 0.8 }}></span>
                    </div>
                    {sorted.map((t, idx) => {
                        const isActive = t.endAt > Date.now();
                        return (
                            <div key={t.id} style={styles.tableRowWrap}>
                                <div
                                    role="button"
                                    tabIndex={0}
                                    style={styles.tableRow}
                                    onClick={() => onOpen(t.id)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') onOpen(t.id);
                                    }}
                                >
                                    <span style={{ flex: 0.5, color: '#9ca3af' }}>{idx + 1}</span>
                                    <span style={{ flex: 3, fontWeight: 600, color: '#1a1d23' }}>{t.title}</span>
                                    <span style={{ flex: 1.2, color: '#6b7280', fontSize: '12.5px' }}>{formatDate(t.endAt)}</span>
                                    <span style={{ flex: 1, color: '#2563eb', fontWeight: 600 }}>{t.participantIds.length}</span>
                                    <span style={{ flex: 0.8 }} />
                                </div>
                                {isActive && (
                                    <div style={styles.tableShareSlot}>
                                        <QrShareButton kind="chatter" topicId={t.id} title={t.title} />
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}
            <AdSlot label="廣告" height={90} />
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '780px', margin: '0 auto' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' },
    heading: { fontSize: '20px', fontWeight: 700, color: '#1a1d23', margin: 0 },
    subheading: { fontSize: '13px', color: '#6b7280', margin: '0 0 20px' },
    backLink: { border: 'none', backgroundColor: 'transparent', color: '#2563eb', fontSize: '13px', cursor: 'pointer', padding: 0, marginBottom: '14px' },
    secondaryBtn: {
        padding: '8px 14px',
        fontSize: '13px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#374151',
        cursor: 'pointer',
    },
    primaryBtnSmall: {
        padding: '8px 14px',
        fontSize: '13px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' },
    catCard: {
        padding: '22px 16px',
        fontSize: '14.5px',
        fontWeight: 600,
        border: '1px solid #e2e4e9',
        borderRadius: '8px',
        backgroundColor: '#fff',
        color: '#1a1d23',
        cursor: 'pointer',
        textAlign: 'center',
    },
    composeBox: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '14px', backgroundColor: '#f9fafb', marginBottom: '16px' },
    label: { display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#374151', margin: '8px 0 5px' },
    input: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '9px 11px',
        fontSize: '13.5px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#1a1d23',
    },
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
    table: { border: '1px solid #e2e4e9', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#fff' },
    tableHeader: {
        display: 'flex',
        padding: '10px 16px',
        backgroundColor: '#f9fafb',
        fontSize: '12px',
        fontWeight: 600,
        color: '#6b7280',
        borderBottom: '1px solid #e2e4e9',
    },
    tableRowWrap: { borderBottom: '1px solid #f1f2f4' },
    tableRow: {
        display: 'flex',
        width: '100%',
        padding: '12px 16px',
        border: 'none',
        backgroundColor: 'transparent',
        cursor: 'pointer',
        textAlign: 'left',
        fontSize: '13.5px',
        alignItems: 'center',
    },
    tableShareSlot: { display: 'flex', justifyContent: 'flex-end', padding: '0 16px 10px' },
    errorBox: {
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        border: '1px solid #fecaca',
        borderRadius: '6px',
        padding: '10px 12px',
        fontSize: '13px',
        marginBottom: '12px',
    },
};
