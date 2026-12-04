import React, { useEffect, useState } from 'react';
import type { ChatterBallot, ChatterReply, ChatterTopic, UserProfile } from './types';
import {
    listChatterReplies,
    saveChatterReply,
    saveChatterTopic,
    deleteChatterReply,
    getUserChatterBallot,
    listChatterBallotsForTopic,
    saveChatterBallot,
    describeError,
} from './storage';
import { isCurrentlyRestricted, canModerateTopic } from './permissions';
import { ErrorBanner } from './Common';
import { ChatterReplyList, ThumbIcon } from './ChatterReplyList';
import { LinkDisplay } from './LinkDisplay';
import { AdSlot } from './AdSlot';
import { ReportButton } from './ReportButton';
import { VoteTrendDashboard } from './VoteTrendDashboard';

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

interface ChatterDetailScreenProps {
    topic: ChatterTopic;
    profile: UserProfile;
    onBack: () => void;
    onTopicUpdated: (topic: ChatterTopic) => void;
}

export const ChatterDetailScreen: React.FC<ChatterDetailScreenProps> = ({ topic, profile, onBack, onTopicUpdated }) => {
    const [replies, setReplies] = useState<ChatterReply[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [content, setContent] = useState('');
    const [busy, setBusy] = useState(false);
    const [ballots, setBallots] = useState<ChatterBallot[]>([]);
    const [myBallot, setMyBallot] = useState<ChatterBallot | null>(null);
    const [selectedStance, setSelectedStance] = useState<'agree' | 'oppose'>('agree');
    const [votingBusy, setVotingBusy] = useState(false);
    const [withdrawing, setWithdrawing] = useState(false);

    const isEnded = topic.endAt <= Date.now();

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            setReplies(await listChatterReplies(topic.id));
            const [allBallots, mine] = await Promise.all([
                listChatterBallotsForTopic(topic.id),
                getUserChatterBallot(topic.id, profile.userId),
            ]);
            setBallots(allBallots);
            setMyBallot(mine);
            if (mine) setSelectedStance(mine.stance);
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

    const addParticipant = async () => {
        if (topic.participantIds.includes(profile.userId)) return;
        const updated: ChatterTopic = { ...topic, participantIds: [...topic.participantIds, profile.userId] };
        await saveChatterTopic(updated);
        onTopicUpdated(updated);
    };

    const handleReactTopic = async (kind: 'like' | 'dislike') => {
        if (isCurrentlyRestricted(profile)) {
            setError('您目前僅能觀看,無法進行此操作。');
            return;
        }
        const uid = profile.userId;
        let likes = (topic.likes || []).filter((id) => id !== uid);
        let dislikes = (topic.dislikes || []).filter((id) => id !== uid);
        const alreadyLiked = (topic.likes || []).includes(uid);
        const alreadyDisliked = (topic.dislikes || []).includes(uid);
        if (kind === 'like' && !alreadyLiked) likes = [...likes, uid];
        if (kind === 'dislike' && !alreadyDisliked) dislikes = [...dislikes, uid];
        const updated: ChatterTopic = { ...topic, likes, dislikes };
        try {
            await saveChatterTopic(updated);
            onTopicUpdated(updated);
        } catch (e) {
            setError(describeError(e));
        }
    };

    const handleReply = async () => {
        if (isCurrentlyRestricted(profile)) {
            setError('您目前僅能觀看,無法回覆。');
            return;
        }
        if (!content.trim() || isEnded) return;
        setBusy(true);
        setError(null);
        try {
            const reply: ChatterReply = {
                id: `creply_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                topicId: topic.id,
                authorId: profile.userId,
                authorName: profile.displayName,
                content: content.trim(),
                createdAt: Date.now(),
                likes: [],
                dislikes: [],
            };
            await saveChatterReply(reply);
            await addParticipant();
            setContent('');
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const handleReact = async (reply: ChatterReply, kind: 'like' | 'dislike') => {
        if (isCurrentlyRestricted(profile)) {
            setError('您目前僅能觀看,無法進行此操作。');
            return;
        }
        const uid = profile.userId;
        let likes = reply.likes.filter((id) => id !== uid);
        let dislikes = reply.dislikes.filter((id) => id !== uid);
        const alreadyLiked = reply.likes.includes(uid);
        const alreadyDisliked = reply.dislikes.includes(uid);
        if (kind === 'like' && !alreadyLiked) likes = [...likes, uid];
        if (kind === 'dislike' && !alreadyDisliked) dislikes = [...dislikes, uid];
        const updated: ChatterReply = { ...reply, likes, dislikes };
        try {
            await saveChatterReply(updated);
            setReplies((prev) => prev.map((r) => (r.id === reply.id ? updated : r)));
        } catch (e) {
            setError(describeError(e));
        }
    };

    const canModerate = canModerateTopic(profile, topic.authorId);

    const handleWithdraw = async () => {
        if (!window.confirm('確定要撤除這個議題嗎?撤除後所有人都看不到此議題。')) return;
        setWithdrawing(true);
        setError(null);
        try {
            const updated: ChatterTopic = { ...topic, removed: true, removedReason: '發起人已撤除此議題。' };
            await saveChatterTopic(updated);
            onTopicUpdated(updated);
        } catch (e) {
            setError(describeError(e));
        } finally {
            setWithdrawing(false);
        }
    };

    const handleDeleteReply = async (replyId: string) => {
        try {
            await deleteChatterReply(replyId);
            await load();
        } catch (e) {
            setError(describeError(e));
        }
    };

    const handleVote = async () => {
        if (isCurrentlyRestricted(profile) || isEnded || myBallot) return;
        setVotingBusy(true);
        setError(null);
        try {
            const ballot: ChatterBallot = {
                id: `${topic.id}:${profile.userId}`,
                topicId: topic.id,
                userId: profile.userId,
                stance: selectedStance,
                createdAt: Date.now(),
            };
            await saveChatterBallot(ballot);
            await addParticipant();
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setVotingBusy(false);
        }
    };

    const agreeCount = ballots.filter((b) => b.stance === 'agree').length;
    const opposeCount = ballots.filter((b) => b.stance === 'oppose').length;
    const totalVotes = ballots.length;
    const agreePct = totalVotes > 0 ? Math.round((agreeCount / totalVotes) * 100) : 0;

    return (
        <div style={styles.page}>
            <button type="button" style={styles.backLink} onClick={onBack}>
                ← 返回議題列表
            </button>

            {error && <ErrorBanner message={error} />}

            {topic.removed && (
                <div style={styles.removedBox}>
                    此議題已被撤除{topic.removedReason ? `:${topic.removedReason}` : ''}
                </div>
            )}

            <div style={styles.headerRow}>
                <span style={styles.categoryTag}>{topic.category}</span>
                <span style={isEnded ? styles.statusEnded : styles.statusActive}>{isEnded ? '已結束' : '進行中'}</span>
                <span style={styles.endDateTag}>結束日期:{formatDate(topic.endAt)}</span>
                <ReportButton targetKind="chatter" targetId={topic.id} profile={profile} />
                {canModerate && !topic.removed && (
                    <button type="button" style={styles.withdrawBtn} onClick={handleWithdraw} disabled={withdrawing}>
                        {withdrawing ? '撤除中...' : '撤除議題'}
                    </button>
                )}
            </div>

            <h1 style={styles.title}>{topic.title}</h1>
            <div style={styles.publishCard}>
                <div style={styles.publishRow}>
                    <span style={styles.publishLabel}>發起人</span>
                    <span style={styles.publishValue}>{topic.authorName}</span>
                </div>
                <div style={styles.publishRow}>
                    <span style={styles.publishLabel}>發佈日期</span>
                    <span style={styles.publishValue}>{formatDate(topic.createdAt)}</span>
                </div>
                <div style={styles.publishRow}>
                    <span style={styles.publishLabel}>議題</span>
                    <span style={styles.publishValue}>{topic.title}</span>
                </div>
                <div style={styles.publishRow}>
                    <span style={styles.publishLabel}>參與人數</span>
                    <span style={styles.publishValue}>{topic.participantIds.length} 人</span>
                </div>
                <div style={styles.publishRow}>
                    <span style={styles.publishLabel}>回覆</span>
                    <span style={styles.publishValue}>{replies.length} 則</span>
                </div>
                <div style={styles.publishContentBlock}>
                    <span style={styles.publishLabel}>議題內容</span>
                    <p style={styles.content}>{topic.content}</p>
                    <LinkDisplay url={topic.linkUrl} />
                    <div style={styles.reactRow}>
                        <button
                            type="button"
                            style={(topic.likes || []).includes(profile.userId) ? styles.reactBtnActiveUp : styles.reactBtn}
                            onClick={() => handleReactTopic('like')}
                        >
                            <ThumbIcon up /> {(topic.likes || []).length}
                        </button>
                        <button
                            type="button"
                            style={(topic.dislikes || []).includes(profile.userId) ? styles.reactBtnActiveDown : styles.reactBtn}
                            onClick={() => handleReactTopic('dislike')}
                        >
                            <ThumbIcon up={false} /> {(topic.dislikes || []).length}
                        </button>
                    </div>
                </div>
            </div>

            <div style={styles.voteCard}>
                <div style={styles.voteTitleRow}>
                    <span style={styles.voteTitle}>同意 / 反對投票</span>
                    <span style={styles.voteCount}>同意{agreeCount}/反對{opposeCount}</span>
                </div>
                <div style={styles.barTrack}>
                    <div style={{ ...styles.barFillAgree, width: `${agreePct}%` }} />
                </div>
                {isEnded ? (
                    <div style={styles.hintBox}>此議題已結束,無法再投票。</div>
                ) : myBallot ? (
                    <div style={styles.hintBox}>您已投下{myBallot.stance === 'agree' ? '同意' : '反對'}票。</div>
                ) : isCurrentlyRestricted(profile) ? (
                    <div style={styles.hintBox}>您目前僅能觀看,無法投票。</div>
                ) : (
                    <>
                        <div style={styles.stanceRow}>
                            <label style={styles.radioLabel}>
                                <input type="radio" checked={selectedStance === 'agree'} onChange={() => setSelectedStance('agree')} />
                                同意
                            </label>
                            <label style={styles.radioLabel}>
                                <input type="radio" checked={selectedStance === 'oppose'} onChange={() => setSelectedStance('oppose')} />
                                反對
                            </label>
                        </div>
                        <button type="button" style={styles.primaryBtnVote} onClick={handleVote} disabled={votingBusy}>
                            {votingBusy ? '送出中...' : '送出投票'}
                        </button>
                    </>
                )}

                {myBallot ? (
                    <VoteTrendDashboard ballots={ballots.map((b) => ({ userId: b.userId, stance: b.stance }))} />
                ) : (
                    !isEnded && <div style={styles.hintBox}>投票後即可查看即時投票趨勢看板(依年齡/性別/地區/職業分析)。</div>
                )}
            </div>

            <h2 style={styles.subHeading}>
                回覆內容 <span style={styles.replyCount}>({replies.length})</span>
            </h2>

            <ChatterReplyList
                replies={replies}
                loading={loading}
                currentUserId={profile.userId}
                onReact={handleReact}
                onDelete={canModerate ? handleDeleteReply : undefined}
            />

            {!isCurrentlyRestricted(profile) && !isEnded && (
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
            {isEnded && <div style={styles.hintBox}>此議題已結束,無法再回覆。</div>}
            <AdSlot label="廣告" height={90} />
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '700px', margin: '0 auto' },
    backLink: { border: 'none', backgroundColor: 'transparent', color: '#2563eb', fontSize: '13px', cursor: 'pointer', padding: 0, marginBottom: '14px' },
    headerRow: { display: 'flex', gap: '8px', marginBottom: '10px' },
    categoryTag: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#1d4ed8',
        backgroundColor: '#dbeafe',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    statusActive: { fontSize: '11.5px', fontWeight: 600, color: '#15803d', backgroundColor: '#dcfce7', borderRadius: '4px', padding: '2px 8px' },
    statusEnded: { fontSize: '11.5px', fontWeight: 600, color: '#4b5563', backgroundColor: '#f3f4f6', borderRadius: '4px', padding: '2px 8px' },
    endDateTag: { fontSize: '11.5px', color: '#6b7280', padding: '2px 0' },
    title: { fontSize: '19px', fontWeight: 700, color: '#1a1d23', margin: '0 0 12px' },
    publishCard: {
        border: '1px solid #e2e4e9',
        borderRadius: '8px',
        backgroundColor: '#f9fafb',
        padding: '4px 14px',
        marginBottom: '14px',
    },
    publishRow: {
        display: 'flex',
        justifyContent: 'space-between',
        padding: '8px 0',
        borderBottom: '1px solid #e9eaed',
        fontSize: '13px',
    },
    publishLabel: { color: '#6b7280', fontWeight: 500 },
    publishValue: { color: '#1a1d23', fontWeight: 600, textAlign: 'right' },
    publishContentBlock: { padding: '10px 0 12px', borderTop: '1px solid #e9eaed' },
    content: { fontSize: '14px', color: '#374151', lineHeight: 1.7, margin: '6px 0 10px' },
    subHeading: { fontSize: '15px', fontWeight: 700, color: '#1a1d23', margin: '18px 0 10px' },
    replyCount: { fontSize: '13px', fontWeight: 400, color: '#9ca3af' },
    reactRow: { display: 'flex', gap: '8px' },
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
    },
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
    },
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
    },
    composeBox: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '14px', backgroundColor: '#f9fafb', marginTop: '18px' },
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
    hintBox: {
        marginTop: '16px',
        backgroundColor: '#f9fafb',
        border: '1px solid #e2e4e9',
        color: '#4b5563',
        borderRadius: '6px',
        padding: '12px',
        fontSize: '13px',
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
    voteCard: {
        border: '1px solid #e2e4e9',
        borderRadius: '8px',
        backgroundColor: '#fff',
        padding: '14px',
        marginBottom: '18px',
    },
    voteTitleRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', flexWrap: 'wrap', gap: '6px' },
    voteTitle: { fontSize: '14px', fontWeight: 700, color: '#1a1d23' },
    voteCount: { fontSize: '12.5px', color: '#6b7280' },
    barTrack: { height: '8px', backgroundColor: '#fee2e2', borderRadius: '4px', overflow: 'hidden', marginBottom: '10px' },
    barFillAgree: { height: '100%', backgroundColor: '#22c55e' },
    stanceRow: { display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '10px' },
    radioLabel: { fontSize: '13.5px', color: '#374151', display: 'flex', alignItems: 'center', gap: '5px' },
    primaryBtnVote: {
        padding: '9px 16px',
        fontSize: '13.5px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
};
