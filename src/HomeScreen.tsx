import React from 'react';
import type { UserProfile, ViewName } from './types';
import { AdSlot } from './AdSlot';
import { CompanyFooter } from './CompanyFooter';

interface HomeScreenProps {
    profile: UserProfile;
    activeCount: number;
    endedCount: number;
    onNavigate: (view: ViewName) => void;
}

// 主頁:社區組織/七嘴八舌/系統設置已在上方導覽列,這裡只保留「發起投票」
// 與兩個議題列表入口,順序為 發起投票 → 進行中/已結束 → 廣告 → 開發者資訊。
export const HomeScreen: React.FC<HomeScreenProps> = ({ profile, activeCount, endedCount, onNavigate }) => (
    <div style={styles.page}>
        <h1 style={styles.heading}>歡迎回來,{profile.displayName}</h1>
        <p style={styles.subheading}>選擇您要進行的事項</p>

        <button type="button" style={styles.voteCard} onClick={() => onNavigate('createVote')}>
            <div style={styles.iconWrap}>
                <svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth={1.6}>
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                </svg>
            </div>
            <div style={{ minWidth: 0 }}>
                <div style={styles.voteTitle}>發起投票</div>
                <div style={styles.voteNote}>限 Google 帳號登入使用,避免多重身份</div>
            </div>
        </button>

        <div style={styles.listSection}>
            <button type="button" style={styles.listCard} onClick={() => onNavigate('activeVotes')}>
                <div>
                    <div style={styles.listCardTitle}>進行中投票議題</div>
                    <div style={styles.listCardHint}>查看目前可參與投票的議題</div>
                </div>
                <div style={styles.countBadgeActive}>{activeCount}</div>
            </button>
            <button type="button" style={styles.listCard} onClick={() => onNavigate('endedVotes')}>
                <div>
                    <div style={styles.listCardTitle}>已結束議題列表</div>
                    <div style={styles.listCardHint}>查看已截止的投票結果</div>
                </div>
                <div style={styles.countBadgeEnded}>{endedCount}</div>
            </button>
        </div>

        <AdSlot label="廣告" height={90} />
        <CompanyFooter />
    </div>
);

const badge: React.CSSProperties = {
    minWidth: '30px',
    height: '30px',
    borderRadius: '50%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontWeight: 700,
    fontSize: '14px',
    flexShrink: 0,
};

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '22px 16px 40px', maxWidth: '520px', margin: '0 auto' },
    heading: { fontSize: '18px', fontWeight: 700, color: '#1a1d23', margin: '0 0 4px', textAlign: 'center' },
    subheading: { fontSize: '12.5px', color: '#6b7280', margin: '0 0 14px', textAlign: 'center' },
    voteCard: {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        padding: '15px 16px',
        borderRadius: '10px',
        border: '1px solid #bfdbfe',
        backgroundColor: '#ffffff',
        cursor: 'pointer',
        textAlign: 'left',
    },
    iconWrap: {
        flexShrink: 0,
        width: '38px',
        height: '38px',
        borderRadius: '8px',
        backgroundColor: '#eff6ff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    voteTitle: { fontSize: '16px', fontWeight: 700, color: '#1a1d23' },
    voteNote: { fontSize: '11.5px', color: '#92400e', marginTop: '3px' },
    listSection: { display: 'flex', flexDirection: 'column', gap: '8px', margin: '12px 0 14px' },
    listCard: {
        width: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '10px',
        padding: '12px 14px',
        borderRadius: '8px',
        border: '1px solid #e2e4e9',
        backgroundColor: '#ffffff',
        cursor: 'pointer',
        textAlign: 'left',
    },
    listCardTitle: { fontSize: '14px', fontWeight: 600, color: '#1a1d23' },
    listCardHint: { fontSize: '12px', color: '#6b7280', marginTop: '2px' },
    countBadgeActive: { ...badge, backgroundColor: '#dcfce7', color: '#15803d' },
    countBadgeEnded: { ...badge, backgroundColor: '#f3f4f6', color: '#374151' },
};
