import React, { useState } from 'react';
import type { Organization, UserProfile } from './types';
import { saveOrganization, describeError } from './storage';
import { EmptyState, ErrorBanner } from './Common';
import { PersonalInfoTab } from './PersonalInfoTab';
import { ModerationTab } from './ModerationTab';
import { ReportReviewTab } from './ReportReviewTab';
import { PostingRulesTab } from './PostingRulesTab';
import { AutoExpireRulesTab } from './AutoExpireRulesTab';
import { AdSlot } from './AdSlot';

interface AdminScreenProps {
    profile: UserProfile;
    organizations: Organization[];
    onBack: () => void;
    onProfileUpdate: (profile: UserProfile) => Promise<void>;
    onOrgsUpdated: () => Promise<void>;
}

export const AdminScreen: React.FC<AdminScreenProps> = ({ profile, organizations, onBack, onProfileUpdate, onOrgsUpdated }) => {
    const [tab, setTab] = useState<'personal' | 'moderation' | 'orgAdmins' | 'reports' | 'rules' | 'expire'>('personal');

    return (
        <div style={styles.page}>
            <div style={styles.headerRow}>
                <h1 style={styles.heading}>系統設置</h1>
                <button type="button" style={styles.secondaryBtn} onClick={onBack}>
                    回首頁
                </button>
            </div>

            <div style={styles.tabRow}>
                <button type="button" style={tab === 'personal' ? styles.tabActive : styles.tab} onClick={() => setTab('personal')}>
                    個人顯示資訊
                </button>
                {profile.isAdmin && (
                    <button type="button" style={tab === 'moderation' ? styles.tabActive : styles.tab} onClick={() => setTab('moderation')}>
                        權限管理
                    </button>
                )}
                {profile.isAdmin && (
                    <button type="button" style={tab === 'orgAdmins' ? styles.tabActive : styles.tab} onClick={() => setTab('orgAdmins')}>
                        組織管理員推派
                    </button>
                )}
                {profile.isAdmin && (
                    <button type="button" style={tab === 'reports' ? styles.tabActive : styles.tab} onClick={() => setTab('reports')}>
                        檢舉審核
                    </button>
                )}
                {profile.isAdmin && (
                    <button type="button" style={tab === 'rules' ? styles.tabActive : styles.tab} onClick={() => setTab('rules')}>
                        版規設定
                    </button>
                )}
                {profile.isAdmin && (
                    <button type="button" style={tab === 'expire' ? styles.tabActive : styles.tab} onClick={() => setTab('expire')}>
                        撤除規則
                    </button>
                )}
            </div>

            {tab === 'personal' && <PersonalInfoTab profile={profile} onProfileUpdate={onProfileUpdate} />}
            {tab === 'moderation' && profile.isAdmin && <ModerationTab />}
            {tab === 'orgAdmins' && profile.isAdmin && (
                <OrgAdminTab organizations={organizations} onOrgsUpdated={onOrgsUpdated} />
            )}
            {tab === 'reports' && profile.isAdmin && <ReportReviewTab />}
            {tab === 'rules' && profile.isAdmin && <PostingRulesTab profile={profile} />}
            {tab === 'expire' && profile.isAdmin && <AutoExpireRulesTab profile={profile} />}
            <AdSlot label="廣告" height={90} />
        </div>
    );
};

