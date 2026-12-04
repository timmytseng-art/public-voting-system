import React, { useEffect, useState } from 'react';
import { listModeration, saveModeration, describeError, ModerationRecord } from './storage';
import { EmptyState, ErrorBanner, LoadingState } from './Common';
import { RESTRICTION_DURATIONS, computeRestrictionExpiry, formatRestrictionUntil } from './permissions';

function isRecordActive(r: ModerationRecord): boolean {
    if (!r.isSuspended) return false;
    if (r.restrictedUntil === undefined || r.restrictedUntil === null) return true; // legacy indefinite
    return r.restrictedUntil > Date.now();
}

export const ModerationTab: React.FC = () => {
    const [records, setRecords] = useState<ModerationRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [targetId, setTargetId] = useState('');
    const [targetName, setTargetName] = useState('');
    const [reason, setReason] = useState('');
    const [durationMonths, setDurationMonths] = useState(RESTRICTION_DURATIONS[0].months);
    const [busy, setBusy] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            setRecords(await listModeration());
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    const handleRestrict = async () => {
        if (!targetId.trim()) {
            setError('請輸入使用者 ID');
            return;
        }
        setBusy(true);
        setError(null);
        try {
            await saveModeration({
                userId: targetId.trim(),
                displayName: targetName.trim() || targetId.trim(),
                isSuspended: true,
                restrictedUntil: computeRestrictionExpiry(durationMonths),
                reason: reason.trim() || undefined,
                updatedAt: Date.now(),
            });
            setTargetId('');
            setTargetName('');
            setReason('');
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const handleUnlock = async (record: ModerationRecord) => {
        setBusy(true);
        setError(null);
        try {
            await saveModeration({
                ...record,
                isSuspended: false,
                restrictedUntil: null,
                updatedAt: Date.now(),
            });
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const activeRecords = records.filter(isRecordActive);

    return (
        <div style={styles.card}>
            <p style={styles.hint}>
                限制違反常規定的使用者:限制期間內無法留言/回覆,也無法發起投票或建立/加入組織,但仍可對已發起的投票進行表決、觀看所有內容。
                請輸入使用者的匿名 ID(可向對方詢問其個人資料頁上顯示的 ID)。
            </p>
            {error && <ErrorBanner message={error} />}
            <label style={styles.label}>使用者 ID</label>
            <input style={styles.input} value={targetId} onChange={(e) => setTargetId(e.target.value)} placeholder="u_xxxxxxxx" />
            <label style={styles.label}>顯示名稱(選填,便於辨識)</label>
            <input style={styles.input} value={targetName} onChange={(e) => setTargetName(e.target.value)} />
            <label style={styles.label}>限制期限</label>
            <select
                style={styles.input}
                value={durationMonths}
                onChange={(e) => setDurationMonths(Number(e.target.value))}
            >
                {RESTRICTION_DURATIONS.map((d) => (
                    <option key={d.months} value={d.months}>
                        {d.label}
                    </option>
                ))}
            </select>
            <label style={styles.label}>限制原因(選填)</label>
            <input style={styles.input} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="例如:違反社群規範發言" />

            <button type="button" style={styles.dangerBtnFull} onClick={handleRestrict} disabled={busy}>
                {busy ? '處理中...' : '限制此使用者'}
            </button>

            <h3 style={styles.subHeading}>目前限制中的使用者</h3>
            {loading ? (
                <LoadingState />
            ) : activeRecords.length === 0 ? (
                <EmptyState title="目前沒有被限制的使用者" />
            ) : (
                <div style={styles.list}>
                    {activeRecords.map((r) => (
                        <div key={r.userId} style={styles.listRow}>
                            <div>
                                <div style={styles.listRowName}>{r.displayName}</div>
                                <div style={styles.listRowMeta}>
                                    {r.restrictedUntil ? `限制至 ${formatRestrictionUntil(r.restrictedUntil)}` : '無期限限制'}
                                    {r.reason ? ` · ${r.reason}` : ''}
                                </div>
                            </div>
                            <button type="button" style={styles.unlockBtn} onClick={() => handleUnlock(r)} disabled={busy}>
                                解鎖
                            </button>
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
    dangerBtnFull: {
        width: '100%',
        marginTop: '14px',
        padding: '10px',
        fontSize: '13.5px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '6px',
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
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
        gap: '10px',
    },
    listRowName: { fontWeight: 600, color: '#1a1d23' },
    listRowMeta: { fontSize: '11.5px', color: '#6b7280', marginTop: '2px' },
    unlockBtn: {
        flexShrink: 0,
        padding: '6px 12px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #2563eb',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#2563eb',
        cursor: 'pointer',
    },
};
