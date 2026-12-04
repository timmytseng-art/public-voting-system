import React, { useState } from 'react';
import type { Organization, UserProfile, VoteOption, VoteTopic, VoteVisibility } from './types';
import { isCurrentlyRestricted } from './permissions';
import { AttachmentFields } from './AttachmentFields';
import { RulesAgreementModal } from './RulesAgreementModal';

interface CreateVoteScreenProps {
    profile: UserProfile;
    organizations: Organization[];
    onSubmit: (topic: VoteTopic) => Promise<void>;
    onBack: () => void;
}

export const CreateVoteScreen: React.FC<CreateVoteScreenProps> = ({ profile, organizations, onSubmit, onBack }) => {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [visibility, setVisibility] = useState<VoteVisibility>('public');
    const [organizationId, setOrganizationId] = useState(organizations[0]?.id || '');
    const [requiresRealName, setRequiresRealName] = useState(false);
    const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 16));
    const [endDate, setEndDate] = useState('');
    const [options, setOptions] = useState<string[]>(['同意', '反對']);
    const [linkUrl, setLinkUrl] = useState('');
    const [imageDataUrl, setImageDataUrl] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [showRules, setShowRules] = useState(false);

    const myOrgs = organizations.filter((o) => (profile.joinedOrgs || []).includes(o.id));

    const updateOption = (idx: number, value: string) => {
        setOptions((prev) => prev.map((o, i) => (i === idx ? value : o)));
    };
    const addOption = () => {
        if (options.length >= 5) return;
        setOptions((prev) => [...prev, '']);
    };
    const removeOption = (idx: number) => {
        if (options.length <= 1) return;
        setOptions((prev) => prev.filter((_, i) => i !== idx));
    };

    const validateAndOpenRules = () => {
        if (isCurrentlyRestricted(profile)) {
            setError('您目前處於限制期間,無法發起投票。');
            return;
        }
        if (!title.trim()) {
            setError('請輸入議題名稱');
            return;
        }
        if (visibility === 'members' && !organizationId) {
            setError('僅成員可見的投票需選擇組織');
            return;
        }
        const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
        if (cleanOptions.length < 1) {
            setError('請至少輸入一個票決項目');
            return;
        }
        if (!endDate) {
            setError('請設定截止日期及時間');
            return;
        }
        const startAt = new Date(startDate).getTime();
        const endAt = new Date(endDate).getTime();
        if (!(endAt > startAt)) {
            setError('截止時間必須晚於發起時間');
            return;
        }
        setError(null);
        setShowRules(true);
    };

    const handleSubmit = async () => {
        setError(null);
        setSubmitting(true);
        const cleanOptions = options.map((o) => o.trim()).filter(Boolean);
        const startAt = new Date(startDate).getTime();
        const endAt = new Date(endDate).getTime();
        const voteOptions: VoteOption[] = cleanOptions.map((label, i) => ({
            id: `opt_${i}_${Math.random().toString(36).slice(2, 8)}`,
            label,
        }));
        const topic: VoteTopic = {
            id: `vote_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
            title: title.trim(),
            description: description.trim() || undefined,
            linkUrl: linkUrl.trim() || undefined,
            imageDataUrl: imageDataUrl || undefined,
            visibility,
            organizationId: visibility === 'members' ? organizationId : undefined,
            requiresRealName: visibility === 'members' ? requiresRealName : undefined,
            creatorId: profile.userId,
            creatorName: profile.displayName,
            startAt,
            endAt,
            options: voteOptions,
            createdAt: Date.now(),
        };
        try {
            await onSubmit(topic);
        } finally {
            setSubmitting(false);
        }
    };

    const restricted = isCurrentlyRestricted(profile);

    return (
        <div style={styles.page}>
            {showRules && (
                <RulesAgreementModal
                    onAgree={() => {
                        setShowRules(false);
                        handleSubmit();
                    }}
                    onCancel={() => setShowRules(false)}
                />
            )}
            <h1 style={styles.heading}>發起投票</h1>

            {restricted && (
                <div style={styles.hintBox}>您目前處於限制期間,無法發起投票;若為已發起的投票,您仍可正常參與表決。</div>
            )}
            <div style={styles.hintBox}>提醒:議題發起超過10日,若參與人數(投票+留言)未達30人,將由系統自動撤除。</div>
            {error && <div style={styles.errorBox}>{error}</div>}

            <label style={styles.label}>議題</label>
            <input style={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例如:社區是否增設親子遊戲區" />

            <label style={styles.label}>議題說明(選填)</label>
            <textarea
                style={styles.textarea}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="補充議題背景或細節"
                rows={3}
            />

            <AttachmentFields
                linkUrl={linkUrl}
                onLinkChange={setLinkUrl}
                imageDataUrl={imageDataUrl}
                onImageChange={setImageDataUrl}
                onError={setError}
            />

            <label style={styles.label}>公開範圍</label>
            <div style={styles.radioRow}>
                <label style={styles.radioLabel}>
                    <input
                        type="radio"
                        checked={visibility === 'public'}
                        onChange={() => {
                            setVisibility('public');
                            setRequiresRealName(false);
                        }}
                    />{' '}
                    開放(所有登入者皆可投票)
                </label>
                <label style={styles.radioLabel}>
                    <input type="radio" checked={visibility === 'members'} onChange={() => setVisibility('members')} /> 僅成員可見(限組織成員)
                </label>
            </div>

            {visibility === 'members' && (
                <>
                    <label style={styles.label}>選擇組織</label>
                    {myOrgs.length === 0 ? (
                        <div style={styles.hintBox}>您尚未加入任何組織,請先到「社區組織」加入後再發起限成員投票。</div>
                    ) : (
                        <select style={styles.input} value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
                            {myOrgs.map((o) => (
                                <option key={o.id} value={o.id}>
                                    {o.name}({o.city}
                                    {o.district})
                                </option>
                            ))}
                        </select>
                    )}
                    <label style={styles.checkboxLabel}>
                        <input
                            type="checkbox"
                            checked={requiresRealName}
                            onChange={(e) => setRequiresRealName(e.target.checked)}
                        />
                        需實名或代碼
                    </label>
                    {requiresRealName && (
                        <div style={styles.hintBox}>
                            開啟後,每位投票者需填寫實名或代碼才能投票;投票結束後,您可在議題列表匯出含實名/代碼的投票結果 Excel。
                        </div>
                    )}
                </>
            )}

            <div style={styles.row}>
                <div style={{ flex: 1 }}>
                    <label style={styles.label}>發起日期時間</label>
                    <input
                        style={styles.input}
                        type="datetime-local"
                        value={startDate}
                        onChange={(e) => setStartDate(e.target.value)}
                    />
                </div>
                <div style={{ flex: 1 }}>
                    <label style={styles.label}>截止日期及時間</label>
                    <input style={styles.input} type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
                </div>
            </div>

            <label style={styles.label}>發起人</label>
            <input style={styles.input} value={profile.displayName} disabled />

            <label style={styles.label}>
                票決項目(最多 5 個)
                {options.length === 1 ? ':僅 1 項時,每人可對該項投同意或反對' : ':已有多個項目,投票規則改為單選,每人選一項即完成投票'}
            </label>
            {options.map((opt, idx) => (
                <div key={idx} style={styles.row}>
                    <input
                        style={styles.input}
                        value={opt}
                        onChange={(e) => updateOption(idx, e.target.value)}
                        placeholder={`項目 ${idx + 1}`}
                    />
                    {options.length > 1 && (
                        <button type="button" style={styles.ghostBtn} onClick={() => removeOption(idx)}>
                            移除
                        </button>
                    )}
                </div>
            ))}
            {options.length < 5 && (
                <button type="button" style={styles.ghostBtnFull} onClick={addOption}>
                    + 新增項目
                </button>
            )}

            <div style={styles.actionRow}>
                <button type="button" style={styles.secondaryBtn} onClick={onBack}>
                    回首頁
                </button>
                <button type="button" style={styles.primaryBtn} onClick={validateAndOpenRules} disabled={submitting}>
                    {submitting ? '送出中...' : '發起投票'}
                </button>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '640px', margin: '0 auto' },
    heading: { fontSize: '20px', fontWeight: 700, color: '#1a1d23', margin: '0 0 20px' },
    label: { display: 'block', fontSize: '13px', fontWeight: 600, color: '#374151', margin: '14px 0 6px' },
    input: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '10px 12px',
        fontSize: '14px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        color: '#1a1d23',
        backgroundColor: '#fff',
    },
    textarea: {
        width: '100%',
        boxSizing: 'border-box',
        padding: '10px 12px',
        fontSize: '14px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        color: '#1a1d23',
        backgroundColor: '#fff',
        fontFamily: 'inherit',
        resize: 'vertical',
    },
    row: { display: 'flex', gap: '10px', marginBottom: '8px' },
    radioRow: { display: 'flex', flexDirection: 'column', gap: '8px' },
    radioLabel: { fontSize: '13.5px', color: '#374151', display: 'flex', alignItems: 'center', gap: '6px' },
    checkboxLabel: {
        fontSize: '13.5px',
        color: '#374151',
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        margin: '10px 0 4px',
    },
    hintBox: {
        backgroundColor: '#fffbeb',
        border: '1px solid #fde68a',
        color: '#92400e',
        borderRadius: '6px',
        padding: '10px 12px',
        fontSize: '13px',
    },
    ghostBtn: {
        flexShrink: 0,
        padding: '10px 14px',
        fontSize: '13px',
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#f9fafb',
        color: '#374151',
        cursor: 'pointer',
    },
    ghostBtnFull: {
        width: '100%',
        padding: '10px',
        fontSize: '13px',
        border: '1px dashed #9ca3af',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#4b5563',
        cursor: 'pointer',
        marginBottom: '8px',
    },
    actionRow: { display: 'flex', gap: '10px', marginTop: '22px' },
    secondaryBtn: {
        flex: 1,
        padding: '12px',
        fontSize: '14px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#374151',
        cursor: 'pointer',
    },
    primaryBtn: {
        flex: 1,
        padding: '12px',
        fontSize: '14px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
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
};
