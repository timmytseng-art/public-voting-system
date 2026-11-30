import React, { useEffect, useState } from 'react';
import { getPostingRules } from './storage';
import { DEFAULT_POSTING_RULES_CONTENT } from './types';

interface RulesAgreementModalProps {
    onAgree: () => void;
    onCancel: () => void;
}

// Must-agree 版規 dialog shown every time a user tries to start a new
// topic (vote / chatter / org thread). Agreeing lets the caller proceed
// with submission; declining just closes the dialog — the user can still
// vote/comment on existing topics, they just can't post this new one.
export const RulesAgreementModal: React.FC<RulesAgreementModalProps> = ({ onAgree, onCancel }) => {
    const [content, setContent] = useState(DEFAULT_POSTING_RULES_CONTENT);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        (async () => {
            try {
                const rules = await getPostingRules();
                setContent(rules.content);
            } catch {
                // fall back to the built-in default text already in state
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    return (
        <div style={styles.overlay} onClick={onCancel}>
            <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
                <h2 style={styles.title}>發表前請詳閱版規</h2>
                <p style={styles.subtitle}>發起議題前,請先閱讀並同意以下版規;若不同意,您仍可對現有議題投票或留言。</p>
                <div style={styles.rulesBox}>
                    {loading ? (
                        <span style={styles.loadingText}>載入版規中...</span>
                    ) : (
                        content.split('\n').map((line, i) => (
                            <p key={i} style={styles.ruleLine}>
                                {line}
                            </p>
                        ))
                    )}
                </div>
                <div style={styles.actionRow}>
                    <button type="button" style={styles.cancelBtn} onClick={onCancel}>
                        不同意
                    </button>
                    <button type="button" style={styles.agreeBtn} onClick={onAgree} disabled={loading}>
                        我已閱讀並同意
                    </button>
                </div>
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    overlay: {
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        padding: '20px',
    },
    dialog: {
        backgroundColor: '#fff',
        borderRadius: '10px',
        padding: '22px',
        maxWidth: '440px',
        width: '100%',
        boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
    },
    title: { fontSize: '17px', fontWeight: 700, color: '#1a1d23', margin: '0 0 8px' },
    subtitle: { fontSize: '13px', color: '#6b7280', lineHeight: 1.6, margin: '0 0 14px' },
    rulesBox: {
        border: '1px solid #e2e4e9',
        borderRadius: '8px',
        backgroundColor: '#f9fafb',
        padding: '12px 14px',
        maxHeight: '220px',
        overflowY: 'auto',
        marginBottom: '18px',
    },
    ruleLine: { fontSize: '13.5px', color: '#374151', lineHeight: 1.8, margin: '4px 0' },
    loadingText: { fontSize: '13px', color: '#9ca3af' },
    actionRow: { display: 'flex', gap: '10px' },
    cancelBtn: {
        flex: 1,
        padding: '11px',
        fontSize: '13.5px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '6px',
        backgroundColor: '#fff',
        color: '#374151',
        cursor: 'pointer',
    },
    agreeBtn: {
        flex: 1,
        padding: '11px',
        fontSize: '13.5px',
        fontWeight: 600,
        border: 'none',
        borderRadius: '6px',
        backgroundColor: '#2563eb',
        color: '#fff',
        cursor: 'pointer',
    },
};
