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
import { isGoogleSignedIn } from './firebase';
import { LoginScreen } from './LoginScreen';
import { GoogleSignInGate } from './GoogleSignInGate';
import { NavBar } from './NavBar';
import { HomeScreen } from './HomeScreen';
import { CreateVoteScreen } from './CreateVoteScreen';
import { VoteListScreen } from './VoteListScreen';
import { VoteDetailScreen } from './VoteDetailScreen';
import { OrganizationScreen } from './OrganizationScreen';
import { OrgDetailScreen } from './OrgDetailScreen';
import { ChatterHomeScreen, ChatterListScreen } from './ChatterListScreen';
import { ChatterDetailScreen } from './ChatterDetailScreen';
import { AdminScreen } from './AdminScreen';
import { LoadingState, ErrorBanner } from './Common';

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
            setPendingGoogleView(v);
            return;
        }
        setView(v);
    };

    const handleGoogleSignedIn = async (googleUid: string, email: string | null) => {
        if (!profile) return;
        try {
            // If this Google account already has a profile (e.g. signed in from
            // another browser before), reuse that identity instead of letting
            // this browser's fresh anonymous handle stand in for it.
            const existingForGoogle = await loadProfileByGoogleUid(googleUid);
            const base = existingForGoogle || profile;
            const updatedProfile: UserProfile = {
                ...base,
                userId: existingForGoogle ? existingForGoogle.userId : profile.userId,
                googleUid,
                googleEmail: email,
                updatedAt: Date.now(),
            };
            await saveProfile(updatedProfile);
            setProfile(updatedProfile);
            const target = pendingGoogleView;
            setPendingGoogleView(null);
            if (target) setView(target);
        } catch (e) {
            setGlobalError(describeError(e));
        }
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
                onBack={() => setPendingGoogleView(null)}
            />
        );
    }

    const renderBody = () => {
        switch (view) {
            case 'home':
                return (
                    <HomeScreen
                        profile={profile}
                        activeCount={voteTopics.filter((t) => t.endAt > Date.now()).length}
                        endedCount={voteTopics.filter((t) => t.endAt <= Date.now()).length}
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
                    />
                );
            }
            case 'organizations':
                return (
                    <OrganizationScreen
                        profile={profile}
                        organizations={organizations}
                        onBack={() => navigate('home')}
                        onCreate={async (name, city, district) => {
                            try {
                                const org: Organization = {
                                    id: `org_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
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
                return <OrgDetailScreen organization={org} profile={profile} onBack={() => navigate('organizations')} />;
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
                        onCreate={async (title, content, endAt) => {
                            try {
                                const now = Date.now();
                                const topic: ChatterTopic = {
                                    id: `chat_${now}_${Math.random().toString(36).slice(2, 8)}`,
                                    category: activeChatterCategory,
                                    title,
                                    content,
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
            <NavBar profile={profile} current={view} onNavigate={navigate} />
            {globalError && <ErrorBanner message={globalError} />}
            {renderBody()}
        </div>
    );
};

export default App;
