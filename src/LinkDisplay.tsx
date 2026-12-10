import React from 'react';

export const LinkDisplay: React.FC<{ url?: string }> = ({ url }) => {
    if (!url) return null;
    return (
        <a href={url} target="_blank" rel="noopener noreferrer" style={styles.link}>
            {url}
        </a>
    );
};

const styles: Record<string, React.CSSProperties> = {
    link: {
        display: 'inline-block',
        fontSize: '13px',
        color: '#2563eb',
        wordBreak: 'break-all',
        marginTop: '6px',
    },
};
