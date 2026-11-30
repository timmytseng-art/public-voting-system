import React, { useState } from 'react';
import type { Gender, UserProfile } from './types';
import { DistrictSelect } from './DistrictSelect';
import { CITY_DISTRICTS } from './taiwanRegions';

const AGE_BRACKETS = ['18-24', '25-34', '35-44', '45-54', '55-64', '65以上'];
const GENDERS: Gender[] = ['男', '女', '不透露'];
const OCCUPATIONS = ['學生', '工程師', '教師', '醫護人員', '服務業', '公務員', '自由業', '退休', '其他'];

export const PersonalInfoTab: React.FC<{ profile: UserProfile; onProfileUpdate: (p: UserProfile) => Promise<void> }> = ({
    profile,
    onProfileUpdate,
}) => {
    const [displayName, setDisplayName] = useState(profile.displayName);
    const [age, setAge] = useState(profile.age);
    const [gender, setGender] = useState<Gender>(profile.gender || GENDERS[2]);
    const [occupation, setOccupation] = useState(profile.occupation);
    const [city, setCity] = useState(profile.city || Object.keys(CITY_DISTRICTS)[0]);
    const [district, setDistrict] = useState(
        profile.district || CITY_DISTRICTS[profile.city]?.[0] || CITY_DISTRICTS['台北市'][0]
    );
    const [busy, setBusy] = useState(false);
    const [saved, setSaved] = useState(false);

    const districts = CITY_DISTRICTS[city] || ['不限'];

    const handleSave = async () => {
        setBusy(true);
        setSaved(false);
        try {
            await onProfileUpdate({ ...profile, displayName, age, gender, occupation, city, district, updatedAt: Date.now() });
            setSaved(true);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div style={styles.card}>
            <p style={styles.hint}>一般使用者僅能變更個人顯示資訊;匿名顯示名稱、年齡、職業、地區可自行調整。</p>
            {saved && <div style={styles.successBox}>已儲存變更</div>}
            <label style={styles.label}>匿名顯示名稱</label>
            <input style={styles.input} value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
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
            <label style={styles.label}>地區(縣市/區鎮鄉)</label>
            <div style={styles.row}>
                <select
                    style={{ ...styles.input, flex: 1, minWidth: 0 }}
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
            <button type="button" style={styles.primaryBtn} onClick={handleSave} disabled={busy}>
                {busy ? '儲存中...' : '儲存變更'}
            </button>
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
