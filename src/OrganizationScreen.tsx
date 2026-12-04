import React, { useEffect, useState } from 'react';
import type { Organization, OrgJoinRequest, UserProfile } from './types';
import { EmptyState } from './Common';
import { isCurrentlyRestricted } from './permissions';
import { AdSlot } from './AdSlot';
import { getOrgJoinRequest, saveOrgJoinRequest, describeError } from './storage';

const CITY_OPTIONS = ['台北市', '新北市', '桃園市', '台中市', '台南市', '高雄市', '其他縣市'];
const DISTRICTS: Record<string, string[]> = {
    台北市: ['中正區', '大安區', '信義區', '松山區', '士林區', '內湖區', '文山區', '萬華區', '中山區', '北投區', '南港區', '大同區'],
    新北市: ['板橋區', '三重區', '中和區', '永和區', '新莊區', '新店區', '土城區', '蘆洲區', '樹林區', '汐止區'],
    桃園市: ['桃園區', '中壢區', '八德區', '楊梅區', '蘆竹區', '大溪區'],
    台中市: ['西屯區', '北屯區', '南屯區', '中區', '東區', '西區', '南區', '北區', '豐原區'],
    台南市: ['中西區', '東區', '南區', '北區', '安平區', '安南區', '永康區'],
    高雄市: ['苓雅區', '前金區', '新興區', '三民區', '左營區', '鳳山區', '前鎮區'],
    其他縣市: ['不限'],
};

interface OrganizationScreenProps {
    profile: UserProfile;
    organizations: Organization[];
    onCreate: (name: string, city: string, district: string, joinMode: 'open' | 'approval') => Promise<void>;
    onJoin: (orgId: string) => Promise<void>;
    onOpen: (orgId: string) => void;
    onBack: () => void;
}

