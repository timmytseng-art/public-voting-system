/* Build prompt
大眾投票表決系統 — 一個公共議題投票與討論的社區平台。獨立執行版本(Firebase 版)。
「發起投票」與「社區組織」(含投票表決本身、建立/加入組織、組織討論)需要 Google 帳號登入,
以 Google UID 綁定匿名身份,防止同一人開多個分身灌水;七嘴八舌維持原本匿名即可參與。
*/
import React, { useEffect, useMemo, useState } from 'react';
import type { ChatterCategory, ChatterTopic, Organization, UserProfile, ViewName, VoteTopic } from './types';
import {
    getOrCreateLocalUserId,
    loadProfile,
    loadProfileByGoogleUid,
    saveProfile,
    listVoteTopics,
    saveVoteTopic,
    listOrganizations,
    saveOrganization,
    listChatterTopics,
    saveChatterTopic,
    getModeration,
    describeError,
} from './storage';
import { isGoogleSignedIn, consumeGoogleRedirectResult, signInWithGoogle } from './firebase';
import { LoginScreen } from './LoginScreen';
import { GoogleSignInGate } from './GoogleSignInGate';
import { NavBar } from './NavBar';
import { HomeScreen } from './HomeScreen';
import { CreateVoteScreen } from './CreateVoteScreen';
import { VoteListScreen, visibleVoteTopics } from './VoteListScreen';
import { VoteDetailScreen } from './VoteDetailScreen';
import { OrganizationScreen } from './OrganizationScreen';
import { OrgDetailScreen } from './OrgDetailScreen';
import { ChatterHomeScreen, ChatterListScreen } from './ChatterListScreen';
import { ChatterDetailScreen } from './ChatterDetailScreen';
import { AdminScreen } from './AdminScreen';
import { PlanetScreen } from './PlanetScreen';
import { LoadingState, ErrorBanner } from './Common';

// The super-admin account — signing in with this Google account automatically
// grants full system admin rights (系統管理員), distinct from a regular
// organization admin (一般指派管理員) who can only moderate the specific
// organization(s) they were assigned to.
const SUPER_ADMIN_EMAIL = 'timmytseng@gmail.com';

// Persists which view the user was trying to reach across the full-page
// redirect to Google's sign-in screen and back (signInWithRedirect reloads
// the page, so React state alone cannot survive the round trip).
const PENDING_VIEW_KEY = 'voting-app-pending-google-view';

// Views that require a Google-linked identity (voting + organizations).
const GOOGLE_REQUIRED_VIEWS: ViewName[] = [
    'createVote',
    'activeVotes',
    'endedVotes',
    'voteDetail',
    'organizations',
    'orgDetail',
    'orgThread',
];

