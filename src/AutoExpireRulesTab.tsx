import React, { useEffect, useState } from 'react';
import type { UserProfile } from './types';
import { getAutoExpireRule, saveAutoExpireRule, restoreAutoRemovedTopics, describeError } from './storage';
import { describeRule, type AutoExpireRule } from './autoExpire';
import { ErrorBanner, LoadingState } from './Common';

interface Props {
    profile: UserProfile;
}

// 系統設置 > 撤除規則:系統管理員調整自動撤除的天數/人數門檻與適用範圍。
// 儲存後立即對所有進行中議題生效,並沿用到下次修改。
export const AutoExpireRulesTab: React.FC<Props> = ({ profile }) => {
    const [current, setCurrent] = useState<AutoExpireRule | null>(null);
    const [draft, setDraft] = useState<AutoExpireRule | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [restore, setRestore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const r = await getAutoExpireRule(true);
            setCurrent(r);
            setDraft(r);
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    if (loading || !draft) return <LoadingState />;

    const set = (patch: Partial<AutoExpireRule>) => setDraft({ ...draft, ...patch });

    const openConfirm = () => {
        setSuccess(null);
        if (!Number.isInteger(draft.days) || draft.days < 1 || draft.days > 365) {
            setError('天數請輸入 1~365 的整數');
            return;
        }
        if (!Number.isInteger(draft.minParticipants) || draft.minParticipants < 0 || draft.minParticipants > 100000) {
            setError('人數請輸入 0 以上的整數');
            return;
        }
        setError(null);
        setRestore(false);
        setConfirming(true);
    };

    const handleApply = async () => {
        setSaving(true);
        setError(null);
        try {
            const rule: AutoExpireRule = { ...draft, updatedAt: Date.now(), updatedBy: profile.googleEmail || profile.displayName };
            await saveAutoExpireRule(rule);
            let msg = '新規則已儲存並套用。';
            if (restore) {
                const n = await restoreAutoRemovedTopics(rule);
                msg += n > 0 ? `已恢復 ${n} 件議題。` : '沒有需要恢復的議題。';
            }
            setSuccess(msg);
            setConfirming(false);
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setSaving(false);
        }
    };

    const fmt = (ts: number) => {
        const d = new Date(ts);
        const p = (n: number) => String(n).padStart(2, '0');
        return `${d.getFullYear()}/${p(d.getMonth() + 1)}/${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
    };

    return (
        <div style={styles.card}>
            <div style={styles.title}>議題自動撤除規則</div>
            <p style={styles.hint}>議題發起一段時間後,若參與人數(投票+留言,同一人只算一次)未達門檻,系統會自動撤除。</p>
            {error && <ErrorBanner message={error} />}
            {success && <div style={styles.successBox}>{success}</div>}

            <div style={styles.row}>
                發起超過
                <input type="number" min={1} max={365} style={styles.num} value={draft.days}
                    onChange={(e) => set({ days: parseInt(e.target.value, 10) || 0 })} disabled={draft.paused} />
                天
            </div>
            <div style={styles.row}>
                參與人數少於
                <input type="number" min={0} style={styles.num} value={draft.minParticipants}
                    onChange={(e) => set({ minParticipants: parseInt(e.target.value, 10) || 0 })} disabled={draft.paused} />
                人 → 自動撤除
            </div>

            <label style={styles.chk}><input type="checkbox" checked={draft.applyVote} disabled={draft.paused} onChange={(e) => set({ applyVote: e.target.checked })} /> 發起投票</label>
            <label style={styles.chk}><input type="checkbox" checked={draft.applyChatter} disabled={draft.paused} onChange={(e) => set({ applyChatter: e.target.checked })} /> 七嘴八舌</label>
            <label style={styles.chk}><input type="checkbox" checked={draft.applyOrg} disabled={draft.paused} onChange={(e) => set({ applyOrg: e.target.checked })} /> 社區組織討論</label>
            <label style={{ ...styles.chk, marginTop: '10px' }}><input type="checkbox" checked={draft.paused} onChange={(e) => set({ paused: e.target.checked })} /> 暫停自動撤除(測試期可勾選)</label>

            <div style={styles.preview}>套用後規則:{describeRule(draft)}</div>

            <button type="button" style={styles.primaryBtn} onClick={openConfirm} disabled={saving}>儲存並套用</button>

            {current && (
                <div style={styles.meta}>
                    目前生效:{describeRule(current)}
                    <br />
                    {current.updatedAt ? `最後更新:${fmt(current.updatedAt)}${current.updatedBy ? ' · ' + current.updatedBy : ''}` : '尚未修改過(使用預設值:10 天、30 人)'}
                </div>
            )}

            {confirming && (
                <div style={styles.overlay}>
                    <div style={styles.modal}>
                        <div style={styles.title}>確認套用新規則?</div>
                        <p style={styles.hint}>{describeRule(draft)}</p>
                        <p style={styles.hint}>新規則儲存後立即對所有進行中議題生效,並持續使用到下次修改為止。已被撤除的議題不會自動恢復(如需恢復,可勾選下方選項)。</p>
                        <label style={styles.chk}>
                            <input type="checkbox" checked={restore} onChange={(e) => setRestore(e.target.checked)} />
                            同時恢復依舊規則被撤除、但符合新規則的議題
                        </label>
                        <div style={styles.btnRow}>
                            <button type="button" style={styles.cancelBtn} onClick={() => setConfirming(false)} disabled={saving}>取消</button>
                            <button type="button" style={{ ...styles.primaryBtn, marginTop: 0, flex: 1 }} onClick={handleApply} disabled={saving}>
                                {saving ? '套用中...' : '確認套用'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    card: { border: '1px solid #e2e4e9', borderRadius: '8px', backgroundColor: '#fff', padding: '16px', marginBottom: '18px' },
    title: { fontSize: '15px', fontWeight: 700, color: '#1a1d23', marginBottom: '4px' },
    hint: { fontSize: '12.5px', color: '#6b7280', lineHeight: 1.6, margin: '0 0 10px' },
    row: { display: 'flex', alignItems: 'center', gap: '8px', margin: '10px 0', fontSize: '14px', flexWrap: 'wrap' },
    num: { width: '76px', padding: '7px 8px', border: '1px solid #d1d5db', borderRadius: '6px', fontSize: '14px', textAlign: 'center' },
    chk: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', margin: '6px 0', cursor: 'pointer' },
    preview: { backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '8px', padding: '10px 12px', fontSize: '13px', color: '#1e40af', lineHeight: 1.7, margin: '12px 0' },
    primaryBtn: { width: '100%', padding: '10px', border: 'none', borderRadius: '8px', backgroundColor: '#2563eb', color: '#fff', fontSize: '14px', fontWeight: 600, cursor: 'pointer', marginTop: '4px' },
    cancelBtn: { flex: 1, padding: '10px', border: '1px solid #d1d5db', borderRadius: '8px', backgroundColor: '#fff', color: '#374151', fontSize: '14px', fontWeight: 600, cursor: 'pointer' },
    meta: { fontSize: '12px', color: '#6b7280', marginTop: '10px', lineHeight: 1.7 },
    successBox: { backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', borderRadius: '6px', padding: '8px 10px', fontSize: '13px', marginBottom: '10px' },
    overlay: { position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', zIndex: 1000 },
    modal: { width: '100%', maxWidth: '400px', backgroundColor: '#fff', borderRadius: '10px', padding: '16px', boxShadow: '0 6px 20px rgba(0,0,0,0.15)' },
    btnRow: { display: 'flex', gap: '8px', marginTop: '12px' },
};
