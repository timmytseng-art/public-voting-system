import React from 'react';

export const LoadingState: React.FC<{ label?: string }> = ({ label = '載入中...' }) => (
    <div style={styles.center}>
        <div style={styles.spinner} />
        <span style={styles.label}>{label}</span>
    </div>
);

export const EmptyState: React.FC<{ title: string; hint?: string }> = ({ title, hint }) => (
    <div style={styles.center}>
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.5">
            <circle cx="12" cy="12" r="9" />
            <path d="M9 10h.01M15 10h.01M9 15c.8-.67 1.8-1 3-1s2.2.33 3 1" />
        </svg>
        <span style={styles.emptyTitle}>{title}</span>
        {hint && <span style={styles.label}>{hint}</span>}
    </div>
);

export const ErrorBanner: React.FC<{ message: string }> = ({ message }) => (
    <div style={styles.errorBanner}>{message}</div>
);

const styles: Record<string, React.CSSProperties> = {
    center: {
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '10px',
        padding: '48px 20px',
        color: '#6b7280',
    },
    spinner: {
        width: '28px',
        height: '28px',
        border: '3px solid #e5e7eb',
        borderTopColor: '#2563eb',
        borderRadius: '50%',
        animation: 'qw-spin 0.8s linear infinite',
    },
    label: {
        fontSize: '13px',
        color: '#6b7280',
    },
    emptyTitle: {
        fontSize: '14px',
        fontWeight: 600,
        color: '#4b5563',
    },
    errorBanner: {
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        border: '1px solid #fecaca',
        borderRadius: '6px',
        padding: '10px 14px',
        fontSize: '13px',
        margin: '12px 20px',
    },
};

if (typeof document !== 'undefined' && !document.getElementById('qw-spin-style')) {
    const styleTag = document.createElement('style');
    styleTag.id = 'qw-spin-style';
    styleTag.textContent = '@keyframes qw-spin { to { transform: rotate(360deg); } }';
    document.head.appendChild(styleTag);
}
