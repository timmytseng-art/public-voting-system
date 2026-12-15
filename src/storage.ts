// Storage layer: Firestore implementation (replaces Quick Page Storage).
// "Shared" collections = visible to everyone (votes, orgs, discussions).
// "Private" collection = per-user profile, scoped by document id = userId.

import {
    doc,
    getDoc,
    setDoc,
    deleteDoc,
    collection,
    getDocs,
    query,
    where,
} from 'firebase/firestore';
import { db, authReady } from './firebase';
import type {
    UserProfile,
    VoteTopic,
    VoteBallot,
    Organization,
    OrgThread,
    OrgReply,
    OrgJoinRequest,
    ChatterTopic,
    ChatterReply,
    ChatterBallot,
    Report,
    ReportTargetKind,
    PostingRules,
    PlanetApp,
    PlanetAppImage,
    Sponsorship,
    PlanetSettings,
    Feedback,
} from './types';
import { DEFAULT_POSTING_RULES_CONTENT, DEFAULT_PLANET_SETTINGS } from './types';
import {
    shouldAutoExpire,
    autoExpireReason,
    isAutoRemoved,
    DEFAULT_AUTO_EXPIRE_RULE,
    type AutoExpireRule,
    type AutoExpireKind,
} from './autoExpire';

const COLLECTIONS = {
    PROFILE: 'user-profile',
    VOTES: 'vote-topics',
    BALLOTS: 'vote-ballots',
    ORGS: 'organizations',
    ORG_THREADS: 'org-threads',
    ORG_REPLIES: 'org-replies',
    CHATTER: 'chatter-topics',
    CHATTER_REPLIES: 'chatter-replies',
    MODERATION: 'moderation',
    CHATTER_BALLOTS: 'chatter-ballots',
    REPORTS: 'reports',
    SETTINGS: 'settings',
    ORG_JOIN_REQUESTS: 'org-join-requests',
    PLANET_APPS: 'planet-apps',
    PLANET_APP_IMAGES: 'planet-app-images',
    SPONSORSHIPS: 'sponsorships',
    FEEDBACK: 'feedback',
};

const LOCAL_ID_KEY = 'voting-app-user-id';

export function getOrCreateLocalUserId(): string {
    try {
        const existing = window.localStorage.getItem(LOCAL_ID_KEY);
        if (existing) return existing;
        const fresh = `u_${crypto.randomUUID()}`;
        window.localStorage.setItem(LOCAL_ID_KEY, fresh);
        return fresh;
    } catch {
        return `u_${crypto.randomUUID()}`;
    }
}

export function describeError(e: unknown): string {
    if (e instanceof Error) return e.message;
    return '發生未知錯誤,請稍後再試。';
}

async function ready() {
    await authReady;
}

// Firestore's setDoc() rejects any field whose value is `undefined`
// (throws "Unsupported field value: undefined"). Several documents in
// this app carry optional fields (linkUrl, imageDataUrl, description,
// organizationId, etc.) that are legitimately absent — e.g. `linkUrl:
// linkUrl.trim() || undefined` when the user left the link blank. Rather
// than hunting down every call site, every save* function below runs its
// object through this helper first, which simply omits any key whose
// value is undefined (null is kept — Firestore accepts null fine).
function stripUndefined<T extends object>(obj: T): T {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(obj as Record<string, unknown>)) {
        if (value !== undefined) clean[key] = value;
    }
    return clean as T;
}

// ---------- Profile ----------

export async function saveProfile(profile: UserProfile): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.PROFILE, profile.userId), stripUndefined(profile));
}

export async function loadProfile(userId: string): Promise<UserProfile | null> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.PROFILE, userId));
    return snap.exists() ? (snap.data() as UserProfile) : null;
}

// Look up an existing profile by its bound Google account uid, so the same
// Google account always resumes the same anonymous handle instead of being
// able to spin up a fresh identity on a different browser/device.
export async function loadProfileByGoogleUid(googleUid: string): Promise<UserProfile | null> {
    await ready();
    const q = query(collection(db, COLLECTIONS.PROFILE), where('googleUid', '==', googleUid));
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as UserProfile;
}

