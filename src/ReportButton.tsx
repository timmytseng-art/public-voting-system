import React, { useState } from 'react';
import type { ReportTargetKind, UserProfile } from './types';
import { getUserReport, listReportsForTarget, saveReport, describeError } from './storage';
import { canReport } from './permissions';

const REPORT_THRESHOLD = 10; // > 10 distinct reporters escalates to admin review

interface ReportButtonProps {
    targetKind: ReportTargetKind;
    targetId: string;
    profile: UserProfile;
}

// Small inline "檢舉" control usable next to any vote topic, chatter topic,
// or org thread. Requires a Google-linked identity (anti-abuse) across all
// three kinds, including chatter, which otherwise stays fully anonymous.
// Once a target accumulates more than REPORT_THRESHOLD distinct reporters,
// it is NOT auto-removed — it is only flagged for the system admin to
// review in 系統設置, matching the "超過10人檢舉...由系統管理員撤除" rule.
export const ReportButton: React.FC<ReportButtonProps> = ({ targetKind, targetId, profile }) => {
    const [reported, setReported] = useState<boolean | null>(null); // null = not checked yet
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [count, setCount] = useState<number | null>(null);

    const ensureChecked = async () => {
        if (reported !== null) return;
        try {
            const mine = await getUserReport(targetKind, targetId, profile.userId);
            setReported(!!mine);
        } catch {
            setReported(false);
        }
    };

    React.useEffect(() => {
        ensureChecked();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [targetKind, targetId]);

    if (!canReport(profile)) return null; // Google sign-in required to report

    const handleReport = async () => {
        if (reported) return;
        setBusy(true);
        setError(null);
        try {
            await saveReport({
                id: `${targetKind}:${targetId}:${profile.userId}`,
                targetKind,
                targetId,
                reporterId: profile.userId,
                createdAt: Date.now(),
            });
            setReported(true);
            const all = await listReportsForTarget(targetKind, targetId);
            setCount(all.length);
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    return (
        <span style={styles.wrap}>
            <button
                type="button"
                style={reported ? styles.btnDone : styles.btn}
                onClick={handleReport}
                disabled={busy || !!reported}
                title="檢舉此議題"
            >
                {reported ? '已檢舉' : busy ? '送出中...' : '🚩 檢舉'}
            </button>
            {count !== null && <span style={styles.countTag}>{count} 人已檢舉</span>}
            {error && <span style={styles.errorTag}>{error}</span>}
        </span>
    );
};

export { REPORT_THRESHOLD };

const styles: Record<string, React.CSSProperties> = {
    wrap: { display: 'inline-flex', alignItems: 'center', gap: '6px' },
    btn: {
        padding: '4px 10px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #fecaca',
        borderRadius: '999px',
        backgroundColor: '#fff',
        color: '#b91c1c',
        cursor: 'pointer',
    },
    btnDone: {
        padding: '4px 10px',
        fontSize: '12px',
        fontWeight: 600,
        border: '1px solid #e2e4e9',
        borderRadius: '999px',
        backgroundColor: '#f3f4f6',
        color: '#9ca3af',
        cursor: 'default',
    },
    countTag: { fontSize: '11.5px', color: '#9ca3af' },
    errorTag: { fontSize: '11.5px', color: '#b91c1c' },
};
