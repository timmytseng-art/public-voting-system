import React, { useEffect, useState } from 'react';
import type { Organization, UserProfile, VoteBallot, VoteTopic } from './types';
import { getUserBallot, listBallotsForTopic, saveBallot, saveVoteTopic, describeError } from './storage';
import { LoadingState, ErrorBanner } from './Common';
import { LinkDisplay } from './LinkDisplay';
import { ImageThumbnailWithLightbox } from './ImageLightbox';
import { AdSlot } from './AdSlot';
import { ReportButton } from './ReportButton';
import { canModerateTopic } from './permissions';
import { VoteTrendDashboard } from './VoteTrendDashboard';

interface VoteDetailScreenProps {
    topic: VoteTopic;
    profile: UserProfile;
    organizations: Organization[];
    onBack: () => void;
    onTopicUpdated?: (topic: VoteTopic) => void;
}

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

export const VoteDetailScreen: React.FC<VoteDetailScreenProps> = ({ topic, profile, organizations, onBack, onTopicUpdated }) => {
    const [ballots, setBallots] = useState<VoteBallot[]>([]);
    const [myBallot, setMyBallot] = useState<VoteBallot | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [selectedOption, setSelectedOption] = useState<string>(topic.options[0]?.id || '');
    const [selectedStance, setSelectedStance] = useState<'agree' | 'oppose'>('agree');
    const [realNameOrCode, setRealNameOrCode] = useState('');
    const [withdrawing, setWithdrawing] = useState(false);

    // 票決規則:預設(1 個項目)維持同意/反對投票;項目數達 2~5 個時,
    // 改為單選制(選一個項目即完成投票,不再有同意/反對區分)。
    const isSingleChoice = topic.options.length >= 2;

    const isEnded = topic.endAt <= Date.now();
    const orgName = organizations.find((o) => o.id === topic.organizationId)?.name;

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const [allBallots, mine] = await Promise.all([
                listBallotsForTopic(topic.id),
                getUserBallot(topic.id, profile.userId),
            ]);
            setBallots(allBallots);
            setMyBallot(mine);
            if (mine) {
                setSelectedOption(mine.optionId);
                setSelectedStance(mine.stance);
            }
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topic.id]);

    const handleVote = async () => {
        if (isEnded) return;
        if (topic.requiresRealName && !realNameOrCode.trim()) {
            setError('此投票需填寫實名或代碼才能投票。');
            return;
        }
        setSubmitting(true);
        setError(null);
        try {
            const ballot: VoteBallot = {
                id: `${topic.id}:${profile.userId}`,
                topicId: topic.id,
                userId: profile.userId,
                optionId: selectedOption,
                // 單選制(2~5 個項目)不分同意/反對,選中即視為對該項目投下一票;
                // stance 欄位固定存 'agree',讓既有的統計/趨勢看板與 Excel
                // 匯出邏輯不用另外改寫就能正常計入票數。
                stance: isSingleChoice ? 'agree' : selectedStance,
                realNameOrCode: topic.requiresRealName ? realNameOrCode.trim() : undefined,
                createdAt: Date.now(),
            };
            await saveBallot(ballot);
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setSubmitting(false);
        }
    };

    const canModerate = canModerateTopic(profile, topic.creatorId);

    const handleWithdraw = async () => {
        if (!window.confirm('確定要撤除這個投票議題嗎?撤除後所有人都看不到此議題。')) return;
        setWithdrawing(true);
        setError(null);
        try {
            const updated: VoteTopic = { ...topic, removed: true, removedReason: '發起人已撤除此議題。' };
            await saveVoteTopic(updated);
            onTopicUpdated?.(updated);
        } catch (e) {
            setError(describeError(e));
        } finally {
            setWithdrawing(false);
        }
    };

    const tally: Record<string, { agree: number; oppose: number }> = {};
    for (const opt of topic.options) tally[opt.id] = { agree: 0, oppose: 0 };
    for (const b of ballots) {
        if (tally[b.optionId]) tally[b.optionId][b.stance]++;
    }
    const totalVotes = ballots.length;

    return (
        <div style={styles.page}>
            <button type="button" style={styles.backLink} onClick={onBack}>
                ← 回首頁
            </button>

            {error && <ErrorBanner message={error} />}
            {topic.removed && (
                <div style={styles.removedBox}>
                    此議題已被撤除{topic.removedReason ? `:${topic.removedReason}` : ''}
                </div>
            )}

            <div style={styles.headerRow}>
                <span style={topic.visibility === 'public' ? styles.tagPublic : styles.tagMembers}>
                    {topic.visibility === 'public' ? '開放投票' : `僅成員可見 · ${orgName || ''}`}
                </span>
                <span style={isEnded ? styles.statusEnded : styles.statusActive}>{isEnded ? '已結束' : '進行中'}</span>
                <ReportButton targetKind="vote" targetId={topic.id} profile={profile} />
                {canModerate && !topic.removed && (
                    <button type="button" style={styles.withdrawBtn} onClick={handleWithdraw} disabled={withdrawing}>
                        {withdrawing ? '撤除中...' : '撤除議題'}
                    </button>
                )}
            </div>

            <h1 style={styles.title}>{topic.title}</h1>
            {topic.description && <p style={styles.description}>{topic.description}</p>}
            <LinkDisplay url={topic.linkUrl} />
            {topic.imageDataUrl && <ImageThumbnailWithLightbox src={topic.imageDataUrl} alt="議題附圖" />}

            <div style={styles.metaRow}>
                <span>發起人:{topic.creatorName}</span>
                <span>發起:{formatDate(topic.startAt)}</span>
                <span>截止:{formatDate(topic.endAt)}</span>
                <span>總投票數:{totalVotes}</span>
            </div>

            {!isEnded && isSingleChoice && (
                <div style={styles.hintBox}>此議題有 {topic.options.length} 個項目,採單選制:請選擇其中一項並送出,完成後即算投票成功。</div>
            )}

            {loading ? (
                <LoadingState label="載入投票資料中..." />
            ) : (
                <div style={styles.optionList}>
                    {topic.options.map((opt) => {
                        const counts = tally[opt.id];
                        const optTotal = counts.agree + counts.oppose;
                        const agreePct = optTotal > 0 ? Math.round((counts.agree / optTotal) * 100) : 0;
                        const singleChoiceTotal = ballots.length;
                        const singleChoicePct = singleChoiceTotal > 0 ? Math.round((optTotal / singleChoiceTotal) * 100) : 0;
                        return (
                            <div key={opt.id} style={styles.optionCard}>
                                <div style={styles.optionTop}>
                                    <label style={styles.optionLabel}>
                                        <input
                                            type="radio"
                                            name="vote-option"
                                            checked={selectedOption === opt.id}
                                            onChange={() => setSelectedOption(opt.id)}
                                            disabled={isEnded || !!myBallot}
                                        />
                                        {opt.label}
                                    </label>
                                    <span style={styles.optionCount}>
                                        {isSingleChoice ? `${optTotal} 票(${singleChoicePct}%)` : `同意 ${counts.agree} · 反對 ${counts.oppose}`}
                                    </span>
                                </div>
                                <div style={styles.barTrack}>
                                    <div
                                        style={{
                                            ...styles.barFillAgree,
                                            width: `${isSingleChoice ? singleChoicePct : agreePct}%`,
                                        }}
                                    />
                                </div>
                            </div>
                        );
                    })}

                    {!isEnded && !myBallot && !isSingleChoice && (
                        <div style={styles.stanceRow}>
                            <span style={styles.stanceLabel}>您的立場:</span>
                            <label style={styles.radioLabel}>
                                <input
                                    type="radio"
                                    checked={selectedStance === 'agree'}
                                    onChange={() => setSelectedStance('agree')}
                                />
                                同意
                            </label>
                            <label style={styles.radioLabel}>
                                <input
                                    type="radio"
                                    checked={selectedStance === 'oppose'}
                                    onChange={() => setSelectedStance('oppose')}
                                />
                                反對
                            </label>
                        </div>
                    )}

                    {!isEnded && !myBallot && topic.requiresRealName && (
                        <div style={styles.realNameBox}>
                            <label style={styles.stanceLabel}>實名或代碼:</label>
                            <input
                                style={styles.realNameInput}
                                value={realNameOrCode}
                                onChange={(e) => setRealNameOrCode(e.target.value)}
                                placeholder="請輸入您的實名或代碼"
                            />
                        </div>
                    )}

                    {isEnded ? (
                        <div style={styles.hintBox}>此議題已結束,無法再投票。</div>
                    ) : myBallot ? (
                        <div style={styles.hintBox}>
                            {isSingleChoice
                                ? `您已選擇「${topic.options.find((o) => o.id === myBallot.optionId)?.label}」,投票完成。`
                                : `您已針對「${topic.options.find((o) => o.id === myBallot.optionId)?.label}」投下${myBallot.stance === 'agree' ? '同意' : '反對'}票。`}
                        </div>
                    ) : (
                        <button type="button" style={styles.primaryBtn} onClick={handleVote} disabled={submitting}>
                            {submitting ? '送出中...' : '送出投票'}
                        </button>
                    )}

                    {myBallot ? (
                        <VoteTrendDashboard
                            ballots={ballots.map((b) => ({ userId: b.userId, stance: b.stance, optionId: b.optionId }))}
                            options={isSingleChoice ? topic.options.map((o) => ({ id: o.id, label: o.label })) : undefined}
                        />
                    ) : (
                        <div style={styles.hintBox}>投票後即可查看即時投票趨勢看板(依年齡/性別/地區/職業分析)。</div>
                    )}
                </div>
            )}
            <AdSlot label="廣告" height={90} />
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '680px', margin: '0 auto' },
    backLink: {
        border: 'none',
        backgroundColor: 'transparent',
        color: '#2563eb',
        fontSize: '13px',
        cursor: 'pointer',
        padding: 0,
        marginBottom: '16px',
    },
    headerRow: { display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' },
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
    statusActive: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#1d4ed8',
        backgroundColor: '#dbeafe',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    statusEnded: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#4b5563',
        backgroundColor: '#f3f4f6',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    title: { fontSize: '20px', fontWeight: 700, color: '#1a1d23', margin: '0 0 8px' },
    description: { fontSize: '13.5px', color: '#4b5563', lineHeight: 1.6, margin: '0 0 12px' },
    metaRow: { display: 'flex', gap: '16px', flexWrap: 'wrap', fontSize: '12.5px', color: '#6b7280', marginBottom: '20px' },
    optionList: { display: 'flex', flexDirection: 'column', gap: '12px' },
    optionCard: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '14px', backgroundColor: '#fff' },
    optionTop: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' },
    optionLabel: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '14px', fontWeight: 600, color: '#1a1d23' },
    optionCount: { fontSize: '12.5px', color: '#6b7280' },
    barTrack: { height: '8px', backgroundColor: '#fee2e2', borderRadius: '4px', overflow: 'hidden' },
    barFillAgree: { height: '100%', backgroundColor: '#22c55e' },
    stanceRow: { display: 'flex', alignItems: 'center', gap: '14px', marginTop: '4px' },
    stanceLabel: { fontSize: '13.5px', fontWeight: 600, color: '#374151' },
    realNameBox: { display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', flexWrap: 'wrap' },
    realNameInput: {
        flex: '1 1 160px',
        minWidth: 0,
        padding: '8px 10px',
        fontSize: '13.5px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#1a1d23',
    },
    radioLabel: { fontSize: '13.5px', color: '#374151', display: 'flex', alignItems: 'center', gap: '5px' },
    hintBox: {
        backgroundColor: '#f9fafb',
        border: '1px solid #e2e4e9',
        color: '#4b5563',
        borderRadius: '6px',
        padding: '12px',
        fontSize: '13px',
    },
    primaryBtn: {
        padding: '12px',
        fontSize: '14px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
    removedBox: {
        backgroundColor: '#fef2f2',
        border: '1px solid #fecaca',
        color: '#b91c1c',
        borderRadius: '6px',
        padding: '10px 12px',
        fontSize: '13px',
        marginBottom: '14px',
    },
    withdrawBtn: {
        padding: '4px 10px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '999px',
        backgroundColor: '#fff',
        color: '#b91c1c',
        cursor: 'pointer',
    },
};
