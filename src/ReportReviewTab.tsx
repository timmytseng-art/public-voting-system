import React, { useEffect, useState } from 'react';
import type { Report, ReportTargetKind, VoteTopic, ChatterTopic, OrgThread } from './types';
import {
    listAllReports,
    listVoteTopics,
    saveVoteTopic,
    listChatterTopics,
    saveChatterTopic,
    listOrgThreads,
    saveOrgThread,
    describeError,
} from './storage';
import { EmptyState, ErrorBanner, LoadingState } from './Common';

const REPORT_THRESHOLD = 10;

type TargetInfo = { kind: ReportTargetKind; id: string; title: string; reportCount: number; removed: boolean };

// 系統管理員檢視頁:列出「檢舉人數 > 10」且尚未處理(未撤除)的議題
// (發起投票 / 七嘴八舌 / 社區組織討論),可直接在此撤除。這不是自動撤除
// 流程 —— 累積超過10人檢舉只會「浮上」這個審核清單,仍需要管理員手動
// 按下撤除才會真正下架,符合「由系統管理員撤除」的規則。
export const ReportReviewTab: React.FC = () => {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [items, setItems] = useState<TargetInfo[]>([]);
    const [busyId, setBusyId] = useState<string | null>(null);

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const [reports, votes, chatters, orgThreads] = await Promise.all([
                listAllReports(),
                listVoteTopics(),
                listChatterTopics(),
                listOrgThreads(),
            ]);

            const countsByTarget = new Map<string, number>();
            for (const r of reports) {
                const key = `${r.targetKind}:${r.targetId}`;
                countsByTarget.set(key, (countsByTarget.get(key) || 0) + 1);
            }

            const titleLookup: Record<ReportTargetKind, Map<string, { title: string; removed: boolean }>> = {
                vote: new Map(votes.map((t: VoteTopic) => [t.id, { title: t.title, removed: !!t.removed }])),
                chatter: new Map(chatters.map((t: ChatterTopic) => [t.id, { title: t.title, removed: !!t.removed }])),
                orgThread: new Map(orgThreads.map((t: OrgThread) => [t.id, { title: t.title, removed: !!t.removed || !!t.deleted }])),
            };

            const result: TargetInfo[] = [];
            for (const [key, count] of countsByTarget.entries()) {
                if (count <= REPORT_THRESHOLD) continue;
                const [kind, id] = key.split(':') as [ReportTargetKind, string];
                const info = titleLookup[kind].get(id);
                if (!info) continue; // target no longer exists
                result.push({ kind, id, title: info.title, reportCount: count, removed: info.removed });
            }
            result.sort((a, b) => b.reportCount - a.reportCount);
            setItems(result);
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleRemove = async (item: TargetInfo) => {
        setBusyId(`${item.kind}:${item.id}`);
        setError(null);
        try {
            if (item.kind === 'vote') {
                const topics = await listVoteTopics();
                const t = topics.find((x) => x.id === item.id);
                if (t) await saveVoteTopic({ ...t, removed: true, removedReason: '經多人檢舉,系統管理員已撤除此議題。' });
            } else if (item.kind === 'chatter') {
                const topics = await listChatterTopics();
                const t = topics.find((x) => x.id === item.id);
                if (t) await saveChatterTopic({ ...t, removed: true, removedReason: '經多人檢舉,系統管理員已撤除此議題。' });
            } else {
                const threads = await listOrgThreads();
                const t = threads.find((x) => x.id === item.id);
                if (t) await saveOrgThread({ ...t, removed: true, removedReason: '經多人檢舉,系統管理員已撤除此議題。' });
            }
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusyId(null);
        }
    };

    const kindLabel = (kind: ReportTargetKind) => (kind === 'vote' ? '發起投票' : kind === 'chatter' ? '七嘴八舌' : '社區組織討論');

    return (
        <div style={styles.card}>
            <p style={styles.hint}>
                累積超過 10 人檢舉的議題會出現在這裡,由系統管理員審核是否撤除;未滿 10 人檢舉的項目不會顯示。
            </p>
            {error && <ErrorBanner message={error} />}
            {loading ? (
                <LoadingState />
            ) : items.length === 0 ? (
                <EmptyState title="目前沒有需要審核的檢舉案件" />
            ) : (
                <div style={styles.list}>
                    {items.map((item) => (
                        <div key={`${item.kind}:${item.id}`} style={styles.row}>
                            <div style={styles.rowInfo}>
                                <span style={styles.kindTag}>{kindLabel(item.kind)}</span>
                                <span style={styles.rowTitle}>{item.title}</span>
                                <span style={styles.reportTag}>{item.reportCount} 人檢舉</span>
                                {item.removed && <span style={styles.removedTag}>已撤除</span>}
                            </div>
                            {!item.removed && (
                                <button
                                    type="button"
                                    style={styles.removeBtn}
                                    onClick={() => handleRemove(item)}
                                    disabled={busyId === `${item.kind}:${item.id}`}
                                >
                                    {busyId === `${item.kind}:${item.id}` ? '處理中...' : '撤除議題'}
                                </button>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    card: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '18px', backgroundColor: '#fff' },
    hint: { fontSize: '12.5px', color: '#6b7280', lineHeight: 1.6, margin: '0 0 14px' },
    list: { display: 'flex', flexDirection: 'column', gap: '10px' },
    row: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 12px',
        border: '1px solid #e2e4e9',
        borderRadius: '6px',
        flexWrap: 'wrap',
        gap: '8px',
    },
    rowInfo: { display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' },
    kindTag: {
        fontSize: '11px',
        fontWeight: 600,
        color: '#1d4ed8',
        backgroundColor: '#dbeafe',
        borderRadius: '4px',
        padding: '2px 7px',
    },
    rowTitle: { fontSize: '13.5px', fontWeight: 600, color: '#1a1d23' },
    reportTag: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#b91c1c',
        backgroundColor: '#fef2f2',
        borderRadius: '4px',
        padding: '2px 7px',
    },
    removedTag: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#4b5563',
        backgroundColor: '#f3f4f6',
        borderRadius: '4px',
        padding: '2px 7px',
    },
    removeBtn: {
        flexShrink: 0,
        padding: '7px 14px',
        fontSize: '12.5px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '6px',
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        cursor: 'pointer',
    },
};
