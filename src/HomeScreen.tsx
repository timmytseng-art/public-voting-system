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

export const HomeScreen: React.FC<HomeScreenProps> = ({ profile, activeCount, endedCount, onNavigate }) => {
    return (
        <div style={styles.page}>
            <h1 style={styles.heading}>歡迎回來,{profile.displayName}</h1>
            <p style={styles.subheading}>選擇您要進行的事項</p>

            <div style={styles.grid}>
                <ActionCard
                    title="發起投票"
                    description="針對社區或公開議題發起投票表決,設定選項與期限。"
                    onClick={() => onNavigate('createVote')}
                    icon="vote"
                    restricted
                />
                <ActionCard
                    title="社區組織"
                    description="依縣市區加入或建立組織,參與組織討論區。"
                    onClick={() => onNavigate('organizations')}
                    icon="org"
                    restricted
                />
                <ActionCard
                    title="七嘴八舌討論"
                    description="民生、教育、消費、政治等議題的公開討論區。"
                    onClick={() => onNavigate('chatter')}
                    icon="chat"
                />
                <ActionCard
                    title="系統設置"
                    description="個人顯示資訊變更,管理員可進行權限管理。"
                    onClick={() => onNavigate('admin')}
                    icon="settings"
                />
            </div>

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
};

const ActionCard: React.FC<{
    title: string;
    description: string;
    onClick: () => void;
    icon: string;
    restricted?: boolean;
}> = ({ title, description, onClick, icon, restricted }) => (
    <button type="button" style={styles.card} onClick={onClick}>
        <div style={styles.iconWrap}>{renderIcon(icon)}</div>
        <div style={styles.cardTitle}>{title}</div>
        <div style={styles.cardDesc}>{description}</div>
        {restricted && (
            <div style={styles.restrictedNote}>限制以 Google 帳號登入使用,避免以多個身份使用</div>
        )}
    </button>
);

function renderIcon(name: string) {
    const common = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: '#2563eb', strokeWidth: 1.6 };
    switch (name) {
        case 'vote':
            return (
                <svg {...common}>
                    <path d="M9 11l3 3L22 4" />
                    <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
                </svg>
            );
        case 'org':
            return (
                <svg {...common}>
                    <path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1m-1 4h1m4-4h1m-1 4h1M9 21v-4h6v4" />
                </svg>
            );
        case 'chat':
            return (
                <svg {...common}>
                    <path d="M21 11.5a8.38 8.38 0 01-.9 3.8 8.5 8.5 0 01-7.6 4.7 8.38 8.38 0 01-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 01-.9-3.8 8.5 8.5 0 014.7-7.6 8.38 8.38 0 013.8-.9h.5a8.48 8.48 0 018 8v.5z" />
                </svg>
            );
        default:
            return (
                <svg {...common}>
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 11-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 11-4 0v-.09A1.65 1.65 0 009.1 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 11-2.83-2.83l.06-.06A1.65 1.65 0 005 15a1.65 1.65 0 00-1.51-1H3a2 2 0 110-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 112.83-2.83l.06.06A1.65 1.65 0 009.4 4.6a1.65 1.65 0 001-1.51V3a2 2 0 114 0v.09c0 .67.4 1.27 1 1.51a1.65 1.65 0 001.82-.33l.06-.06a2 2 0 112.83 2.83l-.06.06c-.47.47-.61 1.17-.33 1.82.24.6.84 1 1.51 1H21a2 2 0 110 4h-.09c-.67 0-1.27.4-1.51 1z" />
                </svg>
            );
    }
}

const styles: Record<string, React.CSSProperties> = {
    page: {
        padding: '28px 24px 48px',
        maxWidth: '960px',
        margin: '0 auto',
    },
    heading: {
        fontSize: '22px',
        fontWeight: 700,
        color: '#1a1d23',
        margin: '0 0 4px',
    },
    subheading: {
        fontSize: '14px',
        color: '#6b7280',
        margin: '0 0 24px',
    },
    grid: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '14px',
        marginBottom: '28px',
    },
    card: {
        textAlign: 'left',
        padding: '18px',
        borderRadius: '8px',
        border: '1px solid #e2e4e9',
        backgroundColor: '#ffffff',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
    },
    iconWrap: {
        width: '38px',
        height: '38px',
        borderRadius: '8px',
        backgroundColor: '#eff6ff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
    },
    cardTitle: {
        fontSize: '15px',
        fontWeight: 600,
        color: '#1a1d23',
    },
    cardDesc: {
        fontSize: '12.5px',
        color: '#6b7280',
        lineHeight: 1.5,
    },
    restrictedNote: {
        fontSize: '11.5px',
        color: '#92400e',
        backgroundColor: '#fffbeb',
        border: '1px solid #fde68a',
        borderRadius: '4px',
        padding: '6px 8px',
        lineHeight: 1.4,
        marginTop: '2px',
    },
    listSection: {
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
        gap: '14px',
    },
    listCard: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '16px 18px',
        borderRadius: '8px',
        border: '1px solid #e2e4e9',
        backgroundColor: '#ffffff',
        cursor: 'pointer',
        textAlign: 'left',
    },
    listCardTitle: {
        fontSize: '14px',
        fontWeight: 600,
        color: '#1a1d23',
    },
    listCardHint: {
        fontSize: '12px',
        color: '#6b7280',
        marginTop: '2px',
    },
    countBadgeActive: {
        minWidth: '32px',
        padding: '4px 10px',
        borderRadius: '999px',
        backgroundColor: '#dcfce7',
        color: '#15803d',
        fontWeight: 700,
        fontSize: '13px',
        textAlign: 'center',
    },
    countBadgeEnded: {
        minWidth: '32px',
        padding: '4px 10px',
        borderRadius: '999px',
        backgroundColor: '#f3f4f6',
        color: '#4b5563',
        fontWeight: 700,
        fontSize: '13px',
        textAlign: 'center',
    },
};
