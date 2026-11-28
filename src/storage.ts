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
    ChatterTopic,
    ChatterReply,
} from './types';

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

// ---------- Profile ----------

export async function saveProfile(profile: UserProfile): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.PROFILE, profile.userId), profile);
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

// ---------- Votes ----------

export async function saveVoteTopic(topic: VoteTopic): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.VOTES, topic.id), topic);
}

export async function listVoteTopics(): Promise<VoteTopic[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.VOTES));
    return snap.docs.map((d) => d.data() as VoteTopic);
}

export async function saveBallot(ballot: VoteBallot): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.BALLOTS, ballot.id), ballot);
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
    await setDoc(doc(db, COLLECTIONS.ORGS, org.id), org);
}

export async function listOrganizations(): Promise<Organization[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.ORGS));
    return snap.docs.map((d) => d.data() as Organization);
}

export async function saveOrgThread(thread: OrgThread): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.ORG_THREADS, thread.id), thread);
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
    return snap.docs.map((d) => d.data() as OrgThread);
}

export async function deleteOrgThread(threadId: string): Promise<void> {
    await ready();
    await deleteDoc(doc(db, COLLECTIONS.ORG_THREADS, threadId));
}

export async function saveOrgReply(reply: OrgReply): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.ORG_REPLIES, reply.id), reply);
}

export async function listOrgReplies(threadId: string): Promise<OrgReply[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.ORG_REPLIES), where('threadId', '==', threadId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrgReply);
}

// ---------- Chatter (七嘴八舌) ----------

export async function saveChatterTopic(topic: ChatterTopic): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.CHATTER, topic.id), topic);
}

export async function listChatterTopics(): Promise<ChatterTopic[]> {
    await ready();
    const snap = await getDocs(collection(db, COLLECTIONS.CHATTER));
    return snap.docs.map((d) => d.data() as ChatterTopic);
}

export async function saveChatterReply(reply: ChatterReply): Promise<void> {
    await ready();
    await setDoc(doc(db, COLLECTIONS.CHATTER_REPLIES, reply.id), reply);
}

export async function listChatterReplies(topicId: string): Promise<ChatterReply[]> {
    await ready();
    const q = query(collection(db, COLLECTIONS.CHATTER_REPLIES), where('topicId', '==', topicId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ChatterReply);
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
    await setDoc(doc(db, COLLECTIONS.MODERATION, record.userId), record);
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
