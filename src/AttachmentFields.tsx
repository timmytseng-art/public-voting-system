import React, { useRef, useState } from 'react';
import { compressImageFile, MAX_SOURCE_IMAGE_BYTES } from './imageUtils';

// Shared "連結路徑 + 附圖" input block for 發起投票 and 社區組織 (both support
// one optional link and one optional image). ChatterListScreen uses only
// the link portion — see LinkField below — since 七嘴八舌 does not support
// image attachments.

interface AttachmentFieldsProps {
    linkUrl: string;
    onLinkChange: (url: string) => void;
    imageDataUrl: string;
    onImageChange: (dataUrl: string) => void;
    onError: (message: string) => void;
}

export const AttachmentFields: React.FC<AttachmentFieldsProps> = ({
    linkUrl,
    onLinkChange,
    imageDataUrl,
    onImageChange,
    onError,
}) => {
    const [compressing, setCompressing] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            onError('請選擇圖片檔案');
            return;
        }
        if (file.size > MAX_SOURCE_IMAGE_BYTES) {
            onError('圖片檔案過大,請選擇較小的檔案');
            return;
        }
        setCompressing(true);
        try {
            const compressed = await compressImageFile(file);
            onImageChange(compressed);
        } catch (err) {
            onError(err instanceof Error ? err.message : '圖片處理失敗');
        } finally {
            setCompressing(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    return (
        <>
            <label style={styles.label}>連結路徑(選填)</label>
            <input
                style={styles.input}
                value={linkUrl}
                onChange={(e) => onLinkChange(e.target.value)}
                placeholder="https://..."
            />

            <label style={styles.label}>附圖(選填,限 1 張)</label>
            {imageDataUrl ? (
                <div style={styles.imagePreviewWrap}>
                    <img src={imageDataUrl} alt="附圖預覽" style={styles.imagePreview} />
                    <button type="button" style={styles.removeImageBtn} onClick={() => onImageChange('')}>
                        移除圖片
                    </button>
                </div>
            ) : (
                <>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileSelect}
                        style={styles.fileInput}
                        disabled={compressing}
                    />
                    {compressing && <div style={styles.compressingHint}>圖片處理中...</div>}
                </>
            )}
        </>
    );
};

// Link-only variant for 七嘴八舌, which does not support image attachments.
export const LinkOnlyField: React.FC<{ linkUrl: string; onLinkChange: (url: string) => void }> = ({
    linkUrl,
    onLinkChange,
}) => (
    <>
        <label style={styles.label}>連結路徑(選填)</label>
        <input
            style={styles.input}
            value={linkUrl}
            onChange={(e) => onLinkChange(e.target.value)}
            placeholder="https://..."
        />
    </>
);

const styles: Record<string, React.CSSProperties> = {
    label: { display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#374151', margin: '8px 0 5px' },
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
    fileInput: {
        width: '100%',
        fontSize: '13px',
        color: '#374151',
    },
    compressingHint: { fontSize: '12px', color: '#6b7280', marginTop: '6px' },
    imagePreviewWrap: {
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        alignItems: 'flex-start',
    },
    imagePreview: {
        maxWidth: '100%',
        maxHeight: '220px',
        borderRadius: '6px',
        border: '1px solid #e2e4e9',
        display: 'block',
    },
    removeImageBtn: {
        padding: '6px 12px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '6px',
        backgroundColor: '#fef2f2',
        color: '#b91c1c',
        cursor: 'pointer',
    },
};
