// 議題自動撤除規則(發起投票 / 七嘴八舌 / 社區組織討論共用)。
// 天數與人數門檻由系統管理員在「系統設置 > 撤除規則」調整,存在
// Firestore settings/autoExpire;儲存後立即套用,直到下次修改為止。
// 「參與人數」= 投票者 + 留言者(同一人只算一次)。

export type AutoExpireKind = 'vote' | 'chatter' | 'org';

export interface AutoExpireRule {
    days: number;
    minParticipants: number;
    applyVote: boolean;
    applyChatter: boolean;
    applyOrg: boolean;
    paused: boolean;
    updatedAt: number;
    updatedBy?: string;
}

export const DEFAULT_AUTO_EXPIRE_RULE: AutoExpireRule = {
    days: 10,
    minParticipants: 30,
    applyVote: true,
    applyChatter: true,
    applyOrg: true,
    paused: false,
    updatedAt: 0,
};

const DAY_MS = 24 * 60 * 60 * 1000;

// 用來辨識「系統自動撤除」的議題(新舊撤除原因文字都含這幾個字),
// 恢復功能只會恢復這類議題,不會動到管理員手動撤除或檢舉撤除的。
export const AUTO_EXPIRE_MARKER = '系統自動撤除';

export function autoExpireReason(rule: AutoExpireRule): string {
    return `發起超過${rule.days}日,參與人數未達${rule.minParticipants}人,${AUTO_EXPIRE_MARKER}。`;
}

export function isAutoRemoved(t: { removed?: boolean; removedReason?: string }): boolean {
    return !!t.removed && !!t.removedReason && t.removedReason.includes(AUTO_EXPIRE_MARKER);
}

export function ruleAppliesTo(rule: AutoExpireRule, kind: AutoExpireKind): boolean {
    if (rule.paused) return false;
    return kind === 'vote' ? rule.applyVote : kind === 'chatter' ? rule.applyChatter : rule.applyOrg;
}

/** 依目前規則判斷議題是否應被自動撤除。 */
export function shouldAutoExpire(
    createdAt: number,
    participantIds: Set<string> | string[],
    rule: AutoExpireRule = DEFAULT_AUTO_EXPIRE_RULE,
    kind: AutoExpireKind = 'vote'
): boolean {
    if (!ruleAppliesTo(rule, kind)) return false;
    const count = participantIds instanceof Set ? participantIds.size : new Set(participantIds).size;
    return Date.now() - createdAt >= rule.days * DAY_MS && count < rule.minParticipants;
}

export function countParticipants(voterIds: string[], replierIds: string[]): number {
    return new Set([...voterIds, ...replierIds]).size;
}

export function describeRule(rule: AutoExpireRule): string {
    if (rule.paused) return '自動撤除已暫停,所有議題都不會被系統撤除(管理員仍可手動撤除)。';
    const kinds = [rule.applyVote && '發起投票', rule.applyChatter && '七嘴八舌', rule.applyOrg && '社區組織討論'].filter(Boolean);
    if (kinds.length === 0) return '目前沒有任何議題類型套用自動撤除。';
    return `${kinds.join('、')}:發起超過 ${rule.days} 天,參與人數仍少於 ${rule.minParticipants} 人時,將自動撤除。`;
}
