import React, { useEffect, useRef, useState } from 'react';
import Highcharts from 'highcharts';
import type { UserProfile } from './types';
import { loadProfilesByIds, describeError } from './storage';
import { buildBreakdown, DIMENSION_LABELS, type AnalyticsDimension, type BallotLike, type BreakdownSlice } from './voteAnalytics';
import { LoadingState, ErrorBanner, EmptyState } from './Common';

const DIMENSIONS: AnalyticsDimension[] = ['age', 'gender', 'city', 'occupation'];

interface VoteTrendDashboardProps {
    ballots: BallotLike[];
}

// 即時看板:投完票才能看到的投票趨勢分析。依年齡/性別/地區/職業切換,
// 每個維度用兩張併排的圓餅圖呈現 —— 左邊「同意」各分類佔比,右邊
// 「反對」各分類佔比。共用於發起投票與七嘴八舌(兩者的 ballot 都只有
// userId + stance,型別相容,呼叫端各自傳入對應的票數陣列即可)。
export const VoteTrendDashboard: React.FC<VoteTrendDashboardProps> = ({ ballots }) => {
    const [profiles, setProfiles] = useState<Map<string, UserProfile> | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [dimension, setDimension] = useState<AnalyticsDimension>('age');

    const agreeChartRef = useRef<HTMLDivElement>(null);
    const opposeChartRef = useRef<HTMLDivElement>(null);
    const agreeChartInstance = useRef<Highcharts.Chart | null>(null);
    const opposeChartInstance = useRef<Highcharts.Chart | null>(null);

    useEffect(() => {
        (async () => {
            setLoading(true);
            setError(null);
            try {
                const ids = ballots.map((b) => b.userId);
                setProfiles(await loadProfilesByIds(ids));
            } catch (e) {
                setError(describeError(e));
            } finally {
                setLoading(false);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [ballots.length]);

    const breakdown: BreakdownSlice[] = profiles ? buildBreakdown(ballots, profiles, dimension) : [];

    useEffect(() => {
        if (!profiles) return;
        const commonColors = ['#2563eb', '#f97316', '#22c55e', '#a855f7', '#ec4899', '#06b6d4', '#84cc16', '#f59e0b'];

        // NOTE: do NOT also call .destroy() here before creating a new
        // chart — this effect's own cleanup function (the `return () =>
        // {...}` below) already destroys both chart instances every time
        // this effect re-runs (dimension changes) or the component
        // unmounts, and React always runs that cleanup BEFORE running the
        // next effect. Calling .destroy() a second time on an instance
        // that was just destroyed throws inside Highcharts (its internal
        // DOM references are already torn down), which crashed the whole
        // dashboard when switching dimensions — "依年齡" worked only
        // because that first run had no prior instance to double-destroy.
        if (agreeChartRef.current) {
            agreeChartInstance.current = Highcharts.chart(agreeChartRef.current, {
                chart: { type: 'pie', backgroundColor: 'transparent' },
                title: { text: '同意票分布', style: { fontSize: '13px' } },
                colors: commonColors,
                tooltip: { pointFormat: '{series.name}: <b>{point.y}</b> 票 ({point.percentage:.1f}%)' },
                plotOptions: {
                    pie: {
                        innerSize: '45%',
                        dataLabels: { enabled: true, format: '{point.name}: {point.percentage:.0f}%' },
                    },
                },
                series: [
                    {
                        name: '同意',
                        type: 'pie' as const,
                        data: breakdown
                            .filter((b) => b.agreeCount > 0)
                            .map((b) => ({ name: b.name, y: b.agreeCount })),
                    },
                ],
                credits: { enabled: false },
            });
        }
        if (opposeChartRef.current) {
            opposeChartInstance.current = Highcharts.chart(opposeChartRef.current, {
                chart: { type: 'pie', backgroundColor: 'transparent' },
                title: { text: '反對票分布', style: { fontSize: '13px' } },
                colors: commonColors,
                tooltip: { pointFormat: '{series.name}: <b>{point.y}</b> 票 ({point.percentage:.1f}%)' },
                plotOptions: {
                    pie: {
                        innerSize: '45%',
                        dataLabels: { enabled: true, format: '{point.name}: {point.percentage:.0f}%' },
                    },
                },
                series: [
                    {
                        name: '反對',
                        type: 'pie' as const,
                        data: breakdown
                            .filter((b) => b.opposeCount > 0)
                            .map((b) => ({ name: b.name, y: b.opposeCount })),
                    },
                ],
                credits: { enabled: false },
            });
        }
        return () => {
            agreeChartInstance.current?.destroy();
            opposeChartInstance.current?.destroy();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [profiles, dimension]);

    if (loading) return <LoadingState label="載入投票趨勢中..." />;
    if (error) return <ErrorBanner message={error} />;
    if (ballots.length === 0) return <EmptyState title="目前尚無投票資料" />;

    const totalAgree = ballots.filter((b) => b.stance === 'agree').length;
    const totalOppose = ballots.filter((b) => b.stance === 'oppose').length;

    return (
        <div style={styles.card}>
            <div style={styles.headerRow}>
                <h3 style={styles.title}>投票趨勢即時看板</h3>
                <span style={styles.totalTag}>
                    總票數 {ballots.length}(同意 {totalAgree} · 反對 {totalOppose})
                </span>
            </div>
            <div style={styles.dimensionRow}>
                {DIMENSIONS.map((d) => (
                    <button
                        key={d}
                        type="button"
                        style={dimension === d ? styles.dimBtnActive : styles.dimBtn}
                        onClick={() => setDimension(d)}
                    >
                        依{DIMENSION_LABELS[d]}
                    </button>
                ))}
            </div>
            <div style={styles.chartsRow}>
                <div ref={agreeChartRef} style={styles.chartBox} />
                <div ref={opposeChartRef} style={styles.chartBox} />
            </div>
        </div>
    );
};

const styles: Record<string, React.CSSProperties> = {
    card: {
        border: '1px solid #e2e4e9',
        borderRadius: '8px',
        backgroundColor: '#fff',
        padding: '14px',
        marginBottom: '18px',
    },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' },
    title: { fontSize: '14px', fontWeight: 700, color: '#1a1d23', margin: 0 },
    totalTag: { fontSize: '12px', color: '#6b7280' },
    dimensionRow: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' },
    dimBtn: {
        padding: '5px 12px',
        fontSize: '12.5px',
        fontWeight: 600,
        border: '1px solid #d1d5db',
        borderRadius: '999px',
        backgroundColor: '#fff',
        color: '#4b5563',
        cursor: 'pointer',
    },
    dimBtnActive: {
        padding: '5px 12px',
        fontSize: '12.5px',
        fontWeight: 600,
        border: '1px solid #2563eb',
        borderRadius: '999px',
        backgroundColor: '#eff6ff',
        color: '#2563eb',
        cursor: 'pointer',
    },
    chartsRow: { display: 'flex', gap: '10px', flexWrap: 'wrap' },
    chartBox: { flex: '1 1 260px', minWidth: '240px', height: '260px' },
};