// Batch-loads profiles for a set of user ids — used by the vote-trend
// dashboard to cross-reference each ballot's voter with their age/gender/
// city/occupation. Firestore's `in` operator caps at 30 values per query,
// so ids are chunked. Falls back to per-doc getDoc if, for any reason, a
// chunk query fails (keeps the dashboard usable even on a partial error).
export async function loadProfilesByIds(userIds: string[]): Promise<Map<string, UserProfile>> {
    await ready();
    const unique = Array.from(new Set(userIds));
    const result = new Map<string, UserProfile>();
    const CHUNK = 30;
    for (let i = 0; i < unique.length; i += CHUNK) {
        const chunk = unique.slice(i, i + CHUNK);
        try {
            const q = query(collection(db, COLLECTIONS.PROFILE), where('userId', 'in', chunk));
            const snap = await getDocs(q);
            snap.docs.forEach((d) => {
                const p = d.data() as UserProfile;
                result.set(p.userId, p);
            });
        } catch {
            // Fall back to individual lookups for this chunk only.
            await Promise.all(
                chunk.map(async (id) => {
                    const p = await loadProfile(id);
                    if (p) result.set(id, p);
                })
            );
        }
    }
    return result;
}

// ---------- Votes ----------

export async function saveVoteTopic(topic: VoteTopic): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.VOTES, topic.id), stripUndefined(topic));
}

export async function listVoteTopics(): Promise<VoteTopic[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.VOTES));
    const topics = snap.docs.map((d) => d.data() as VoteTopic);
    return sweepAutoExpireVotes(topics);
}

// Checks every still-active vote topic against the 10-day/30-participant
// rule and writes `removed: true` back to any that now qualify. Ballot
// counts are fetched once per topic only when needed (topic not already
// removed and past the 10-day mark) to avoid unnecessary reads.
async function sweepAutoExpireVotes(topics: VoteTopic[]): Promise<VoteTopic[]> {
    const results = await Promise.all(
        topics.map(async (t) => {
            if (t.removed) return t;
            const rule = await getAutoExpireRule();
            if (!shouldAutoExpire(t.createdAt, new Set<string>(), rule, 'vote')) return t; // 還沒到期就不必讀票
            const ballots = await listBallotsForTopic(t.id);
            const participantIds = new Set(ballots.map((b) => b.userId));
            if (shouldAutoExpire(t.createdAt, participantIds, rule, 'vote')) {
                const updated: VoteTopic = { ...t, removed: true, removedReason: autoExpireReason(rule) };
                await saveVoteTopic(updated);
                return updated;
            }
            return t;
        })
    );
    return results;
}

export async function saveBallot(ballot: VoteBallot): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.BALLOTS, ballot.id), stripUndefined(ballot));
}

export async function listBallotsForTopic(topicId: string): Promise<VoteBallot[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.BALLOTS), where('topicId', '==', topicId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as VoteBallot);
}

export async function getUserBallot(topicId: string, userId: string): Promise<VoteBallot | null> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.BALLOTS, `${topicId}:${userId}`));
    return snap.exists() ? (snap.data() as VoteBallot) : null;
}

// ---------- Organizations ----------

export async function saveOrganization(org: Organization): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.ORGS, org.id), stripUndefined(org));
}

export async function listOrganizations(): Promise<Organization[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.ORGS));
    return snap.docs.map((d) => d.data() as Organization);
}

// ---------- Org join requests (申請加入,僅 joinMode === 'approval' 的組織) ----------

export async function saveOrgJoinRequest(req: OrgJoinRequest): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.ORG_JOIN_REQUESTS, req.id), stripUndefined(req));
}

export async function getOrgJoinRequest(organizationId: string, userId: string): Promise<OrgJoinRequest | null> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.ORG_JOIN_REQUESTS, `${organizationId}:${userId}`));
    return snap.exists() ? (snap.data() as OrgJoinRequest) : null;
}

export async function listOrgJoinRequests(organizationId: string): Promise<OrgJoinRequest[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.ORG_JOIN_REQUESTS), where('organizationId', '==', organizationId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrgJoinRequest);
}

export async function saveOrgThread(thread: OrgThread): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.ORG_THREADS, thread.id), stripUndefined(thread));
}

