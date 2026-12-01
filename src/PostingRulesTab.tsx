import React, { useEffect, useState } from 'react';
import type { UserProfile } from './types';
import { getPostingRules, savePostingRules } from './storage';
import { describeError } from './storage';
import { ErrorBanner, LoadingState } from './Common';

interface PostingRulesTabProps {
    profile: UserProfile;
}

// 系統管理員可在此檢視、編輯並儲存版規內容(發起議題前的必同意版規)。
// 內建預設版規已寫在 types.ts 的 DEFAULT_POSTING_RULES_CONTENT,第一次
// 載入若尚未有人儲存過,會顯示該預設文字供管理員直接編輯或沿用。
export const PostingRulesTab: React.FC<PostingRulesTabProps> = ({ profile }) => {
    const [content, setContent] = useState('');
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState(false);
    const [updatedAt, setUpdatedAt] = useState<number | null>(null);

    const load = async () => {
        setLoading(true);
        setError(null);
        try {
            const rules = await getPostingRules();
            setContent(rules.content);
            setUpdatedAt(rules.updatedAt || null);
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

    const handleSave = async () => {
        if (!content.trim()) {
            setError('版規內容不可為空');
            return;
        }
        setSaving(true);
        setError(null);
        setSuccess(false);
        try {
            await savePostingRules({
                id: 'current',
                content: content.trim(),
                updatedAt: Date.now(),
                updatedBy: profile.displayName,
            });
            setSuccess(true);
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <LoadingState />;

    return (
        <div style={styles.card}>
            <p style={styles.hint}>
                使用者每次發起議題(發起投票 / 七嘴八舌 / 社區組織討論)前,都必須閱讀並同意這份版規才能送出;
                不同意則仍可對現有議題投票或留言。修改後請按下方「儲存版規」,立即套用到下一次發起流程。
            </p>
            {error && <ErrorBanner message={error} />}
            {success && <div style={styles.successBox}>版規已儲存</div>}
            {updatedAt ? (
                <div style={styles.metaText}>上次更新:{formatDate(updatedAt)}</div>
            ) : (
                <div style={styles.metaText}>目前顯示內建預設版規,尚未經管理員儲存過</div>
            )}
            <textarea
                style={styles.textarea}
                rows={8}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="請輸入版規內容,每行一條規則"
            />
            <button type="button" style={styles.primaryBtn} onClick={handleSave} disabled={saving}>
                {saving ? '儲存中...' : '儲存版規'}
            </button>
        </div>
    );
};

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

const styles: Record<string, React.CSSProperties> = {
    card: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '18px', backgroundColor: '#fff' },
    hint: { fontSize: '12.5px', color: '#6b7280', lineHeight: 1.6, margin: '0 0 12px' },
    metaText: { fontSize: '12px', color: '#9ca3af', margin: '0 0 10px' },
    textarea: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '10px 12px',
        fontSize: '13.5px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#1a1d23',
        fontFamily: 'inherit',
        resize: 'vertical',
        lineHeight: 1.7,
    },
    primaryBtn: {
        marginTop: '12px',
        padding: '10px 18px',
        fontSize: '13.5px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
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
