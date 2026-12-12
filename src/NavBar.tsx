import React from 'react';
import type { UserProfile, ViewName } from './types';
import { isCurrentlyRestricted, formatRestrictionUntil } from './permissions';
import { isGoogleSignedIn, signOutGoogle } from './firebase';
import { detectInAppBrowser } from './platform';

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
            <img src="brand-logo.png" alt="技鋒資通" style={styles.logo} />
            <div style={styles.brand}>大眾投票表決系統</div>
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
            <div style={styles.userRow}>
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
                    <button type="button" style={styles.authBtnPrimary} onClick={() => {
                            if (detectInAppBrowser()) {
                                window.alert('目前是在 App 內建瀏覽器(例如 LINE)中,Google 不允許在這裡登入。請點右上角選單,改用 Chrome 或 Safari 開啟本頁後再登入。');
                                return;
                            }
                            onRequestGoogleSignIn();
                        }}>
                        Google 登入
                    </button>
                )}
            </div>
        </div>
    );
};

const navBtnBase: React.CSSProperties = {
    padding: '4px 9px',
    fontSize: '13px',
    border: 'none',
    borderRadius: '6px',
    cursor: 'pointer',
};

const styles: Record<string, React.CSSProperties> = {
    bar: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        textAlign: 'center',
        padding: '14px 16px 10px',
        borderBottom: '1px solid #e2e4e9',
        backgroundColor: '#ffffff',
    },
    logo: { height: '38px', width: 'auto', display: 'block', marginBottom: '6px' },
    brand: { fontSize: '16px', fontWeight: 700, color: '#1a2a4a', letterSpacing: '1px' },
    nav: { display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap', marginTop: '10px' },
    navBtn: { ...navBtnBase, fontWeight: 500, backgroundColor: 'transparent', color: '#4b5563' },
    navBtnActive: { ...navBtnBase, fontWeight: 600, backgroundColor: '#eff6ff', color: '#2563eb' },
    userRow: { display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', flexWrap: 'wrap', marginTop: '8px' },
    userInfo: { fontSize: '11.5px', color: '#9ca3af' },
    suspendedTag: {
        fontSize: '11px',
        fontWeight: 600,
        color: '#b91c1c',
        backgroundColor: '#fef2f2',
        border: '1px solid #fecaca',
        borderRadius: '4px',
        padding: '2px 8px',
    },
    authBtn: { padding: '4px 10px', fontSize: '12px', fontWeight: 600, border: '1px solid #d1d5db', borderRadius: '6px', backgroundColor: '#fff', color: '#374151', cursor: 'pointer' },
    authBtnPrimary: { padding: '4px 10px', fontSize: '12px', fontWeight: 600, border: 'none', borderRadius: '6px', backgroundColor: '#2563eb', color: '#fff', cursor: 'pointer' },
};
