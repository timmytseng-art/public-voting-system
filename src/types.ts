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

export type Gender = '男' | '女' | '不透露';

export interface UserProfile {
    userId: string; // stable anonymous id, generated once per browser
    displayName: string; // anonymous handle shown to others
    age: string; // age bracket, e.g. "18-24"
    gender?: Gender;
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
    // Moderation / lifecycle (shared pattern across vote topics, chatter
    // topics and org threads — see autoExpire.ts and ReportButton.tsx)
    removed?: boolean;
    removedReason?: string;
    // 僅成員可見投票的附加選項:要求每位投票者填寫實名或代碼。開啟後,
    // 發起人/組織管理員可在投票結束後匯出含實名/代碼的 Excel 投票結果。
    // 開放投票(visibility === 'public')不提供此選項。
    requiresRealName?: boolean;
    options: VoteOption[]; // up to 5
    createdAt: number;
}

export interface VoteBallot {
    id: string; // `${topicId}:${userId}`
    topicId: string;
    userId: string;
    optionId: string;
    realNameOrCode?: string; // filled in only when topic.requiresRealName is true
    stance: 'agree' | 'oppose';
    createdAt: number;
}

export interface Organization {
    id: string;
    // 'open' (預設): 任何人可直接加入,沿用原本的自由加入行為。
    // 'approval': 申請加入需等待建立者(組織管理員)核准,未核准前無法
    // 存取該組織的討論內容。
    joinMode: 'open' | 'approval';
    name: string;
    city: string;
    district: string;
    creatorId: string;
    creatorName: string;
    memberIds: string[];
    adminIds: string[];
    createdAt: number;
}

export type JoinRequestStatus = 'pending' | 'approved' | 'rejected';

// A join request filed against an 'approval'-mode organization. One
// document per (organizationId, userId) pair — id convention below keeps
// re-requesting idempotent (re-applying just updates the same doc).
export interface OrgJoinRequest {
    id: string; // `${organizationId}:${userId}`
    organizationId: string;
    userId: string;
    userName: string;
    status: JoinRequestStatus;
    createdAt: number;
    decidedAt?: number;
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
    removed?: boolean; // removed by auto-expire (low participation) or admin after reports
    removedReason?: string;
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
    removed?: boolean;
    removedReason?: string;
}

// A chatter topic can now also carry a vote, same agree/oppose model as
// VoteTopic, while keeping its discussion/reply thread. A ballot document's
// id is `${topicId}:${userId}`, same convention as VoteBallot.
export interface ChatterBallot {
    id: string; // `${topicId}:${userId}`
    topicId: string;
    userId: string;
    stance: 'agree' | 'oppose';
    createdAt: number;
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

// A report filed against any of the three topic kinds (vote / chatter /
// org thread). Once a topic accumulates more than 10 distinct reporters,
// it is surfaced to the system admin for manual review instead of being
// auto-removed.
export type ReportTargetKind = 'vote' | 'chatter' | 'orgThread';

export interface Report {
    id: string; // `${targetKind}:${targetId}:${reporterId}`
    targetKind: ReportTargetKind;
    targetId: string;
    reporterId: string;
    reason?: string;
    createdAt: number;
}

// 版規 (community posting rules) — shown as a must-agree dialog before
// starting any topic (vote / chatter / org thread). Editable by the
// system admin in 系統設置; a single document holds the current text.
export interface PostingRules {
    id: 'current'; // singleton document id
    content: string;
    updatedAt: number;
    updatedBy?: string;
}

export const DEFAULT_POSTING_RULES_CONTENT = '1. 不可人身攻擊。\n2. 言論必須合法。\n3. 不可洩漏他人個資及國家安全法令。';


// ---------- 技鋒星球 ----------
// 技鋒系列 App 介紹(僅系統管理員可編輯)。附圖另存於 planet-app-images,
// 每張一份文件,點開 App 名稱時才載入,避免單一文件超過 Firestore 1MB 上限。
export interface PlanetApp {
    id: string;
    name: string;
    version: string;
    description: string;
    price: string;
    imageCount: number; // 0..5
    createdAt: number;
    updatedAt: number;
}

export interface PlanetAppImage {
    id: string; // `${appId}:${order}`
    appId: string;
    order: number;
    dataUrl: string;
}

export type SponsorshipStatus = 'pending' | 'confirmed';

export interface Sponsorship {
    id: string;
    userId: string;
    amount: number;
    remittedAt: number; // 匯入時間
    payerName: string;
    email: string;
    status: SponsorshipStatus;
    createdAt: number;
}

// 贊助頁顯示的匯款資訊與說明文字(管理員可修改)
export interface PlanetSettings {
    id: 'planet';
    thanksTitle: string;
    thanksText: string;
    bankCode: string;
    bankAccount: string;
    perkText: string;
    updatedAt: number;
}

export const DEFAULT_PLANET_SETTINGS: PlanetSettings = {
    id: 'planet',
    thanksTitle: '感謝支持技鋒資通 🙏',
    thanksText: '您的贊助將用於維護伺服器與持續開發新功能。',
    bankCode: '822',
    bankAccount: '853540433122',
    perkText: '未來贊助會員將享有優先使用技鋒資通新推出 App 的會員資格,並優先收到各 App 的更新通知。',
    updatedAt: 0,
};

// 意見回饋:相同問題可 +1 累計(每位使用者對同一則限 +1 一次)
export interface Feedback {
    id: string;
    content: string;
    authorId: string;
    authorName: string;
    plusOneIds: string[];
    createdAt: number;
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
    | 'planet'
    | 'admin';