export async function listOrgThreads(organizationId?: string): Promise<OrgThread[]> {
    await ready();
    let snap;
    if (organizationId) {
        const q = query(collection(db, COLLECTIONS.ORG_THREADS), where('organizationId', '==', organizationId));
        snap = await getDocs(q);
    } else {
        snap = await getDocs(collection(db, COLLECTIONS.ORG_THREADS));
    }
    const threads = snap.docs.map((d) => d.data() as OrgThread);
    return sweepAutoExpireOrgThreads(threads);
}

async function sweepAutoExpireOrgThreads(threads: OrgThread[]): Promise<OrgThread[]> {
    const results = await Promise.all(
        threads.map(async (t) => {
            if (t.removed || t.deleted) return t;
            const rule = await getAutoExpireRule();
            if (!shouldAutoExpire(t.createdAt, new Set<string>(), rule, 'org')) return t;
            const replies = await listOrgReplies(t.id);
            const participantIds = new Set(replies.map((r) => r.authorId));
            if (shouldAutoExpire(t.createdAt, participantIds, rule, 'org')) {
                const updated: OrgThread = { ...t, removed: true, removedReason: autoExpireReason(rule) };
                await saveOrgThread(updated);
                return updated;
            }
            return t;
        })
    );
    return results;
}

export async function deleteOrgThread(threadId: string): Promise<void> {
    await ready();
    await deleteDoc(doc(db, COLLECTIONS.ORG_THREADS, threadId));
}

export async function saveOrgReply(reply: OrgReply): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.ORG_REPLIES, reply.id), stripUndefined(reply));
}

export async function listOrgReplies(threadId: string): Promise<OrgReply[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.ORG_REPLIES), where('threadId', '==', threadId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrgReply);
}

export async function deleteOrgReply(replyId: string): Promise<void> {
    await ready();
    await deleteDoc(doc(db, COLLECTIONS.ORG_REPLIES, replyId));
}

// ---------- Chatter (七嘴八舌) ----------

export async function saveChatterTopic(topic: ChatterTopic): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.CHATTER, topic.id), stripUndefined(topic));
}

export async function listChatterTopics(): Promise<ChatterTopic[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.CHATTER));
    const topics = snap.docs.map((d) => d.data() as ChatterTopic);
    return sweepAutoExpireChatter(topics);
}

async function sweepAutoExpireChatter(topics: ChatterTopic[]): Promise<ChatterTopic[]> {
    const results = await Promise.all(
        topics.map(async (t) => {
            if (t.removed) return t;
            const rule = await getAutoExpireRule();
            if (!shouldAutoExpire(t.createdAt, new Set<string>(), rule, 'chatter')) return t;
            const [ballots, replies] = await Promise.all([
                listChatterBallotsForTopic(t.id),
                listChatterReplies(t.id),
            ]);
            const participantIds = new Set([
                ...ballots.map((b) => b.userId),
                ...replies.map((r) => r.authorId),
            ]);
            if (shouldAutoExpire(t.createdAt, participantIds, rule, 'chatter')) {
                const updated: ChatterTopic = { ...t, removed: true, removedReason: autoExpireReason(rule) };
                await saveChatterTopic(updated);
                return updated;
            }
            return t;
        })
    );
    return results;
}

export async function saveChatterReply(reply: ChatterReply): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.CHATTER_REPLIES, reply.id), stripUndefined(reply));
}

export async function listChatterReplies(topicId: string): Promise<ChatterReply[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.CHATTER_REPLIES), where('topicId', '==', topicId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatterReply);
}

export async function deleteChatterReply(replyId: string): Promise<void> {
    await ready();
    await deleteDoc(doc(db, COLLECTIONS.CHATTER_REPLIES, replyId));
}

// ---------- Chatter ballots (agree/oppose on the topic itself) ----------

export async function saveChatterBallot(ballot: ChatterBallot): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.CHATTER_BALLOTS, ballot.id), stripUndefined(ballot));
}

export async function listChatterBallotsForTopic(topicId: string): Promise<ChatterBallot[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.CHATTER_BALLOTS), where('topicId', '==', topicId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatterBallot);
}

export async function getUserChatterBallot(topicId: string, userId: string): Promise<ChatterBallot | null> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.CHATTER_BALLOTS, `${topicId}:${userId}`));
    return snap.exists() ? (snap.data() as ChatterBallot) : null;
}

