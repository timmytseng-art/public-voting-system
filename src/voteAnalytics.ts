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
}

export interface BreakdownSlice {
    name: string; // the category value, e.g. "25-34" or "男"
    agreeCount: number;
    opposeCount: number;
}

function dimensionValue(profile: UserProfile | undefined, dimension: AnalyticsDimension): string {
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
