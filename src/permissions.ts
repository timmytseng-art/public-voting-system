// Centralized restriction/permission checks.
// A user can be "restricted" (管制中): cannot post comments/replies, start
// votes, or create/join organizations — but CAN still cast ballots on
// existing votes and view everything. This applies uniformly whether the
// restriction came from the new expiring-restriction flow or a legacy
// indefinite isSuspended=true record (no restrictedUntil set).

import type { UserProfile } from './types';

export function isCurrentlyRestricted(profile: UserProfile): boolean {
    if (!profile.isSuspended) return false;
    // Legacy indefinite restriction: isSuspended=true with no expiry set.
    if (profile.restrictedUntil === undefined || profile.restrictedUntil === null) {
        return true;
    }
    return profile.restrictedUntil > Date.now();
}

export function canPostOrCreate(profile: UserProfile): boolean {
    return !isCurrentlyRestricted(profile);
}

// Voting (casting a ballot) and viewing are always allowed, even while
// restricted — kept as an explicit named check for clarity at call sites.
export function canVoteOrView(_profile: UserProfile): boolean {
    return true;
}

// Topic creators are the default moderator ("議題管理員") of their own
// topic: they can withdraw/remove it early and delete other people's
// replies underneath it. The system admin (SUPER_ADMIN_EMAIL) can moderate
// every topic regardless of who created it.
export function canModerateTopic(profile: UserProfile, creatorId: string): boolean {
    return profile.isAdmin === true || profile.userId === creatorId;
}

// Reporting requires a Google-linked identity (anti-abuse), across all
// three topic kinds, including chatter (which otherwise stays anonymous).
export function canReport(profile: UserProfile): boolean {
    return !!profile.googleUid;
}

export function formatRestrictionUntil(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

export const RESTRICTION_DURATIONS: { label: string; months: number }[] = [
    { label: '1 個月', months: 1 },
    { label: '2 個月', months: 2 },
    { label: '3 個月', months: 3 },
];

export function computeRestrictionExpiry(months: number): number {
    const d = new Date();
    d.setMonth(d.getMonth() + months);
    return d.getTime();
}
