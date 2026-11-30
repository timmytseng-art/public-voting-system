// Shared auto-removal rule across all three topic kinds (發起投票 /
// 七嘴八舌 / 社區組織討論): if a topic is still below the participation
// threshold 10 days after it was created, it is automatically withdrawn.
// "Participation" is intentionally generous — it counts anyone who voted
// AND anyone who left a reply, de-duplicated by user id — so a topic with
// a lively discussion but few formal votes (or vice versa) is not
// penalized unfairly.

export const AUTO_EXPIRE_WINDOW_MS = 10 * 24 * 60 * 60 * 1000; // 10 days
export const AUTO_EXPIRE_MIN_PARTICIPANTS = 30;

export const AUTO_EXPIRE_REASON = '發起超過10日,參與人數未達30人,系統自動撤除。';

/**
 * Returns true when a topic created `createdAt` with the given set of
 * distinct participant user ids should be auto-removed right now.
 * Pass in a de-duplicated union of "voted" + "replied" user ids.
 */
export function shouldAutoExpire(createdAt: number, participantIds: Set<string> | string[]): boolean {
    const count = participantIds instanceof Set ? participantIds.size : new Set(participantIds).size;
    const age = Date.now() - createdAt;
    return age >= AUTO_EXPIRE_WINDOW_MS && count < AUTO_EXPIRE_MIN_PARTICIPANTS;
}

/** Merges voter ids and replier ids into one de-duplicated participant count. */
export function countParticipants(voterIds: string[], replierIds: string[]): number {
    return new Set([...voterIds, ...replierIds]).size;
}
