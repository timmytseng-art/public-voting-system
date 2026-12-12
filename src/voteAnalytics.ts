// Shared statistics helpers for the vote-trend dashboard (即時看板),
// used by both 發起投票 (VoteTopic + VoteBallot) and 七嘴八舌
// (ChatterTopic + ChatterBallot). Cross-references each ballot's voter
// with their profile (age/gender/city/occupation) to build a breakdown.

import type { UserProfile } from './types';

export type AnalyticsDimension = 'age' | 'gender' | 'city' | 'occupation';

export const DIMENSION_LABELS: Record<AnalyticsDimension, string> = {
    age: '年齡',
    gender: '性別',
    city: '地區',
    occupation: '職業',
};

export interface BallotLike {
    userId: string;
    stance: 'agree' | 'oppose';
    optionId?: string; // 單選制(2~5 項)時用來分辨投給哪個選項
}

export interface BreakdownSlice {
    name: string; // the category value, e.g. "25-34" or "男"
    agreeCount: number;
    opposeCount: number;
}

export function dimensionValue(profile: UserProfile | undefined, dimension: AnalyticsDimension): string {
    if (!profile) return '未知';
    switch (dimension) {
        case 'age':
            return profile.age || '未知';
        case 'gender':
            return profile.gender || '未透露';
        case 'city':
            return profile.city || '未知';
        case 'occupation':
            return (profile.occupation as string) || '未知';
        default:
            return '未知';
    }
}

// Groups ballots by the chosen dimension, counting agree/oppose separately
// within each category. `profiles` should already contain every voter's
// profile (see loadProfilesByIds) — ballots whose voter profile is missing
// are grouped under "未知" rather than dropped, so totals still add up.
export function buildBreakdown(
    ballots: BallotLike[],
    profiles: Map<string, UserProfile>,
    dimension: AnalyticsDimension
): BreakdownSlice[] {
    const buckets = new Map<string, { agree: number; oppose: number }>();
    for (const b of ballots) {
        const profile = profiles.get(b.userId);
        const key = dimensionValue(profile, dimension);
        const bucket = buckets.get(key) || { agree: 0, oppose: 0 };
        if (b.stance === 'agree') bucket.agree++;
        else bucket.oppose++;
        buckets.set(key, bucket);
    }
    return Array.from(buckets.entries())
        .map(([name, counts]) => ({ name, agreeCount: counts.agree, opposeCount: counts.oppose }))
        .sort((a, b) => b.agreeCount + b.opposeCount - (a.agreeCount + a.opposeCount));
}

// ---------- 單選制(2~5 個選項)統計 ----------
export interface OptionLike {
    id: string;
    label: string;
}

export interface MultiOptionBreakdown {
    groups: string[]; // 族群名稱(依總票數由多到少)
    // counts[groupIndex][optionIndex] = 票數
    counts: number[][];
    optionTotals: number[];
}

export function buildMultiOptionBreakdown(
    ballots: BallotLike[],
    profiles: Map<string, UserProfile>,
    dimension: AnalyticsDimension,
    options: OptionLike[]
): MultiOptionBreakdown {
    const idx = new Map(options.map((o, i) => [o.id, i]));
    const buckets = new Map<string, number[]>();
    const optionTotals = options.map(() => 0);
    for (const b of ballots) {
        const oi = b.optionId !== undefined ? idx.get(b.optionId) : undefined;
        if (oi === undefined) continue;
        const key = dimensionValue(profiles.get(b.userId), dimension);
        const row = buckets.get(key) || options.map(() => 0);
        row[oi]++;
        optionTotals[oi]++;
        buckets.set(key, row);
    }
    const entries = Array.from(buckets.entries()).sort(
        (a, b) => b[1].reduce((s, n) => s + n, 0) - a[1].reduce((s, n) => s + n, 0)
    );
    return { groups: entries.map((e) => e[0]), counts: entries.map((e) => e[1]), optionTotals };
}
