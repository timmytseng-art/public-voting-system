import React, { useState } from 'react';
import type { Gender, UserProfile } from './types';
import { DistrictSelect } from './DistrictSelect';

const CITY_DISTRICTS: Record<string, string[]> = {
    全台: ['不限'],
    台北市: ['中正區', '大安區', '信義區', '松山區', '士林區', '內湖區', '文山區', '萬華區', '中山區', '北投區', '南港區', '大同區'],
    新北市: ['板橋區', '三重區', '中和區', '永和區', '新莊區', '新店區', '土城區', '蘆洲區', '樹林區', '汐止區'],
    桃園市: ['桃園區', '中壢區', '八德區', '楊梅區', '蘆竹區', '大溪區'],
    台中市: ['西屯區', '北屯區', '南屯區', '中區', '東區', '西區', '南區', '北區', '豐原區'],
    台南市: ['中西區', '東區', '南區', '北區', '安平區', '安南區', '永康區'],
    高雄市: ['苓雅區', '前金區', '新興區', '三民區', '左營區', '鳳山區', '前鎮區'],
    其他縣市: ['不限'],
};

const AGE_BRACKETS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65以上'];
const GENDERS: Gender[] = ['男', '女', '不透露'];
const OCCUPATIONS = ['學生', '工程師', '教師', '醫護人員', '服務業', '公務員', '自由業', '退休', '其他'];

function randomHandle(): string {
    const adjectives = ['安靜的', '熱心的', '理性的', '好奇的', '務實的', '直率的'];
    const nouns = ['市民', '鄰居', '觀察者', '路人', '住戶'];
    const a = adjectives[Math.floor(Math.random() * adjectives.length)];
    const n = nouns[Math.floor(Math.random() * nouns.length)];
    return `${a}${n}${Math.floor(Math.random() * 900 + 100)}`;
}

interface LoginScreenProps {
    initialProfile: UserProfile | null;
    userId: string;
    onComplete: (profile: UserProfile) => void;
    error?: string | null;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ initialProfile, userId, onComplete, error }) => {
    const [displayName, setDisplayName] = useState(initialProfile?.displayName || randomHandle());
    const [age, setAge] = useState(initialProfile?.age || AGE_BRACKETS[0]);
    const [gender, setGender] = useState<Gender>(initialProfile?.gender || GENDERS[2]);
    const [occupation, setOccupation] = useState(initialProfile?.occupation || OCCUPATIONS[0]);
    const [city, setCity] = useState(initialProfile?.city || '台北市');
    const [district, setDistrict] = useState(initialProfile?.district || CITY_DISTRICTS['台北市'][0]);
    const [submitting, setSubmitting] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);

    const districts = CITY_DISTRICTS[city] || ['不限'];

    const handleSubmit = async () => {
        if (!displayName.trim()) {
            setLocalError('請輸入匿名顯示名稱');
            return;
        }
        setLocalError(null);
        setSubmitting(true);
        const now = Date.now();
        const profile: UserProfile = {
            userId,
            displayName: displayName.trim(),
            age,
            gender,
            occupation,
            city,
            district,
            isAdmin: initialProfile?.isAdmin || false,
            isSuspended: initialProfile?.isSuspended || false,
            orgAdminOf: initialProfile?.orgAdminOf || [],
            joinedOrgs: initialProfile?.joinedOrgs || [],
            createdAt: initialProfile?.createdAt || now,
            updatedAt: now,
        };
        try {
            await onComplete(profile);
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <div style={styles.page}>
            <div style={styles.card}>
                <h1 style={styles.title}>大眾投票表決系統</h1>
                <p style={styles.subtitle}>
                    {initialProfile ? '已記住您上次登入的資料,您可以直接進入或調整後再進入。' : '請填入您的匿名個人資料以開始使用。'}
                </p>

                {(error || localError) && <div style={styles.errorBox}>{error || localError}</div>}

                <label style={styles.label}>匿名顯示名稱</label>
                <div style={styles.row}>
                    <input
                        style={styles.input}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="例如:安靜的市民123"
                    />
                    <button style={styles.ghostBtn} onClick={() => setDisplayName(randomHandle())} type="button">
                        隨機產生
                    </button>
                </div>

                <label style={styles.label}>年齡區間</label>
                <select style={styles.input} value={age} onChange={(e) => setAge(e.target.value)}>
                    {AGE_BRACKETS.map((a) => (
                        <option key={a} value={a}>
                            {a}
                        </option>
                    ))}
                </select>

                <label style={styles.label}>性別</label>
                <select style={styles.input} value={gender} onChange={(e) => setGender(e.target.value as Gender)}>
                    {GENDERS.map((g) => (
                        <option key={g} value={g}>
                            {g}
                        </option>
                    ))}
                </select>

                <label style={styles.label}>職業</label>
                <select style={styles.input} value={occupation} onChange={(e) => setOccupation(e.target.value)}>
                    {OCCUPATIONS.map((o) => (
                        <option key={o} value={o}>
                            {o}
                        </option>
                    ))}
                </select>

                <label style={styles.label}>地區</label>
                <div style={styles.row}>
                    <select
                        style={styles.input}
                        value={city}
                        onChange={(e) => {
                            const c = e.target.value;
                            setCity(c);
                            setDistrict((CITY_DISTRICTS[c] || ['不限'])[0]);
                        }}
                    >
                        {Object.keys(CITY_DISTRICTS).map((c) => (
                            <option key={c} value={c}>
                                {c}
                            </option>
                        ))}
                    </select>
                    <DistrictSelect options={districts} value={district} onChange={setDistrict} style={styles.input} />
                </div>

                <button style={styles.primaryBtn} onClick={handleSubmit} disabled={submitting} type="button">
                    {submitting ? '處理中...' : initialProfile ? '以此資料繼續' : '進入系統'}
                </button>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    page: {
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#f4f5f7',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
        padding: '24px',
    },
    card: {
        width: '100%',
        maxWidth: '440px',
        backgroundColor: '#ffffff',
        borderRadius: '10px',
        border: '1px solid #e2e4e9',
        padding: '32px',
        boxSizing: 'border-box',
    },
    title: {
        fontSize: '20px',
        fontWeight: 700,
        color: '#1a1d23',
        margin: '0 0 8px',
    },
    subtitle: {
        fontSize: '13px',
        color: '#6b7280',
        margin: '0 0 20px',
        lineHeight: 1.5,
    },
    label: {
        display: 'block',
        fontSize: '13px',
        fontWeight: 600,
        color: '#374151',
        margin: '14px 0 6px',
    },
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
    row: {
        display: 'flex',
        gap: '8px',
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
    primaryBtn: {
        width: '100%',
        marginTop: '22px',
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