// ---------- Reports (檢舉) ----------

export async function saveReport(report: Report): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.REPORTS, report.id), stripUndefined(report));
}

export async function getUserReport(
    targetKind: ReportTargetKind,
    targetId: string,
    reporterId: string
): Promise<Report | null> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.REPORTS, `${targetKind}:${targetId}:${reporterId}`));
    return snap.exists() ? (snap.data() as Report) : null;
}

export async function listReportsForTarget(targetKind: ReportTargetKind, targetId: string): Promise<Report[]> {
    await ready();
    const q = query(
        collection(db, COLLECTIONS.REPORTS),
        where('targetKind', '==', targetKind),
        where('targetId', '==', targetId)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Report);
}

export async function listAllReports(): Promise<Report[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.REPORTS));
    return snap.docs.map((d) => d.data() as Report);
}

// ---------- Moderation ----------

export interface ModerationRecord {
    userId: string;
    displayName: string;
    isSuspended: boolean;
    restrictedUntil?: number | null; // epoch ms; null = indefinite
    reason?: string;
    updatedAt: number;
}

export async function saveModeration(record: ModerationRecord): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.MODERATION, record.userId), stripUndefined(record));
}

export async function listModeration(): Promise<ModerationRecord[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.MODERATION));
    return snap.docs.map((d) => d.data() as ModerationRecord);
}

export async function getModeration(userId: string): Promise<ModerationRecord | null> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.MODERATION, userId));
    return snap.exists() ? (snap.data() as ModerationRecord) : null;
}

// ---------- Posting rules (版規) ----------

const RULES_DOC_ID = 'current';

export async function getPostingRules(): Promise<PostingRules> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.SETTINGS, RULES_DOC_ID));
    if (snap.exists()) return snap.data() as PostingRules;
    // No rules saved yet — return the built-in default without writing it,
    // so the first admin to open 系統設置 sees the default pre-filled and
    // can edit/save it explicitly.
    return { id: 'current', content: DEFAULT_POSTING_RULES_CONTENT, updatedAt: 0 };
}

export async function savePostingRules(rules: PostingRules): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.SETTINGS, RULES_DOC_ID), stripUndefined(rules));
}

// ---------- 自動撤除規則(系統設置 > 撤除規則) ----------

const AUTO_EXPIRE_DOC_ID = 'autoExpire';
let cachedRule: { rule: AutoExpireRule; at: number } | null = null;
const RULE_CACHE_MS = 60 * 1000;

export async function getAutoExpireRule(force = false): Promise<AutoExpireRule> {
    if (!force && cachedRule && Date.now() - cachedRule.at < RULE_CACHE_MS) return cachedRule.rule;
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.SETTINGS, AUTO_EXPIRE_DOC_ID));
    const rule = snap.exists()
        ? { ...DEFAULT_AUTO_EXPIRE_RULE, ...(snap.data() as Partial<AutoExpireRule>) }
        : DEFAULT_AUTO_EXPIRE_RULE;
    cachedRule = { rule, at: Date.now() };
    return rule;
}

export async function saveAutoExpireRule(rule: AutoExpireRule): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.SETTINGS, AUTO_EXPIRE_DOC_ID), stripUndefined(rule));
    cachedRule = { rule, at: Date.now() };
}

