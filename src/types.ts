// Shared type definitions for the community voting platform

export type Occupation =
    | '學生'
    | '工程師'
    | '教師'
    | '醫護人員'
    | '服務業'
    | '公務員'
    | '自由業'
    | '退休'
    | '其他';

export interface UserProfile {
    userId: string; // stable anonymous id, generated once per browser
    displayName: string; // anonymous handle shown to others
    age: string; // age bracket, e.g. "18-24"
    occupation: Occupation | string;
    city: string;
    district: string;
    isAdmin?: boolean;
    // Restriction: user can still vote and view everything, but cannot post
    // comments/replies, start votes, or create/join organizations while
    // restrictedUntil is in the future. Kept for backward compatibility —
    // legacy records may still carry isSuspended=true with no expiry.
    isSuspended?: boolean;
    restrictedUntil?: number | null; // epoch ms; null/undefined + isSuspended=true = indefinite (legacy)
    restrictionReason?: string;
    orgAdminOf?: string[]; // organization IDs this user administers
    joinedOrgs?: string[]; // organization IDs this user has joined
    googleUid?: string; // Google account uid — required to vote or use organizations
    googleEmail?: string | null; // for admin reference only, never shown to other users
    createdAt: number;
    updatedAt: number;
}

export type VoteVisibility = 'public' | 'members'; // 開放 or 僅成員可見

export interface VoteOption {
    id: string;
    label: string;
}

export interface VoteTopic {
    id: string;
    title: string; // 議題
    description?: string;
    linkUrl?: string; // optional reference link
    imageDataUrl?: string; // optional single attached image, compressed, stored inline
    visibility: VoteVisibility;
    organizationId?: string; // required when visibility === 'members'
    creatorId: string;
    creatorName: string;
    startAt: number; // 發起日期
    endAt: number; // 截止日期及時間
    options: VoteOption[]; // up to 5
    createdAt: number;
}

export interface VoteBallot {
    id: string; // `${topicId}:${userId}`
    topicId: string;
    userId: string;
    optionId: string;
    stance: 'agree' | 'oppose';
    createdAt: number;
}

export interface Organization {
    id: string;
    name: string;
    city: string;
    district: string;
    creatorId: string;
    creatorName: string;
    memberIds: string[];
    adminIds: string[];
    createdAt: number;
}

export interface OrgThread {
    id: string;
    organizationId: string;
    title: string;
    content: string;
    linkUrl?: string; // optional reference link
    imageDataUrl?: string; // optional single attached image, compressed, stored inline
    authorId: string;
    authorName: string;
    createdAt: number;
    expiresAt: number; // auto-delete after 1 month
    deleted?: boolean;
    deletedReason?: string;
}

export interface OrgReply {
    id: string;
    threadId: string;
    authorId: string;
    authorName: string;
    content: string;
    createdAt: number;
}

export type ChatterCategory = '民生議題' | '教育議題' | '消費議題' | '政治議題' | '其它議題';

export interface ChatterTopic {
    id: string;
    category: ChatterCategory;
    title: string;
    content: string;
    linkUrl?: string; // optional reference link — chatter supports link only, no image
    authorId: string;
    authorName: string;
    createdAt: number;
    endAt: number;
    participantIds: string[];
    likes?: string[];
    dislikes?: string[];
}

export interface ChatterReply {
    id: string;
    topicId: string;
    authorId: string;
    authorName: string;
    content: string;
    createdAt: number;
    likes: string[];
    dislikes: string[];
}

export type ViewName =
    | 'login'
    | 'home'
    | 'activeVotes'
    | 'endedVotes'
    | 'createVote'
    | 'voteDetail'
    | 'organizations'
    | 'orgDetail'
    | 'orgThread'
    | 'chatter'
    | 'chatterList'
    | 'chatterDetail'
    | 'admin';
