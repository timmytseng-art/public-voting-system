import React from 'react';
import type { UserProfile, ViewName } from './types';
import { isCurrentlyRestricted, formatRestrictionUntil } from './permissions';
import { isGoogleSignedIn, signOutGoogle } from './firebase';

interface NavBarProps {
    profile: UserProfile;
    current: ViewName;
    onNavigate: (view: ViewName) => void;
    onRequestGoogleSignIn: () => void;
    onSignedOut: () => void;
}

const NAV_ITEMS: { key: ViewName; label: string }[] = [
    { key: 'home', label: '主頁' },
    { key: 'organizations', label: '社區組織' },
    { key: 'chatter', label: '七嘴八舌' },
    { key: 'planet', label: '技鋒星球' },
    { key: 'admin', label: '系統設置' },
];

export const NavBar: React.FC<NavBarProps> = ({ profile, current, onNavigate, onRequestGoogleSignIn, onSignedOut }) => {
    const isTopLevel = (key: ViewName) => {
        if (key === 'home') return current === 'home' || current === 'activeVotes' || current === 'endedVotes' || current === 'createVote' || current === 'voteDetail';
        if (key === 'organizations') return current === 'organizations' || current === 'orgDetail' || current === 'orgThread';
        if (key === 'chatter') return current === 'chatter' || current === 'chatterList' || current === 'chatterDetail';
        if (key === 'planet') return current === 'planet';
        if (key === 'admin') return current === 'admin';
        return false;
    };

    const signedIn = isGoogleSignedIn();

    const handleSignOut = async () => {
        await signOutGoogle();
        onSignedOut();
    };

    return (
        <div style={styles.bar}>
            <div style={styles.left}>
                <span style={styles.brand}>大眾投票表決系統</span>
                <nav style={styles.nav}>
                    {NAV_ITEMS.map((item) => (
                        <button
                            key={item.key}
                            type="button"
                            onClick={() => onNavigate(item.key)}
                            style={isTopLevel(item.key) ? styles.navBtnActive : styles.navBtn}
                        >
                            {item.label}
                        </button>
                    ))}
                </nav>
            </div>
            <div style={styles.right}>
                {isCurrentlyRestricted(profile) && (
                    <span style={styles.suspendedTag}>
                        限制中
                        {profile.restrictedUntil ? `(至 ${formatRestrictionUntil(profile.restrictedUntil)})` : ''}
                    </span>
                )}
                <span style={styles.userInfo}>
                    {profile.displayName} · {profile.city}
                    {profile.district}
                </span>
                {signedIn ? (
                    <button type="button" style={styles.authBtn} onClick={handleSignOut}>
                        登出
                    </button>
                ) : (
                    <button type="button" style={styles.authBtnPrimary} onClick={onRequestGoogleSignIn}>
                        Google 登入
                    </button>
                )}
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    bar: {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 20px',
        borderBottom: '1px solid #e2e4e9',
        backgroundColor: '#ffffff',
        flexWrap: 'wrap',
        gap: '8px',
    },
    left: {
        display: 'flex',
        alignItems: 'center',
        gap: '20px',
        flexWrap: 'wrap',
    },
    brand: {
        fontSize: '15px',
        fontWeight: 700,
        color: '#1a1d23',
        whiteSpace: 'nowrap',
    },
    nav: {
        display: 'flex',
        gap: '4px',
        flexWrap: 'wrap',
    },
    navBtn: {
        padding: '6px 12px',
        fontSize: '13px',
        fontWeight: 500,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: 'transparent',
        color: '#4b5563',
        cursor: 'pointer',
    },
    navBtnActive: {
        padding: '6px 12px',
        fontSize: '13px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#eff6ff',
        color: '#2563eb',
        cursor: 'pointer',
    },
    right: {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
    },
    userInfo: {
        fontSize: '13px',
        color: '#6b7280',
        whiteSpace: 'nowrap',
    },
    suspendedTag: {
        fontSize: '12px',
        fontWeight: 600,
        color: '#b91c1c',
        backgroundColor: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    authBtn: {
        padding: '6px 14px',
        fontSize: '12.5px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#4b5563',
        cursor: 'pointer',
    },
    authBtnPrimary: {
        padding: '6px 14px',
        fontSize: '12.5px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
};
