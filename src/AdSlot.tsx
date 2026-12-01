import React from 'react';

// Reserved slot for Google AdSense (or any ad network) placement.
// Drop the real <ins class="adsbygoogle" ...> tag (and the AdSense script in
// index.html) in here once the AdSense account is approved — this component
// just reserves consistent layout space across every page so ads can be
// turned on without reshuffling the UI.
interface AdSlotProps {
    label?: string; // shown only as a placeholder hint in development
    height?: number;
}

export const AdSlot: React.FC<AdSlotProps> = ({ label = '廣告', height = 90 }) => (
    <div style={{ ...styles.slot, minHeight: `${height}px` }}>
        <span style={styles.label}>{label}</span>
        {/*
          TODO: Replace this placeholder with your real AdSense unit, e.g.:
          <ins className="adsbygoogle"
               style={{ display: 'block' }}
               data-ad-client="ca-pub-XXXXXXXXXXXXXXXX"
               data-ad-slot="XXXXXXXXXX"
               data-ad-format="auto"
               data-full-width-responsive="true" />
          and call (window.adsbygoogle = window.adsbygoogle || []).push({}) on mount.
        */}
    </div>
);

const styles: Record<string, React.CSSProperties> = {
    slot: {
        width: '100%',
        boxSizing: 'border-box',
        border: '1px dashed #d1d5db',
        borderRadius: '8px',
        backgroundColor: '#f9fafb',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        margin: '20px 0',
    },
    label: {
        fontSize: '11.5px',
        color: '#9ca3af',
        fontWeight: 500,
    },
};
