import React from 'react';

export const CompanyFooter: React.FC = () => (
    <div style={styles.footer}>
        <div style={styles.line}>技鋒資訊</div>
        <div style={styles.line}>服務信箱:timmytseng@gmail.com</div>
    </div>
);

const styles: Record<string, React.CSSProperties> = {
    footer: {
        textAlign: 'center',
        padding: '24px 20px 8px',
        borderTop: '1px solid #e2e4e9',
        marginTop: '32px',
    },
    line: {
        fontSize: '12px',
        color: '#9ca3af',
        lineHeight: 1.6,
    },
};