const OrgAdminTab: React.FC<{ organizations: Organization[]; onOrgsUpdated: () => Promise<void> }> = ({
    organizations,
    onOrgsUpdated,
}) => {
    const [selectedOrgId, setSelectedOrgId] = useState(organizations[0]?.id || '');
    const [memberId, setMemberId] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);

    const org = organizations.find((o) => o.id === selectedOrgId);

    const handleAssign = async () => {
        if (!org) return;
        if (!memberId.trim()) {
            setError('請輸入成員 ID');
            return;
        }
        setBusy(true);
        setError(null);
        setSuccess(false);
        try {
            const updated: Organization = {
                ...org,
                adminIds: org.adminIds.includes(memberId.trim()) ? org.adminIds : [...org.adminIds, memberId.trim()],
            };
            await saveOrganization(updated);
            await onOrgsUpdated();
            setSuccess(true);
            setMemberId('');
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    if (organizations.length === 0) {
        return (
            <div style={styles.card}>
                <EmptyState title="目前尚無組織可指派管理員" />
            </div>
        );
    }

    return (
        <div style={styles.card}>
            <p style={styles.hint}>組織可推派管理員,協助維持該組織討論區的秩序(刪除違規內容)。</p>
            {error && <ErrorBanner message={error} />}
            {success && <div style={styles.successBox}>已指派為組織管理員</div>}
            <label style={styles.label}>選擇組織</label>
            <select style={styles.input} value={selectedOrgId} onChange={(e) => setSelectedOrgId(e.target.value)}>
                {organizations.map((o) => (
                    <option key={o.id} value={o.id}>
                        {o.name}
                    </option>
                ))}
            </select>
            <label style={styles.label}>成員使用者 ID</label>
            <input style={styles.input} value={memberId} onChange={(e) => setMemberId(e.target.value)} placeholder="u_xxxxxxxx" />
            <button type="button" style={styles.primaryBtn} onClick={handleAssign} disabled={busy}>
                {busy ? '指派中...' : '指派為組織管理員'}
            </button>

            {org && org.adminIds.length > 0 && (
                <>
                    <h3 style={styles.subHeading}>目前管理員</h3>
                    <div style={styles.list}>
                        {org.adminIds.map((id) => (
                            <div key={id} style={styles.listRow}>
                                <span>{id}</span>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '640px', margin: '0 auto' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' },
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
    tabRow: { display: 'flex', gap: '6px', marginBottom: '16px', flexWrap: 'wrap' },
    tab: {
        padding: '7px 13px',
        fontSize: '13px',
        fontWeight: 500,
        border: '1px solid #e2e4e9',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#4b5563',
        cursor: 'pointer',
    },
    tabActive: {
        padding: '7px 13px',
        fontSize: '13px',
        fontWeight: 600,
        border: '1px solid #2563eb',
        borderRadius: '6px',
        backgroundColor: '#eff6ff',
        color: '#2563eb',
        cursor: 'pointer',
    },
    card: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '18px', backgroundColor: '#fff' },
    hint: { fontSize: '12.5px', color: '#6b7280', lineHeight: 1.6, margin: '0 0 14px' },
    label: { display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#374151', margin: '10px 0 5px' },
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
    row: { display: 'flex', gap: '10px' },
    primaryBtn: {
        marginTop: '14px',
        padding: '10px 16px',
        fontSize: '13.5px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
    actionRow: { display: 'flex', gap: '10px', marginTop: '14px' },
    dangerBtn: {
        flex: 1,
        padding: '10px',
        fontSize: '13px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '6px',
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        cursor: 'pointer',
    },
    secondaryBtnFull: {
        flex: 1,
        padding: '10px',
        fontSize: '13px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#374151',
        cursor: 'pointer',
    },
    subHeading: { fontSize: '13.5px', fontWeight: 700, color: '#1a1d23', margin: '20px 0 10px' },
    list: { display: 'flex', flexDirection: 'column', gap: '8px' },
    listRow: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '9px 12px',
        border: '1px solid #e2e4e9',
        borderRadius: '6px',
        fontSize: '13px',
        color: '#374151',
    },
    suspendedTag: {
        fontSize: '11.5px',
        fontWeight: 600,
        color: '#b91c1c',
        backgroundColor: '#fef2f2',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    successBox: {
        backgroundColor: '#f0fdf4',
        color: '#15803d',
        border: '1px solid #bbf7d0',
        borderRadius: '6px',
        padding: '9px 12px',
        fontSize: '13px',
        marginBottom: '12px',
    },
};
