import React, { useEffect, useState } from 'react';
import type { Organization, OrgJoinRequest, OrgThread, UserProfile } from './types';
import {
    listOrgThreads,
    saveOrgThread,
    deleteOrgThread,
    listOrgJoinRequests,
    saveOrgJoinRequest,
    saveOrganization,
    loadProfile,
    saveProfile,
    describeError,
} from './storage';
import { EmptyState, ErrorBanner, LoadingState } from './Common';
import { OrgThreadDetail } from './OrgThreadDetail';
import { AdSlot } from './AdSlot';
import { AttachmentFields } from './AttachmentFields';
import { ReportButton } from './ReportButton';
import { canModerateTopic } from './permissions';
import { RulesAgreementModal } from './RulesAgreementModal';

const MONTH_MS = 30 * 24 * 60 * 60 * 1000;

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

interface OrgDetailScreenProps {
    organization: Organization;
    profile: UserProfile;
    onBack: () => void;
    onOrgsUpdated?: () => Promise<void>;
}

export const OrgDetailScreen: React.FC<OrgDetailScreenProps> = ({ organization, profile, onBack, onOrgsUpdated }) => {
    const [threads, setThreads] = useState<OrgThread[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showCompose, setShowCompose] = useState(false);
    const [newTitle, setNewTitle] = useState('');
    const [newContent, setNewContent] = useState('');
    const [linkUrl, setLinkUrl] = useState('');
    const [imageDataUrl, setImageDataUrl] = useState('');
    const [endDate, setEndDate] = useState(() => {
        const d = new Date(Date.now() + MONTH_MS);
        return d.toISOString().slice(0, 16);
    });
    const [busy, setBusy] = useState(false);
    const [openThreadId, setOpenThreadId] = useState<string | null>(null);
    const [showRules, setShowRules] = useState(false);
    const [joinRequests, setJoinRequests] = useState<OrgJoinRequest[]>([]);
    const [requestBusyId, setRequestBusyId] = useState<string | null>(null);

    const isJoined = (profile.joinedOrgs || []).includes(organization.id);
    const isOrgAdmin = (profile.orgAdminOf || []).includes(organization.id) || !!profile.isAdmin;

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const all = await listOrgThreads(organization.id);
            const now = Date.now();
            setThreads(all.filter((t) => !t.deleted && !t.removed && t.expiresAt > now));
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    const loadJoinRequests = async () => {
        if (organization.joinMode !== 'approval' || !isOrgAdmin) return;
        try {
            const all = await listOrgJoinRequests(organization.id);
            setJoinRequests(all.filter((r) => r.status === 'pending'));
        } catch (e) {
            setError(describeError(e));
        }
    };

    useEffect(() => {
        load();
        loadJoinRequests();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [organization.id]);

    const handleDecideJoinRequest = async (req: OrgJoinRequest, approve: boolean) => {
        setRequestBusyId(req.id);
        setError(null);
        try {
            const updatedReq: OrgJoinRequest = {
                ...req,
                status: approve ? 'approved' : 'rejected',
                decidedAt: Date.now(),
            };
            await saveOrgJoinRequest(updatedReq);
            if (approve) {
                if (!organization.memberIds.includes(req.userId)) {
                    await saveOrganization({ ...organization, memberIds: [...organization.memberIds, req.userId] });
                }
                const applicantProfile = await loadProfile(req.userId);
                if (applicantProfile && !(applicantProfile.joinedOrgs || []).includes(organization.id)) {
                    await saveProfile({
                        ...applicantProfile,
                        joinedOrgs: [...(applicantProfile.joinedOrgs || []), organization.id],
                        updatedAt: Date.now(),
                    });
                }
                await onOrgsUpdated?.();
            }
            setJoinRequests((prev) => prev.filter((r) => r.id !== req.id));
        } catch (e) {
            setError(describeError(e));
        } finally {
            setRequestBusyId(null);
        }
    };

    const validateAndOpenRules = () => {
        if (!newTitle.trim() || !newContent.trim()) {
            setError('請輸入議題與議題內容');
            return;
        }
        if (!endDate) {
            setError('請設定截止日期');
            return;
        }
        const expiresAt = new Date(endDate).getTime();
        if (!(expiresAt > Date.now())) {
            setError('截止日期必須晚於現在');
            return;
        }
        setError(null);
        setShowRules(true);
    };

    const handlePost = async () => {
        const now = Date.now();
        const maxExpiry = now + MONTH_MS;
        let expiresAt = new Date(endDate).getTime();
        if (expiresAt > maxExpiry) expiresAt = maxExpiry;
        setBusy(true);
        setError(null);
        try {
            const thread: OrgThread = {
                id: `thread_${now}_${Math.random().toString(36).slice(2, 8)}`,
                organizationId: organization.id,
                title: newTitle.trim(),
                content: newContent.trim(),
                linkUrl: linkUrl.trim() || undefined,
                imageDataUrl: imageDataUrl || undefined,
                authorId: profile.userId,
                authorName: profile.displayName,
                createdAt: now,
                expiresAt,
            };
            await saveOrgThread(thread);
            setNewTitle('');
            setNewContent('');
            setLinkUrl('');
            setImageDataUrl('');
            setShowCompose(false);
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const handleDelete = async (threadId: string) => {
        setBusy(true);
        try {
            await deleteOrgThread(threadId);
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    if (openThreadId) {
        const thread = threads.find((t) => t.id === openThreadId);
        if (thread) {
            return (
                <OrgThreadDetail
                    thread={thread}
                    profile={profile}
                    canModerate={isOrgAdmin || canModerateTopic(profile, thread.authorId)}
                    onBack={() => setOpenThreadId(null)}
                    onDelete={() => handleDelete(thread.id).then(() => setOpenThreadId(null))}
                />
            );
        }
    }

    return (
        <div style={styles.page}>
            <button type="button" style={styles.backLink} onClick={onBack}>
                ← 回社區組織
            </button>

            <h1 style={styles.heading}>{organization.name}</h1>
            <p style={styles.subheading}>
                {organization.city}
                {organization.district} · 成員 {organization.memberIds.length} 人
                {organization.joinMode === 'approval' && <span style={styles.approvalTag}>需申請</span>}
                {isOrgAdmin && <span style={styles.adminTag}>組織管理員</span>}
            </p>

            {error && <ErrorBanner message={error} />}

            {isOrgAdmin && organization.joinMode === 'approval' && joinRequests.length > 0 && (
                <div style={styles.requestsBox}>
                    <h3 style={styles.requestsTitle}>待審核的加入申請({joinRequests.length})</h3>
                    <div style={styles.requestsList}>
                        {joinRequests.map((req) => (
                            <div key={req.id} style={styles.requestRow}>
                                <span style={styles.requestName}>{req.userName}</span>
                                <div style={styles.requestActions}>
                                    <button
                                        type="button"
                                        style={styles.approveBtn}
                                        onClick={() => handleDecideJoinRequest(req, true)}
                                        disabled={requestBusyId === req.id}
                                    >
                                        核准
                                    </button>
                                    <button
                                        type="button"
                                        style={styles.rejectBtn}
                                        onClick={() => handleDecideJoinRequest(req, false)}
                                        disabled={requestBusyId === req.id}
                                    >
                                        拒絕
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {isJoined ? (
                <button type="button" style={styles.primaryBtnSmall} onClick={() => setShowCompose((v) => !v)}>
                    {showCompose ? '取消' : '+ 發起討論'}
                </button>
            ) : (
                <div style={styles.hintBox}>加入組織後即可發起討論。</div>
            )}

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
                    <input style={styles.input} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
                    <label style={styles.label}>議題內容</label>
                    <textarea
                        style={styles.textarea}
                        rows={4}
                        value={newContent}
                        onChange={(e) => setNewContent(e.target.value)}
                    />
                    <AttachmentFields
                        linkUrl={linkUrl}
                        onLinkChange={setLinkUrl}
                        imageDataUrl={imageDataUrl}
                        onImageChange={setImageDataUrl}
                        onError={setError}
                    />
                    <div style={styles.hintText}>議題最長保留一個月,逾期將自動刪除;違反規定的內容由管理員直接刪除。</div>
                    <div style={styles.hintText}>另外,議題發起超過10日,若參與人數(留言)未達30人,將由系統自動撤除。</div>
                    <button type="button" style={styles.primaryBtn} onClick={validateAndOpenRules} disabled={busy}>
                        {busy ? '發佈中...' : '發佈討論'}
                    </button>
                </div>
            )}
            {showRules && (
                <RulesAgreementModal
                    onAgree={() => {
                        setShowRules(false);
                        handlePost();
                    }}
                    onCancel={() => setShowRules(false)}
                />
            )}

            {loading ? (
                <LoadingState />
            ) : threads.length === 0 ? (
                <EmptyState title="尚無討論議題" />
            ) : (
                <div style={styles.list}>
                    {threads.map((t) => (
                        <div key={t.id} style={styles.card}>
                            <div onClick={() => setOpenThreadId(t.id)} style={styles.cardClickable}>
                                <div style={styles.cardTitle}>{t.title}</div>
                                <div style={styles.cardMeta}>
                                    {t.authorName} · {formatDate(t.createdAt)} · 將於{' '}
                                    {formatDate(t.expiresAt)} 自動刪除
                                </div>
                            </div>
                            <ReportButton targetKind="orgThread" targetId={t.id} profile={profile} />
                            {(isOrgAdmin || canModerateTopic(profile, t.authorId)) && (
                                <button type="button" style={styles.deleteBtn} onClick={() => handleDelete(t.id)}>
                                    刪除
                                </button>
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
    page: { padding: '28px 24px 60px', maxWidth: '720px', margin: '0 auto' },
    backLink: { border: 'none', backgroundColor: 'transparent', color: '#2563eb', fontSize: '13px', cursor: 'pointer', padding: 0, marginBottom: '14px' },
    heading: { fontSize: '19px', fontWeight: 700, color: '#1a1d23', margin: '0 0 4px' },
    subheading: { fontSize: '13px', color: '#6b7280', margin: '0 0 16px', display: 'flex', alignItems: 'center', gap: '8px' },
    adminTag: {
        fontSize: '11px',
        fontWeight: 600,
        color: '#1d4ed8',
        backgroundColor: '#dbeafe',
        borderRadius: '4px',
        padding: '2px 7px',
    },
    approvalTag: {
        fontSize: '11px',
        fontWeight: 600,
        color: '#b45309',
        backgroundColor: '#fef3c7',
        borderRadius: '4px',
        padding: '2px 7px',
    },
    requestsBox: {
        border: '1px solid #fde68a',
        backgroundColor: '#fffbeb',
        borderRadius: '8px',
        padding: '12px 14px',
        marginBottom: '16px',
    },
    requestsTitle: { fontSize: '13.5px', fontWeight: 700, color: '#92400e', margin: '0 0 10px' },
    requestsList: { display: 'flex', flexDirection: 'column', gap: '8px' },
    requestRow: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
        border: '1px solid #e2e4e9',
        borderRadius: '6px',
        padding: '8px 12px',
    },
    requestName: { fontSize: '13px', fontWeight: 600, color: '#1a1d23' },
    requestActions: { display: 'flex', gap: '6px' },
    approveBtn: {
        padding: '5px 12px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #22c55e',
        borderRadius: '6px',
        backgroundColor: '#f0fdf4',
        color: '#15803d',
        cursor: 'pointer',
    },
    rejectBtn: {
        padding: '5px 12px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '6px',
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        cursor: 'pointer',
    },
    hintBox: {
        backgroundColor: '#fffbeb',
        border: '1px solid #fde68a',
        color: '#92400e',
        borderRadius: '6px',
        padding: '10px 12px',
        fontSize: '13px',
        marginBottom: '12px',
    },
    hintText: { fontSize: '12px', color: '#9ca3af', margin: '8px 0' },
    primaryBtnSmall: {
        padding: '8px 14px',
        fontSize: '13px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
        marginBottom: '14px',
    },
    composeBox: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '14px', backgroundColor: '#f9fafb', marginTop: '14px', marginBottom: '16px' },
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
    list: { display: 'flex', flexDirection: 'column', gap: '10px' },
    card: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '14px 16px',
        borderRadius: '8px',
        border: '1px solid #e2e4e9',
        backgroundColor: '#fff',
        gap: '10px',
    },
    cardClickable: { flex: 1, cursor: 'pointer' },
    cardTitle: { fontSize: '14.5px', fontWeight: 600, color: '#1a1d23' },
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
};
