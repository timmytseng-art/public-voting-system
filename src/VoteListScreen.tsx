import React, { useState } from 'react';
import type { Organization, UserProfile, VoteTopic } from './types';
import { EmptyState } from './Common';
import { AdSlot } from './AdSlot';
import { QrShareButton } from './QrShareButton';
import { listBallotsForTopic, describeError } from './storage';
import { exportVoteResultsToExcel } from './exportVoteResults';
import { canModerateTopic } from './permissions';

interface VoteListScreenProps {
    mode: 'active' | 'ended';
    topics: VoteTopic[];
    profile: UserProfile;
    organizations: Organization[];
    onOpen: (topicId: string) => void;
    onBack: () => void;
}

// 首頁的數字與列表共用同一套篩選,避免「首頁顯示 3、點進去只有 1」:
// 已撤除(含10日未達30人自動撤除)與「僅成員可見」但自己不是該組織成員的議題都不算。
export function visibleVoteTopics(topics: VoteTopic[], profile: UserProfile, mode: 'active' | 'ended'): VoteTopic[] {
    const now = Date.now();
    const myOrgIds = new Set(profile.joinedOrgs || []);
    return topics.filter((t) => {
        if (t.removed) return false;
        const isEnded = t.endAt <= now;
        if (mode === 'active' && isEnded) return false;
        if (mode === 'ended' && !isEnded) return false;
        if (t.visibility === 'members' && !myOrgIds.has(t.organizationId || '')) return false;
        return true;
    });
}

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

// 僅發起人/管理員看得到這個按鈕(需實名投票才會出現)。點擊時才去抓取
// 該議題目前所有選票,組成含實名/代碼的 Excel 檔案下載 —— 不預先載入
// 所有議題的選票,避免進入列表頁就一次查詢大量不需要的資料。
const ExportResultsButton: React.FC<{ topic: VoteTopic }> = ({ topic }) => {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleExport = async (e: React.MouseEvent) => {
        e.stopPropagation();
        setBusy(true);
        setError(null);
        try {
            const ballots = await listBallotsForTopic(topic.id);
            exportVoteResultsToExcel(topic, ballots);
        } catch (err) {
            setError(describeError(err));
        } finally {
            setBusy(false);
        }
    };

    return (
        <span style={styles.exportWrap}>
            <button type="button" style={styles.exportBtn} onClick={handleExport} disabled={busy}>
                {busy ? '匯出中...' : '📊 匯出投票結果'}
            </button>
            {error && <span style={styles.exportError}>{error}</span>}
        </span>
    );
};

export const VoteListScreen: React.FC<VoteListScreenProps> = ({ mode, topics, profile, organizations, onOpen, onBack }) => {
    const visible = visibleVoteTopics(topics, profile, mode);

    const orgName = (id?: string) => organizations.find((o) => o.id === id)?.name || '組織';

    return (
        <div style={styles.page}>
            <div style={styles.headerRow}>
                <h1 style={styles.heading}>{mode === 'active' ? '進行中投票議題' : '已結束議題列表'}</h1>
                <button type="button" style={styles.secondaryBtn} onClick={onBack}>
                    回首頁
                </button>
            </div>

            {visible.length === 0 ? (
                <EmptyState title={mode === 'active' ? '目前沒有進行中的投票議題' : '尚無已結束的議題'} />
            ) : (
                <div style={styles.list}>
                    {visible.map((t) => (
                        <div key={t.id} style={styles.card}>
                            <div
                                role="button"
                                tabIndex={0}
                                style={styles.cardClickable}
                                onClick={() => onOpen(t.id)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') onOpen(t.id);
                                }}
                            >
                                <div style={styles.cardTop}>
                                    <span style={t.visibility === 'public' ? styles.tagPublic : styles.tagMembers}>
                                        {t.visibility === 'public' ? '開放' : `僅成員 · ${orgName(t.organizationId)}`}
                                    </span>
                                    {t.requiresRealName && canModerateTopic(profile, t.creatorId) && (
                                        <ExportResultsButton topic={t} />
                                    )}
                                    <span style={styles.date}>
                                        {mode === 'active' ? `截止:${formatDate(t.endAt)}` : `已於 ${formatDate(t.endAt)} 結束`}
                                    </span>
                                </div>
                                <div style={styles.cardTitle}>{t.title}</div>
                                <div style={styles.cardMeta}>
                                    發起人:{t.creatorName} · 項目數:{t.options.length}
                                </div>
                            </div>
                            {mode === 'active' && (
                                <div style={styles.cardFooterRow}>
                                    <QrShareButton kind="vote" topicId={t.id} title={t.title} />
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
            <AdSlot label="廣告" height={90} />
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '760px', margin: '0 auto' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' },
    heading: { fontSize: '20px', fontWeight: 700, color: '#1a1d23', margin: 0 },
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
    list: { display: 'flex', flexDirection: 'column', gap: '10px' },
    card: {
        padding: '16px',
        borderRadius: '8px',
        border: '1px solid #e2e4e9',
        backgroundColor: '#fff',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
    },
    cardClickable: {
        textAlign: 'left',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '6px',
    },
    cardFooterRow: { display: 'flex', justifyContent: 'flex-end', marginTop: '4px' },
    cardTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px' },
    tagPublic: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#15803d',
        backgroundColor: '#dcfce7',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    tagMembers: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#b45309',
        backgroundColor: '#fef3c7',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    date: { fontSize: '12px', color: '#6b7280' },
    cardTitle: { fontSize: '15px', fontWeight: 600, color: '#1a1d23' },
    cardMeta: { fontSize: '12.5px', color: '#6b7280' },
    exportWrap: { display: 'inline-flex', alignItems: 'center', gap: '6px' },
    exportBtn: {
        padding: '4px 10px',
        fontSize: '11.5px',
        fontWeight: 600,
        border: '1px solid #2563eb',
        borderRadius: '999px',
        backgroundColor: '#eff6ff',
        color: '#2563eb',
        cursor: 'pointer',
    },
    exportError: { fontSize: '11px', color: '#b91c1c' },
};
