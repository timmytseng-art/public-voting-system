/* Build prompt
大眾投票表決系統 — 一個公共議題投票與討論的社區平台。獨立執行版本(Firebase 版)。
*/
import React, { useEffect, useMemo, useState } from 'react';
import type { ChatterCategory, ChatterTopic, Organization, UserProfile, ViewName, VoteTopic } from './types';
import {
    getOrCreateLocalUserId,
    loadProfile,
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
import { LoginScreen } from './LoginScreen';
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

export const App = () => {
    const userId = useMemo(() => getOrCreateLocalUserId(), []);
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [bootstrapped, setBootstrapped] = useState(false);
    const [view, setView] = useState<ViewName>('login');
    const [globalError, setGlobalError] = useState<string | null>(null);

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
                    if (mod) existing.isSuspended = mod.isSuspended;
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

    if (!bootstrapped) {
        return <LoadingState label="初始化中..." />;
    }

    if (!profile) {
        return <LoginScreen initialProfile={null} userId={userId} onComplete={handleLoginComplete} error={globalError} />;
    }

    const navigate = (v: ViewName) => {
        setGlobalError(null);
        setView(v);
    };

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