export const OrganizationScreen: React.FC<OrganizationScreenProps> = ({
    profile,
    organizations,
    onCreate,
    onJoin,
    onOpen,
    onBack,
}) => {
    const [filterCity, setFilterCity] = useState('全部');
    const [searchKeyword, setSearchKeyword] = useState('');
    const [showCreate, setShowCreate] = useState(false);
    const [newName, setNewName] = useState('');
    const [newCity, setNewCity] = useState(CITY_OPTIONS[0]);
    const [newDistrict, setNewDistrict] = useState(DISTRICTS[CITY_OPTIONS[0]][0]);
    const [newJoinMode, setNewJoinMode] = useState<'open' | 'approval'>('open');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // organizationId -> this user's current join request status, for
    // 'approval'-mode orgs. Loaded once per organizations list so the
    // button can show "申請中" / "已拒絕,重新申請" instead of just
    // "申請加入" after a request has already been filed.
    const [myRequests, setMyRequests] = useState<Map<string, OrgJoinRequest>>(new Map());

    const filtered = organizations.filter((o) => {
        if (filterCity !== '全部' && o.city !== filterCity) return false;
        if (searchKeyword.trim() && !o.name.toLowerCase().includes(searchKeyword.trim().toLowerCase())) return false;
        return true;
    });
    const myOrgIds = new Set(profile.joinedOrgs || []);

    const restricted = isCurrentlyRestricted(profile);

    useEffect(() => {
        (async () => {
            const approvalOrgs = organizations.filter((o) => o.joinMode === 'approval' && !myOrgIds.has(o.id));
            if (approvalOrgs.length === 0) return;
            try {
                const entries = await Promise.all(
                    approvalOrgs.map(async (o) => [o.id, await getOrgJoinRequest(o.id, profile.userId)] as const)
                );
                const next = new Map<string, OrgJoinRequest>();
                for (const [orgId, req] of entries) {
                    if (req) next.set(orgId, req);
                }
                setMyRequests(next);
            } catch {
                // best-effort — if this fails, buttons just fall back to "申請加入"
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [organizations.length, profile.userId]);

    const handleCreate = async () => {
        if (restricted) {
            setError('您目前處於限制期間,無法建立組織。');
            return;
        }
        const trimmedName = newName.trim();
        if (!trimmedName) {
            setError('請輸入組織名稱');
            return;
        }
        // 組織名稱不可與現有組織完全重複(不分大小寫、去除頭尾空白後比對),
        // 避免同名組織混淆成員與管理歸屬。
        const nameTaken = organizations.some((o) => o.name.trim().toLowerCase() === trimmedName.toLowerCase());
        if (nameTaken) {
            setError('已有相同名稱的組織,請改用其他名稱。');
            return;
        }
        setError(null);
        setBusy(true);
        try {
            await onCreate(trimmedName, newCity, newDistrict, newJoinMode);
            setNewName('');
            setShowCreate(false);
        } finally {
            setBusy(false);
        }
    };

    const handleJoin = async (org: Organization) => {
        if (restricted) {
            setError('您目前處於限制期間,無法加入組織。');
            return;
        }
        if (org.joinMode === 'approval') {
            setError(null);
            setBusy(true);
            try {
                const req: OrgJoinRequest = {
                    id: `${org.id}:${profile.userId}`,
                    organizationId: org.id,
                    userId: profile.userId,
                    userName: profile.displayName,
                    status: 'pending',
                    createdAt: Date.now(),
                };
                await saveOrgJoinRequest(req);
                setMyRequests((prev) => new Map(prev).set(org.id, req));
            } catch (e) {
                setError(describeError(e));
            } finally {
                setBusy(false);
            }
            return;
        }
        await onJoin(org.id);
    };

    return (
        <div style={styles.page}>
            <div style={styles.headerRow}>
                <h1 style={styles.heading}>社區組織</h1>
                <button type="button" style={styles.secondaryBtn} onClick={onBack}>
                    回首頁
                </button>
            </div>

            {restricted && (
                <div style={styles.hintBox}>您目前處於限制期間,無法建立或加入組織。</div>
            )}
            {error && <div style={styles.errorBox}>{error}</div>}

            <div style={styles.filterRow}>
                <div style={styles.filterLeftGroup}>
                    <select style={styles.select} value={filterCity} onChange={(e) => setFilterCity(e.target.value)}>
                        <option value="全部">全部縣市</option>
                        {CITY_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </select>
                    <input
                        style={styles.searchInput}
                        value={searchKeyword}
                        onChange={(e) => setSearchKeyword(e.target.value)}
                        placeholder="搜尋"
                    />
                </div>
                {!restricted && (
                    <button type="button" style={styles.primaryBtnSmall} onClick={() => setShowCreate((v) => !v)}>
                        {showCreate ? '取消' : '+ 建立組織'}
                    </button>
                )}
            </div>

            {showCreate && (
                <div style={styles.createBox}>
                    <label style={styles.label}>組織名稱</label>
                    <input style={styles.input} value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="例如:幸福社區自治會" />
                    <div style={styles.row}>
                        <div style={{ flex: 1 }}>
                            <label style={styles.label}>縣市</label>
                            <select
                                style={styles.input}
                                value={newCity}
                                onChange={(e) => {
                                    setNewCity(e.target.value);
                                    setNewDistrict(DISTRICTS[e.target.value][0]);
                                }}
                            >
                                {CITY_OPTIONS.map((c) => (
                                    <option key={c} value={c}>
                                        {c}
                                    </option>
                                ))}
                            </select>
                        </div>
                        <div style={{ flex: 1 }}>
                            <label style={styles.label}>區</label>
                            <select style={styles.input} value={newDistrict} onChange={(e) => setNewDistrict(e.target.value)}>
                                {DISTRICTS[newCity].map((d) => (
                                    <option key={d} value={d}>
                                        {d}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                    <label style={styles.label}>加入方式</label>
                    <div style={styles.radioRow}>
                        <label style={styles.radioLabel}>
                            <input type="radio" checked={newJoinMode === 'open'} onChange={() => setNewJoinMode('open')} />
                            開放(任何人可直接加入)
                        </label>
                        <label style={styles.radioLabel}>
                            <input type="radio" checked={newJoinMode === 'approval'} onChange={() => setNewJoinMode('approval')} />
                            需申請(由建立者審核通過才能加入)
                        </label>
                    </div>
                    <button type="button" style={styles.primaryBtn} onClick={handleCreate} disabled={busy}>
                        {busy ? '建立中...' : '建立組織'}
                    </button>
                </div>
            )}

            {filtered.length === 0 ? (
                <EmptyState title="此篩選條件下尚無組織" hint="您可以建立新的組織" />
            ) : (
                <div style={styles.list}>
                    {filtered.map((org) => {
                        const joined = myOrgIds.has(org.id);
                        const myRequest = myRequests.get(org.id);
                        const canClickIn = joined; // 未核准的 approval 組織不能進入查看內容
                        return (
                            <div key={org.id} style={styles.card}>
                                <div
                                    onClick={canClickIn ? () => onOpen(org.id) : undefined}
                                    style={canClickIn ? styles.cardClickable : styles.cardNonClickable}
                                >
                                    <div style={styles.cardTitleRow}>
                                        <div style={styles.cardTitle}>{org.name}</div>
                                        {org.joinMode === 'approval' && <span style={styles.approvalTag}>需申請</span>}
                                    </div>
                                    <div style={styles.cardMeta}>
                                        {org.city}
                                        {org.district} · 成員 {org.memberIds.length} 人
                                    </div>
                                </div>
                                {joined ? (
                                    <span style={styles.joinedTag}>已加入</span>
                                ) : org.joinMode === 'approval' && myRequest?.status === 'pending' ? (
                                    <span style={styles.pendingTag}>申請審核中</span>
                                ) : org.joinMode === 'approval' && myRequest?.status === 'rejected' ? (
                                    <button type="button" style={styles.joinBtn} onClick={() => handleJoin(org)} disabled={restricted || busy}>
                                        已拒絕,重新申請
                                    </button>
                                ) : (
                                    <button type="button" style={styles.joinBtn} onClick={() => handleJoin(org)} disabled={restricted || busy}>
                                        {org.joinMode === 'approval' ? '申請加入' : '加入組織'}
                                    </button>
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
    page: { padding: '28px 24px 60px', maxWidth: '760px', margin: '0 auto' },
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
    // 整列不換行:左側「縣市+搜尋」這組會在空間不足時自行縮小,
    // 「建立組織」button 永遠固定在最右側,不會被擠到下一行。
    filterRow: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '8px',
        marginBottom: '14px',
        flexWrap: 'nowrap',
    },
    filterLeftGroup: {
        display: 'flex',
        gap: '8px',
        flex: '1 1 auto',
        minWidth: 0, // allows children to shrink below their content size instead of overflowing
    },
    select: {
        flex: '0 1 auto',
        minWidth: 0,
        padding: '8px 10px',
        fontSize: '13px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
    },
    searchInput: {
        flex: '1 1 auto',
        minWidth: 0, // critical: without this an <input> refuses to shrink and overflows the row
        width: 0, // pairs with flex-basis so it starts from "as small as possible" rather than its default intrinsic width
        padding: '8px 10px',
        fontSize: '13px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#1a1d23',
    },
    primaryBtnSmall: {
        flexShrink: 0,
        whiteSpace: 'nowrap',
        padding: '8px 14px',
        fontSize: '13px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
    createBox: {
        border: '1px solid #e2e4e9',
        borderRadius: '8px',
        padding: '16px',
        backgroundColor: '#f9fafb',
        marginBottom: '16px',
    },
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
        marginTop: '12px',
        padding: '10px 16px',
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
    cardNonClickable: { flex: 1 },
    cardTitleRow: { display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' },
    cardTitle: { fontSize: '14.5px', fontWeight: 600, color: '#1a1d23' },
    cardMeta: { fontSize: '12.5px', color: '#6b7280', marginTop: '2px' },
    approvalTag: {
        fontSize: '11px',
        fontWeight: 600,
        color: '#b45309',
        backgroundColor: '#fef3c7',
        borderRadius: '4px',
        padding: '1px 6px',
    },
    pendingTag: {
        flexShrink: 0,
        fontSize: '12px',
        fontWeight: 600,
        color: '#92400e',
        backgroundColor: '#fffbeb',
        border: '1px solid #fde68a',
        borderRadius: '4px',
        padding: '4px 10px',
    },
    radioRow: { display: 'flex', flexDirection: 'column', gap: '6px', margin: '8px 0 4px' },
    radioLabel: { fontSize: '13px', color: '#374151', display: 'flex', alignItems: 'center', gap: '6px' },
    joinBtn: {
        flexShrink: 0,
        padding: '7px 12px',
        fontSize: '12.5px',
        fontWeight: 600,
        border: '1px solid #2563eb',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#2563eb',
        cursor: 'pointer',
    },
    joinedTag: {
        flexShrink: 0,
        fontSize: '12px',
        fontWeight: 600,
        color: '#15803d',
        backgroundColor: '#dcfce7',
        borderRadius: '4px',
        padding: '4px 10px',
    },
    errorBox: {
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        border: '1px solid #fecaca',
        borderRadius: '6px',
        padding: '10px 12px',
        fontSize: '13px',
        marginBottom: '12px',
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
};