// 恢復「先前被系統自動撤除、但依新規則不該撤除」的議題(只動自動撤除的,
// 管理員手動撤除或檢舉撤除的不會恢復)。回傳恢復的數量。
export async function restoreAutoRemovedTopics(rule: AutoExpireRule): Promise<number> {
    await ready();
    let restored = 0;
    const keep = (createdAt: number, ids: Set<string>, kind: AutoExpireKind) =>
        !shouldAutoExpire(createdAt, ids, rule, kind);

    const votes = (await getDocs(collection(db, COLLECTIONS.VOTES))).docs.map((d) => d.data() as VoteTopic);
    for (const t of votes.filter(isAutoRemoved)) {
        const ids = new Set((await listBallotsForTopic(t.id)).map((b) => b.userId));
        if (keep(t.createdAt, ids, 'vote')) {
            await saveVoteTopic({ ...t, removed: false, removedReason: undefined });
            restored++;
        }
    }
    const chatter = (await getDocs(collection(db, COLLECTIONS.CHATTER))).docs.map((d) => d.data() as ChatterTopic);
    for (const t of chatter.filter(isAutoRemoved)) {
        const [bs, rs] = await Promise.all([listChatterBallotsForTopic(t.id), listChatterReplies(t.id)]);
        const ids = new Set([...bs.map((b) => b.userId), ...rs.map((r) => r.authorId)]);
        if (keep(t.createdAt, ids, 'chatter')) {
            await saveChatterTopic({ ...t, removed: false, removedReason: undefined });
            restored++;
        }
    }
    const threads = (await getDocs(collection(db, COLLECTIONS.ORG_THREADS))).docs.map((d) => d.data() as OrgThread);
    for (const t of threads.filter((x) => isAutoRemoved(x) && !x.deleted)) {
        const ids = new Set((await listOrgReplies(t.id)).map((r) => r.authorId));
        if (keep(t.createdAt, ids, 'org')) {
            await saveOrgThread({ ...t, removed: false, removedReason: undefined });
            restored++;
        }
    }
    return restored;
}

// ---------- 技鋒星球 ----------

export async function listPlanetApps(): Promise<PlanetApp[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.PLANET_APPS));
    return snap.docs.map((d) => d.data() as PlanetApp).sort((a, b) => a.createdAt - b.createdAt);
}

export async function savePlanetApp(app: PlanetApp): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.PLANET_APPS, app.id), stripUndefined(app));
}

export async function deletePlanetApp(appId: string, imageCount: number): Promise<void> {
    await ready();
    await deleteDoc(doc(db, COLLECTIONS.PLANET_APPS, appId));
    void imageCount;
    for (let i = 0; i < 5; i++) {
        await deleteDoc(doc(db, COLLECTIONS.PLANET_APP_IMAGES, `${appId}:${i}`));
    }
}

export async function listPlanetAppImages(appId: string): Promise<PlanetAppImage[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.PLANET_APP_IMAGES), where('appId', '==', appId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PlanetAppImage).sort((a, b) => a.order - b.order);
}

// Replaces all images of an app: writes the new ones (order 0..n-1) and
// deletes any leftover slots up to 5, so removing an image really removes it.
export async function replacePlanetAppImages(appId: string, dataUrls: string[]): Promise<void> {
    await ready();
    for (let i = 0; i < 5; i++) {
        const ref = doc(db, COLLECTIONS.PLANET_APP_IMAGES, `${appId}:${i}`);
        if (i < dataUrls.length) {
            await setDoc(ref, { id: `${appId}:${i}`, appId, order: i, dataUrl: dataUrls[i] });
        } else {
            await deleteDoc(ref);
        }
    }
}

export async function getPlanetSettings(): Promise<PlanetSettings> {
    await ready();
    const snap = await getDoc(doc(db, COLLECTIONS.SETTINGS, 'planet'));
    return snap.exists() ? { ...DEFAULT_PLANET_SETTINGS, ...(snap.data() as PlanetSettings) } : DEFAULT_PLANET_SETTINGS;
}

export async function savePlanetSettings(settings: PlanetSettings): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.SETTINGS, 'planet'), stripUndefined(settings));
}

export async function saveSponsorship(s: Sponsorship): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.SPONSORSHIPS, s.id), stripUndefined(s));
}

export async function listSponsorships(userId?: string): Promise<Sponsorship[]> {
    await ready();
    const snap = userId
        ? await getDocs(query(collection(db, COLLECTIONS.SPONSORSHIPS), where('userId', '==', userId)))
        : await getDocs(collection(db, COLLECTIONS.SPONSORSHIPS));
    return snap.docs.map((d) => d.data() as Sponsorship).sort((a, b) => b.createdAt - a.createdAt);
}

export async function saveFeedback(f: Feedback): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.FEEDBACK, f.id), stripUndefined(f));
}

export async function listFeedback(): Promise<Feedback[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.FEEDBACK));
    return snap.docs.map((d) => d.data() as Feedback);
}

export async function deleteFeedback(id: string): Promise<void> {
    await ready();
    await deleteDoc(doc(db, COLLECTIONS.FEEDBACK, id));
}
