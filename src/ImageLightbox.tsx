import React from 'react';

// Click-to-expand full-size image viewer. The thumbnail shown inline on a
// detail page opens this overlay at full resolution (bounded to the
// viewport) when clicked; clicking the overlay closes it again.
interface ImageLightboxProps {
    src: string;
    alt?: string;
}

export const ImageThumbnailWithLightbox: React.FC<ImageLightboxProps> = ({ src, alt = '附圖' }) => {
    const [open, setOpen] = React.useState(false);

    return (
        <>
            <img
                src={src}
                alt={alt}
                style={styles.thumbnail}
                onClick={() => setOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') setOpen(true);
                }}
            />
            {open && (
                <div style={styles.overlay} onClick={() => setOpen(false)}>
                    <img src={src} alt={alt} style={styles.fullImage} />
                </div>
            )}
        </>
    );
};

const styles: Record<string, React.CSSProperties> = {
    thumbnail: {
        maxWidth: '100%',
        maxHeight: '260px',
        borderRadius: '6px',
        border: '1px solid #e2e4e9',
        display: 'block',
        cursor: 'zoom-in',
        marginTop: '8px',
    },
    overlay: {
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        cursor: 'zoom-out',
        padding: '24px',
        boxSizing: 'border-box',
    },
    fullImage: {
        maxWidth: '100%',
        maxHeight: '100%',
        objectFit: 'contain',
        borderRadius: '4px',
    },
};