export const App = () => {
    const userId = useMemo(() => getOrCreateLocalUserId(), []);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [bootstrapped, setBootstrapped] = useState(false);
    const [view, setView] = useState<ViewName>('login');
    const [globalError, setGlobalError] = useState<string | null>(null);
    const [pendingGoogleView, setPendingGoogleView] = useState<ViewName | null>(null);

    const [voteTopics, setVoteTopics] = useState<VoteTopic[]>([]);
    const [organizations, setOrganizations] = useState<Organization[]>([]);
    const [chatterTopics, setChatterTopics] = useState<ChatterTopic[]>([]);

    const [activeVoteId, setActiveVoteId] = useState<string | null>(null);
    const [activeOrgId, setActiveOrgId] = useState<string | null>(null);
    const [activeChatterCategory, setActiveChatterCategory] = useState<ChatterCategory | null>(null);
    const [activeChatterTopicId, setActiveChatterTopicId] = useState<string | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const existing = await loadProfile(userId);
                if (existing) {
                    const mod = await getModeration(userId);
                    if (mod) {
                        existing.isSuspended = mod.isSuspended;
                        existing.restrictedUntil = mod.restrictedUntil ?? null;
                        existing.restrictionReason = mod.reason;
                    }
                    setProfile(existing);
                }
            } catch (e) {
                setGlobalError(describeError(e));
            } finally {
                setBootstrapped(true);
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // After a full-page redirect back from Google sign-in, pick up the
    // result and resume whatever the user was trying to do before the
    // redirect (e.g. open "發起投票"), restoring it from localStorage since
    // the redirect reloaded the page and wiped all React state.
    useEffect(() => {
        (async () => {
            try {
                const identity = await consumeGoogleRedirectResult();
                if (!identity) return;
                const pendingView = window.localStorage.getItem(PENDING_VIEW_KEY) as ViewName | null;
                // Redirect flow: the profile may not be in state yet this
                // early in startup (it's still loading in the other
                // effect), so load it directly here rather than relying on
                // `profile` from closure.
                const current = await loadProfile(userId);
                const existingForGoogle = await loadProfileByGoogleUid(identity.uid);
                const base = existingForGoogle || current;
                if (!base) return; // no local profile yet — shouldn't happen since login precedes this
                const isSuperAdmin = !!identity.email && identity.email.toLowerCase() === SUPER_ADMIN_EMAIL;
                const updatedProfile: UserProfile = {
                    ...base,
                    userId: existingForGoogle ? existingForGoogle.userId : userId,
                    googleUid: identity.uid,
                    googleEmail: identity.email,
                    isAdmin: isSuperAdmin ? true : base.isAdmin,
                    updatedAt: Date.now(),
                };
                await saveProfile(updatedProfile);
                setProfile(updatedProfile);
                window.localStorage.removeItem(PENDING_VIEW_KEY);
                if (pendingView) setView(pendingView);
            } catch (e) {
                setGlobalError(describeError(e));
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const refreshVotes = async () => {
        try {
            setVoteTopics(await listVoteTopics());
        } catch (e) {
            setGlobalError(describeError(e));
        }
    };
    const refreshOrgs = async () => {
        try {
            setOrganizations(await listOrganizations());
        } catch (e) {
            setGlobalError(describeError(e));
        }
    };
    const refreshChatter = async () => {
        try {
            setChatterTopics(await listChatterTopics());
        } catch (e) {
            setGlobalError(describeError(e));
        }
    };

    useEffect(() => {
        if (profile) {
            setView('home');
            refreshVotes();
            refreshOrgs();
            refreshChatter();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [profile?.userId]);

    const handleLoginComplete = async (p: UserProfile) => {
        try {
            await saveProfile(p);
            setProfile(p);
        } catch (e) {
            setGlobalError(describeError(e));
        }
    };

    const handleProfileUpdate = async (p: UserProfile) => {
        try {
            await saveProfile(p);
            setProfile(p);
        } catch (e) {
            setGlobalError(describeError(e));
        }
    };

    // Navigation that gates Google-restricted views behind a sign-in prompt.
    const navigate = (v: ViewName) => {
        setGlobalError(null);
        if (GOOGLE_REQUIRED_VIEWS.includes(v) && !(profile?.googleUid && isGoogleSignedIn())) {
            window.localStorage.setItem(PENDING_VIEW_KEY, v);
            setPendingGoogleView(v);
            return;
        }
        setView(v);
    };

    // Shared-link entry point: a QR code / copied link opens the web app
    // with ?vote=<id> or ?chatter=<id> (see QrShareButton.buildShareUrl).
    // Once the corresponding topic list has loaded, jump straight to that
    // topic's detail screen instead of leaving the user on 主頁. Runs once
    // per topic list load (vote/chatter arrays only grow in length here,
    // so length is a cheap "did it load" signal) and clears the query
    // string afterwards so a reload / back-navigation doesn't re-trigger it.
    useEffect(() => {
        if (!profile) return;
        let params: URLSearchParams;
        try {
            params = new URLSearchParams(window.location.search);
        } catch {
            return;
        }
        const voteId = params.get('vote');
        const chatterId = params.get('chatter');
        if (!voteId && !chatterId) return;

        if (voteId && voteTopics.length > 0) {
            const topic = voteTopics.find((t) => t.id === voteId);
            if (topic) {
                setActiveVoteId(voteId);
                navigate('voteDetail');
            }
            window.history.replaceState({}, '', window.location.pathname);
        } else if (chatterId && chatterTopics.length > 0) {
            const topic = chatterTopics.find((t) => t.id === chatterId);
            if (topic) {
                setActiveChatterCategory(topic.category);
                setActiveChatterTopicId(chatterId);
                navigate('chatterDetail');
            }
            window.history.replaceState({}, '', window.location.pathname);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [voteTopics.length, chatterTopics.length, profile?.userId]);

    // Applies a just-confirmed Google identity to the current profile and
    // resumes whatever view the user was trying to reach. Shared by both
    // the popup-success path (resolves in this page load) and the
    // redirect-return path (resolves on the next page load, see the
    // consumeGoogleRedirectResult effect above).
    const applyGoogleIdentity = async (googleUid: string, email: string | null, targetView: ViewName | null) => {
        try {
            const existingForGoogle = await loadProfileByGoogleUid(googleUid);
            const base = existingForGoogle || profile;
            if (!base) return;
            const isSuperAdmin = !!email && email.toLowerCase() === SUPER_ADMIN_EMAIL;
            const updatedProfile: UserProfile = {
                ...base,
                userId: existingForGoogle ? existingForGoogle.userId : base.userId,
                googleUid,
                googleEmail: email,
                isAdmin: isSuperAdmin ? true : base.isAdmin,
                updatedAt: Date.now(),
            };
            await saveProfile(updatedProfile);
            setProfile(updatedProfile);
            window.localStorage.removeItem(PENDING_VIEW_KEY);
            setPendingGoogleView(null);
            if (targetView) setView(targetView);
        } catch (e) {
            setGlobalError(describeError(e));
        }
    };

    const handleGoogleSignedIn = (googleUid: string, email: string | null) => {
        applyGoogleIdentity(googleUid, email, pendingGoogleView);
    };

    // Right-corner "Google 登入" button — a direct sign-in entry point that
    // doesn't gate any specific feature, unlike navigate()'s redirect-to-
    // GoogleSignInGate flow for voting/organizations. Reuses the same
    // signInWithGoogle() + applyGoogleIdentity() pipeline; on the web
    // redirect fallback path the identity resolves later via
    // consumeGoogleRedirectResult(), same as everywhere else.
    const handleNavBarGoogleSignIn = async () => {
        try {
            const identity = await signInWithGoogle();
            if (identity) {
                await applyGoogleIdentity(identity.uid, identity.email, null);
            }
        } catch (e) {
            setGlobalError(describeError(e));
        }
    };

    // After signing out from the NavBar button, re-sync local profile
    // state so the UI reflects the fresh anonymous session immediately.
    const handleNavBarSignedOut = async () => {
        setProfile((p) => (p ? { ...p } : p));
    };

    if (!bootstrapped) {
        return <LoadingState label="初始化中..." />;
    }

    if (!profile) {
        return <LoginScreen initialProfile={null} userId={userId} onComplete={handleLoginComplete} error={globalError} />;
    }

    if (pendingGoogleView) {
        const featureLabel = pendingGoogleView === 'createVote' || pendingGoogleView.toLowerCase().includes('vote')
            ? '投票功能'
            : '社區組織功能';
        return (
            <GoogleSignInGate
                featureLabel={featureLabel}
                onSignedIn={handleGoogleSignedIn}
                onBack={() => {
                    window.localStorage.removeItem(PENDING_VIEW_KEY);
                    setPendingGoogleView(null);
                }}
            />
        );
    }

    const renderBody = () => {
        switch (view) {
            case 'home':
                return (
                    <HomeScreen
                        profile={profile}
                        activeCount={visibleVoteTopics(voteTopics, profile, 'active').length}
                        endedCount={visibleVoteTopics(voteTopics, profile, 'ended').length}
                        onNavigate={navigate}
                    />
                );
            case 'createVote':
                return (
                    <CreateVoteScreen
                        profile={profile}
                        organizations={organizations}
                        onBack={() => navigate('home')}
                        onSubmit={async (topic) => {
                            try {
                                await saveVoteTopic(topic);
                                await refreshVotes();
                                navigate('activeVotes');
                            } catch (e) {
                                setGlobalError(describeError(e));
                            }
                        }}
                    />
                );
            case 'activeVotes':
            case 'endedVotes':
                return (
                    <VoteListScreen
                        mode={view === 'activeVotes' ? 'active' : 'ended'}
                        topics={voteTopics}
                        profile={profile}
                        organizations={organizations}
                        onBack={() => navigate('home')}
                        onOpen={(id) => {
                            setActiveVoteId(id);
                            navigate('voteDetail');
                        }}
                    />
                );
            case 'voteDetail': {
                const topic = voteTopics.find((t) => t.id === activeVoteId);
                if (!topic) return <ErrorBanner message="找不到該投票議題。" />;
                return (
                    <VoteDetailScreen
                        topic={topic}
                        profile={profile}
                        organizations={organizations}
                        onBack={() => navigate('home')}
                        onTopicUpdated={(updated) => {
                            setVoteTopics((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                        }}
                    />
                );
            }
            case 'organizations':
                return (
                    <OrganizationScreen
                        profile={profile}
                        organizations={organizations}
                        onBack={() => navigate('home')}
                        onCreate={async (name, city, district, joinMode) => {
                            try {
                                const org: Organization = {
                                    id: `org_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
                                    joinMode,
                                    name,
                                    city,
                                    district,
                                    creatorId: profile.userId,
                                    creatorName: profile.displayName,
                                    memberIds: [profile.userId],
                                    adminIds: [profile.userId],
                                    createdAt: Date.now(),
                                };
                                await saveOrganization(org);
                                const updatedProfile = {
                                    ...profile,
                                    joinedOrgs: [...(profile.joinedOrgs || []), org.id],
                                    orgAdminOf: [...(profile.orgAdminOf || []), org.id],
                                    updatedAt: Date.now(),
                                };
                                await saveProfile(updatedProfile);
                                setProfile(updatedProfile);
                                await refreshOrgs();
                            } catch (e) {
                                setGlobalError(describeError(e));
                            }
                        }}
                        onJoin={async (orgId) => {
                            try {
                                const org = organizations.find((o) => o.id === orgId);
                                if (!org) return;
                                if (!org.memberIds.includes(profile.userId)) {
                                    const updatedOrg = { ...org, memberIds: [...org.memberIds, profile.userId] };
                                    await saveOrganization(updatedOrg);
                                }
                                const updatedProfile = {
                                    ...profile,
                                    joinedOrgs: [...(profile.joinedOrgs || []), orgId],
                                    updatedAt: Date.now(),
                                };
                                await saveProfile(updatedProfile);
                                setProfile(updatedProfile);
                                await refreshOrgs();
                            } catch (e) {
                                setGlobalError(describeError(e));
                            }
                        }}
                        onOpen={(id) => {
                            setActiveOrgId(id);
                            navigate('orgDetail');
                        }}
                    />
                );
            case 'orgDetail': {
                const org = organizations.find((o) => o.id === activeOrgId);
                if (!org) return <ErrorBanner message="找不到該組織。" />;
                return (
                    <OrgDetailScreen
                        organization={org}
                        profile={profile}
                        onBack={() => navigate('organizations')}
                        onOrgsUpdated={refreshOrgs}
                    />
                );
            }
            case 'chatter':
                return (
                    <ChatterHomeScreen
                        onBack={() => navigate('home')}
                        onSelectCategory={(cat) => {
                            setActiveChatterCategory(cat);
                            navigate('chatterList');
                        }}
                    />
                );
            case 'chatterList': {
                if (!activeChatterCategory) return <ErrorBanner message="請先選擇議題分類。" />;
                const topicsInCat = chatterTopics.filter((t) => t.category === activeChatterCategory);
                return (
                    <ChatterListScreen
                        category={activeChatterCategory}
                        topics={topicsInCat}
                        profile={profile}
                        onBack={() => navigate('chatter')}
                        onOpen={(id) => {
                            setActiveChatterTopicId(id);
                            navigate('chatterDetail');
                        }}
                        onCreate={async (title, content, endAt, linkUrl) => {
                            try {
                                const now = Date.now();
                                const topic: ChatterTopic = {
                                    id: `chat_${now}_${Math.random().toString(36).slice(2, 8)}`,
                                    category: activeChatterCategory,
                                    title,
                                    content,
                                    linkUrl,
                                    authorId: profile.userId,
                                    authorName: profile.displayName,
                                    createdAt: now,
                                    endAt,
                                    participantIds: [profile.userId],
                                };
                                await saveChatterTopic(topic);
                                await refreshChatter();
                            } catch (e) {
                                setGlobalError(describeError(e));
                            }
                        }}
                    />
                );
            }
            case 'chatterDetail': {
                const topic = chatterTopics.find((t) => t.id === activeChatterTopicId);
                if (!topic) return <ErrorBanner message="找不到該議題。" />;
                return (
                    <ChatterDetailScreen
                        topic={topic}
                        profile={profile}
                        onBack={() => navigate('chatterList')}
                        onTopicUpdated={(updated) => {
                            setChatterTopics((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                        }}
                    />
                );
            }
            case 'planet':
                return <PlanetScreen profile={profile} onBack={() => navigate('home')} />;
            case 'admin':
                return (
                    <AdminScreen
                        profile={profile}
                        organizations={organizations}
                        onBack={() => navigate('home')}
                        onProfileUpdate={handleProfileUpdate}
                        onOrgsUpdated={refreshOrgs}
                    />
                );
            default:
                return <ErrorBanner message="找不到此頁面。" />;
        }
    };

    return (
        <div style={{ minHeight: '100vh', backgroundColor: '#f4f5f7', fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' }}>
            <NavBar
                profile={profile}
                current={view}
                onNavigate={navigate}
                onRequestGoogleSignIn={handleNavBarGoogleSignIn}
                onSignedOut={handleNavBarSignedOut}
            />
            {globalError && <ErrorBanner message={globalError} />}
            {renderBody()}
        </div>
    );
};

export default App;
