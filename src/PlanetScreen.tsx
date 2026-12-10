import React, { useEffect, useState } from 'react';
import * as XLSX from 'xlsx';
import type { Feedback, PlanetApp, PlanetSettings, Sponsorship, UserProfile } from './types';
import { DEFAULT_PLANET_SETTINGS } from './types';
import {
    listPlanetApps,
    savePlanetApp,
    deletePlanetApp,
    listPlanetAppImages,
    replacePlanetAppImages,
    getPlanetSettings,
    savePlanetSettings,
    saveSponsorship,
    listSponsorships,
    saveFeedback,
    listFeedback,
    deleteFeedback,
    describeError,
} from './storage';
import { compressImageFile, MAX_SOURCE_IMAGE_BYTES } from './imageUtils';
import { ImageThumbnailWithLightbox } from './ImageLightbox';
import { EmptyState, ErrorBanner, LoadingState } from './Common';
import { AdSlot } from './AdSlot';

// 技鋒星球編輯權限只給這一個帳號(與 App.tsx 的超級管理員相同)。
// 一般使用者只能在「意見回饋」發文、+1,以及送出自己的贊助資料。
const PLANET_EDITOR_EMAIL = 'timmytseng@gmail.com';
const MAX_APP_IMAGES = 5;

type Tab = 'apps' | 'sponsor' | 'feedback';

function fmt(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function toLocalInput(ts: number): string {
    const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 16);
}

function exportRows(rows: Record<string, unknown>[], sheetName: string, filename: string) {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), sheetName);
    XLSX.writeFile(wb, `${filename}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

interface PlanetScreenProps {
    profile: UserProfile;
    onBack: () => void;
}

export const PlanetScreen: React.FC<PlanetScreenProps> = ({ profile, onBack }) => {
    const [tab, setTab] = useState<Tab>('apps');
    const isEditor = (profile.googleEmail || '').toLowerCase() === PLANET_EDITOR_EMAIL;

    return (
        <div style={styles.page}>
            <div style={styles.headerRow}>
                <h1 style={styles.heading}>技鋒星球</h1>
                <button type="button" style={styles.secondaryBtn} onClick={onBack}>
                    回首頁
                </button>
            </div>
            <div style={styles.tabRow}>
                {(
                    [
                        ['apps', '技鋒系列App'],
                        ['sponsor', '贊助支持'],
                        ['feedback', '意見回饋'],
                    ] as [Tab, string][]
                ).map(([k, label]) => (
                    <button key={k} type="button" style={tab === k ? styles.tabActive : styles.tab} onClick={() => setTab(k)}>
                        {label}
                    </button>
                ))}
            </div>
            {tab === 'apps' && <AppsTab isEditor={isEditor} />}
            {tab === 'sponsor' && <SponsorTab profile={profile} isEditor={isEditor} />}
            {tab === 'feedback' && <FeedbackTab profile={profile} isEditor={isEditor} />}
            <AdSlot label="廣告" height={90} />
        </div>
    );
};

// ---------------- 技鋒系列 App ----------------

const emptyDraft = { name: '', version: '', description: '', price: '' };

const AppsTab: React.FC<{ isEditor: boolean }> = ({ isEditor }) => {
    const [apps, setApps] = useState<PlanetApp[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [openId, setOpenId] = useState<string | null>(null);
    const [openImages, setOpenImages] = useState<string[]>([]);
    const [imagesLoading, setImagesLoading] = useState(false);
    const [editingId, setEditingId] = useState<string | 'new' | null>(null);
    const [draft, setDraft] = useState(emptyDraft);
    const [draftImages, setDraftImages] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);

    const load = async () => {
        setLoading(true);
        try {
            setApps(await listPlanetApps());
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    // 點 App 名稱才展開詳細說明與附圖(附圖此時才載入)
    const toggleOpen = async (app: PlanetApp) => {
        if (openId === app.id) {
            setOpenId(null);
            return;
        }
        setOpenId(app.id);
        setOpenImages([]);
        if (app.imageCount > 0) {
            setImagesLoading(true);
            try {
                setOpenImages((await listPlanetAppImages(app.id)).map((i) => i.dataUrl));
            } catch (e) {
                setError(describeError(e));
            } finally {
                setImagesLoading(false);
            }
        }
    };

    const startEdit = async (app?: PlanetApp) => {
        setError(null);
        if (!app) {
            setEditingId('new');
            setDraft(emptyDraft);
            setDraftImages([]);
            return;
        }
        setEditingId(app.id);
        setDraft({ name: app.name, version: app.version, description: app.description, price: app.price });
        setDraftImages(app.imageCount > 0 ? (await listPlanetAppImages(app.id)).map((i) => i.dataUrl) : []);
    };

    const handleAddImages = async (files: FileList | null) => {
        if (!files) return;
        const room = MAX_APP_IMAGES - draftImages.length;
        const picked = Array.from(files).slice(0, room);
        if (files.length > room) setError(`最多 ${MAX_APP_IMAGES} 張附圖,已只加入前 ${room} 張。`);
        const next: string[] = [];
        for (const f of picked) {
            if (f.size > MAX_SOURCE_IMAGE_BYTES) {
                setError('圖片檔案太大(上限 15MB)。');
                continue;
            }
            try {
                next.push(await compressImageFile(f));
            } catch (e) {
                setError(describeError(e));
            }
        }
        setDraftImages((prev) => [...prev, ...next].slice(0, MAX_APP_IMAGES));
    };

    const handleSave = async () => {
        if (!draft.name.trim()) {
            setError('請輸入 App 名稱');
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const now = Date.now();
            const existing = apps.find((a) => a.id === editingId);
            const id = existing ? existing.id : `papp_${now}_${Math.random().toString(36).slice(2, 8)}`;
            await replacePlanetAppImages(id, draftImages);
            await savePlanetApp({
                id,
                name: draft.name.trim(),
                version: draft.version.trim(),
                description: draft.description.trim(),
                price: draft.price.trim(),
                imageCount: draftImages.length,
                createdAt: existing ? existing.createdAt : now,
                updatedAt: now,
            });
            setEditingId(null);
            if (openId === id) setOpenId(null);
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const handleDelete = async (app: PlanetApp) => {
        if (!window.confirm(`確定刪除「${app.name}」?`)) return;
        try {
            await deletePlanetApp(app.id, app.imageCount);
            await load();
        } catch (e) {
            setError(describeError(e));
        }
    };

    if (loading) return <LoadingState />;

    return (
        <div>
            {error && <ErrorBanner message={error} />}
            {isEditor && editingId === null && (
                <button type="button" style={styles.primaryBtnSmall} onClick={() => startEdit()}>
                    + 新增 App
                </button>
            )}

            {editingId !== null && (
                <div style={styles.formBox}>
                    <label style={styles.label}>App 名稱</label>
                    <input style={styles.input} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
                    <div style={styles.row}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <label style={styles.label}>版本</label>
                            <input style={styles.input} value={draft.version} onChange={(e) => setDraft({ ...draft, version: e.target.value })} placeholder="例如:1.0.0" />
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                            <label style={styles.label}>價格</label>
                            <input style={styles.input} value={draft.price} onChange={(e) => setDraft({ ...draft, price: e.target.value })} placeholder="例如:免費 / NT$90" />
                        </div>
                    </div>
                    <label style={styles.label}>軟體說明</label>
                    <textarea style={styles.textarea} rows={4} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} />
                    <label style={styles.label}>
                        附圖({draftImages.length}/{MAX_APP_IMAGES})
                    </label>
                    <div style={styles.thumbRow}>
                        {draftImages.map((src, i) => (
                            <div key={i} style={styles.thumbWrap}>
                                <img src={src} alt={`附圖${i + 1}`} style={styles.thumb} />
                                <button type="button" style={styles.thumbRemove} onClick={() => setDraftImages((p) => p.filter((_, j) => j !== i))}>
                                    ✕
                                </button>
                            </div>
                        ))}
                    </div>
                    {draftImages.length < MAX_APP_IMAGES && (
                        <input type="file" accept="image/*" multiple onChange={(e) => handleAddImages(e.target.files)} />
                    )}
                    <div style={styles.actionRow}>
                        <button type="button" style={styles.secondaryBtn} onClick={() => setEditingId(null)}>
                            取消
                        </button>
                        <button type="button" style={styles.primaryBtnSmall} onClick={handleSave} disabled={busy}>
                            {busy ? '儲存中...' : '儲存'}
                        </button>
                    </div>
                </div>
            )}

            {apps.length === 0 ? (
                <EmptyState title="尚無 App 介紹" />
            ) : (
                <div style={styles.table}>
                    <div style={styles.tableHeader}>
                        <span style={{ flex: 2 }}>App 名稱</span>
                        <span style={{ flex: 1 }}>版本</span>
                        <span style={{ flex: 1 }}>價格</span>
                    </div>
                    {apps.map((app) => (
                        <div key={app.id} style={styles.tableRowWrap}>
                            <div style={styles.tableRow}>
                                <button type="button" style={styles.appNameBtn} onClick={() => toggleOpen(app)}>
                                    {openId === app.id ? '▾ ' : '▸ '}
                                    {app.name}
                                </button>
                                <span style={{ flex: 1, color: '#6b7280' }}>{app.version || '-'}</span>
                                <span style={{ flex: 1, color: '#6b7280' }}>{app.price || '-'}</span>
                            </div>
                            <div style={styles.descLine}>{app.description}</div>
                            {openId === app.id && (
                                <div style={styles.detailBox}>
                                    {imagesLoading ? (
                                        <LoadingState label="載入附圖中..." />
                                    ) : openImages.length === 0 ? (
                                        <div style={styles.muted}>尚無附圖</div>
                                    ) : (
                                        <div style={styles.thumbRow}>
                                            {openImages.map((src, i) => (
                                                <ImageThumbnailWithLightbox key={i} src={src} alt={`${app.name} 附圖${i + 1}`} />
                                            ))}
                                        </div>
                                    )}
                                </div>
                            )}
                            {isEditor && (
                                <div style={styles.editorRow}>
                                    <button type="button" style={styles.linkBtn} onClick={() => startEdit(app)}>
                                        編輯
                                    </button>
                                    <button type="button" style={styles.dangerLinkBtn} onClick={() => handleDelete(app)}>
                                        刪除
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

// ---------------- 贊助支持 ----------------

const SponsorTab: React.FC<{ profile: UserProfile; isEditor: boolean }> = ({ profile, isEditor }) => {
    const [sub, setSub] = useState<'give' | 'mine'>('give');
    const [settings, setSettings] = useState<PlanetSettings>(DEFAULT_PLANET_SETTINGS);
    const [amount, setAmount] = useState('');
    const [remittedAt, setRemittedAt] = useState(() => toLocalInput(Date.now()));
    const [payerName, setPayerName] = useState('');
    const [email, setEmail] = useState(profile.googleEmail || '');
    const [records, setRecords] = useState<Sponsorship[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [editingSettings, setEditingSettings] = useState(false);

    const loadRecords = async () => {
        try {
            setRecords(await listSponsorships(isEditor ? undefined : profile.userId));
        } catch (e) {
            setError(describeError(e));
        }
    };

    useEffect(() => {
        getPlanetSettings().then(setSettings).catch(() => undefined);
        loadRecords();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleSubmit = async () => {
        const n = Number(amount);
        if (!Number.isFinite(n) || n < 100) {
            setError('贊助金額需為 100 元以上');
            return;
        }
        if (!payerName.trim()) {
            setError('請填寫匯款人名稱');
            return;
        }
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
            setError('請填寫正確的 E-mail');
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const now = Date.now();
            await saveSponsorship({
                id: `spon_${now}_${Math.random().toString(36).slice(2, 8)}`,
                userId: profile.userId,
                amount: n,
                remittedAt: new Date(remittedAt).getTime(),
                payerName: payerName.trim(),
                email: email.trim(),
                status: 'pending',
                createdAt: now,
            });
            setAmount('');
            setPayerName('');
            setNotice('已送出,我們核對後會在「我的紀錄」標示已確認。');
            await loadRecords();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const toggleConfirm = async (r: Sponsorship) => {
        try {
            await saveSponsorship({ ...r, status: r.status === 'confirmed' ? 'pending' : 'confirmed' });
            await loadRecords();
        } catch (e) {
            setError(describeError(e));
        }
    };

    const handleExport = () =>
        exportRows(
            records.map((r) => ({
                贊助金額: r.amount,
                匯入時間: fmt(r.remittedAt),
                匯款人名稱: r.payerName,
                'E-mail': r.email,
                匯款銀行: settings.bankCode,
                帳號: settings.bankAccount,
                狀態: r.status === 'confirmed' ? '已確認' : '待確認',
                送出時間: fmt(r.createdAt),
            })),
            '贊助紀錄',
            '技鋒星球_贊助紀錄'
        );

    const saveSettings = async () => {
        try {
            const next = { ...settings, updatedAt: Date.now() };
            await savePlanetSettings(next);
            setSettings(next);
            setEditingSettings(false);
        } catch (e) {
            setError(describeError(e));
        }
    };

    return (
        <div>
            <div style={styles.subTabRow}>
                <button type="button" style={sub === 'give' ? styles.subTabActive : styles.subTab} onClick={() => setSub('give')}>
                    贊助我們
                </button>
                <button type="button" style={sub === 'mine' ? styles.subTabActive : styles.subTab} onClick={() => setSub('mine')}>
                    {isEditor ? '全部紀錄' : '我的紀錄'}
                </button>
            </div>
            {error && <ErrorBanner message={error} />}
            {notice && <div style={styles.successBox}>{notice}</div>}

            {sub === 'give' && (
                <>
                    {editingSettings ? (
                        <div style={styles.formBox}>
                            <label style={styles.label}>標題</label>
                            <input style={styles.input} value={settings.thanksTitle} onChange={(e) => setSettings({ ...settings, thanksTitle: e.target.value })} />
                            <label style={styles.label}>說明</label>
                            <textarea style={styles.textarea} rows={2} value={settings.thanksText} onChange={(e) => setSettings({ ...settings, thanksText: e.target.value })} />
                            <div style={styles.row}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <label style={styles.label}>匯款銀行</label>
                                    <input style={styles.input} value={settings.bankCode} onChange={(e) => setSettings({ ...settings, bankCode: e.target.value })} />
                                </div>
                                <div style={{ flex: 2, minWidth: 0 }}>
                                    <label style={styles.label}>帳號</label>
                                    <input style={styles.input} value={settings.bankAccount} onChange={(e) => setSettings({ ...settings, bankAccount: e.target.value })} />
                                </div>
                            </div>
                            <label style={styles.label}>會員權益說明</label>
                            <textarea style={styles.textarea} rows={2} value={settings.perkText} onChange={(e) => setSettings({ ...settings, perkText: e.target.value })} />
                            <div style={styles.actionRow}>
                                <button type="button" style={styles.secondaryBtn} onClick={() => setEditingSettings(false)}>
                                    取消
                                </button>
                                <button type="button" style={styles.primaryBtnSmall} onClick={saveSettings}>
                                    儲存
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div style={styles.bankCard}>
                            <div style={styles.bankTitle}>{settings.thanksTitle}</div>
                            <div style={styles.bankText}>{settings.thanksText}</div>
                            <div style={styles.bankLine}>匯款銀行:{settings.bankCode}</div>
                            <div style={styles.bankLine}>帳號:{settings.bankAccount}</div>
                            <div style={styles.bankHint}>匯款後請填寫以下資料,以便我們核對確認。</div>
                            {isEditor && (
                                <button type="button" style={styles.linkBtn} onClick={() => setEditingSettings(true)}>
                                    編輯匯款資訊
                                </button>
                            )}
                        </div>
                    )}
                    <div style={styles.perkBox}>🏅 {settings.perkText}</div>

                    <label style={styles.label}>贊助金額(100 元以上)</label>
                    <input style={styles.input} type="number" min={100} value={amount} onChange={(e) => setAmount(e.target.value)} />
                    <label style={styles.label}>匯入時間</label>
                    <input style={styles.input} type="datetime-local" value={remittedAt} onChange={(e) => setRemittedAt(e.target.value)} />
                    <label style={styles.label}>匯款人名稱</label>
                    <input style={styles.input} value={payerName} onChange={(e) => setPayerName(e.target.value)} />
                    <label style={styles.label}>E-mail</label>
                    <input style={styles.input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                    <button type="button" style={styles.primaryBtnFull} onClick={handleSubmit} disabled={busy}>
                        {busy ? '送出中...' : '送出贊助資料'}
                    </button>
                </>
            )}

            {sub === 'mine' && (
                <>
                    {isEditor && records.length > 0 && (
                        <button type="button" style={styles.exportBtn} onClick={handleExport}>
                            📊 匯出 Excel
                        </button>
                    )}
                    {records.length === 0 ? (
                        <EmptyState title="尚無贊助紀錄" />
                    ) : (
                        <div style={styles.list}>
                            {records.map((r) => (
                                <div key={r.id} style={styles.recordRow}>
                                    <span style={styles.heart}>❤</span>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        <div style={styles.recordAmount}>NT${r.amount}</div>
                                        <div style={styles.muted}>
                                            匯款人:{r.payerName}
                                            {isEditor && ` · ${r.email} · ${fmt(r.remittedAt)}`}
                                        </div>
                                    </div>
                                    {isEditor ? (
                                        <button type="button" style={r.status === 'confirmed' ? styles.confirmedTag : styles.pendingBtn} onClick={() => toggleConfirm(r)}>
                                            {r.status === 'confirmed' ? '✅ 已確認' : '標示已確認'}
                                        </button>
                                    ) : (
                                        <span style={r.status === 'confirmed' ? styles.confirmedTag : styles.pendingTag}>
                                            {r.status === 'confirmed' ? '✅ 已確認' : '待確認'}
                                        </span>
                                    )}
                                </div>
                            ))}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

// ---------------- 意見回饋 ----------------

const FeedbackTab: React.FC<{ profile: UserProfile; isEditor: boolean }> = ({ profile, isEditor }) => {
    const [items, setItems] = useState<Feedback[]>([]);
    const [content, setContent] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const load = async () => {
        try {
            setItems(await listFeedback());
        } catch (e) {
            setError(describeError(e));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        load();
    }, []);

    // 累計數 = 原發文者 1 + 其他人的 +1
    const countOf = (f: Feedback) => 1 + f.plusOneIds.length;
    const sorted = [...items].sort((a, b) => countOf(b) - countOf(a) || b.createdAt - a.createdAt);

    const handlePost = async () => {
        if (!content.trim()) {
            setError('請輸入意見內容');
            return;
        }
        setBusy(true);
        setError(null);
        try {
            const now = Date.now();
            await saveFeedback({
                id: `fb_${now}_${Math.random().toString(36).slice(2, 8)}`,
                content: content.trim(),
                authorId: profile.userId,
                authorName: profile.displayName,
                plusOneIds: [],
                createdAt: now,
            });
            setContent('');
            await load();
        } catch (e) {
            setError(describeError(e));
        } finally {
            setBusy(false);
        }
    };

    const togglePlusOne = async (f: Feedback) => {
        if (f.authorId === profile.userId) return;
        const has = f.plusOneIds.includes(profile.userId);
        const updated = { ...f, plusOneIds: has ? f.plusOneIds.filter((id) => id !== profile.userId) : [...f.plusOneIds, profile.userId] };
        setItems((prev) => prev.map((x) => (x.id === f.id ? updated : x)));
        try {
            await saveFeedback(updated);
        } catch (e) {
            setError(describeError(e));
            await load();
        }
    };

    const handleDelete = async (f: Feedback) => {
        if (!window.confirm('確定刪除這則意見?')) return;
        try {
            await deleteFeedback(f.id);
            await load();
        } catch (e) {
            setError(describeError(e));
        }
    };

    const handleExport = () =>
        exportRows(
            sorted.map((f) => ({
                意見內容: f.content,
                累計人數: countOf(f),
                發文者: f.authorName,
                發文時間: fmt(f.createdAt),
            })),
            '意見回饋',
            '技鋒星球_意見回饋'
        );

    if (loading) return <LoadingState />;

    return (
        <div>
            {error && <ErrorBanner message={error} />}
            <div style={styles.formBox}>
                <label style={styles.label}>您的意見</label>
                <textarea style={styles.textarea} rows={3} value={content} onChange={(e) => setContent(e.target.value)} placeholder="若已有人提出相同問題,直接在下方按 +1 即可" />
                <button type="button" style={styles.primaryBtnSmall} onClick={handlePost} disabled={busy}>
                    {busy ? '送出中...' : '送出意見'}
                </button>
            </div>
            {isEditor && items.length > 0 && (
                <button type="button" style={styles.exportBtn} onClick={handleExport}>
                    📊 匯出 Excel
                </button>
            )}
            {sorted.length === 0 ? (
                <EmptyState title="尚無意見回饋" />
            ) : (
                <div style={styles.list}>
                    {sorted.map((f) => {
                        const mine = f.authorId === profile.userId;
                        const plused = f.plusOneIds.includes(profile.userId);
                        return (
                            <div key={f.id} style={styles.feedbackRow}>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={styles.feedbackText}>{f.content}</div>
                                    <div style={styles.muted}>
                                        {f.authorName} · {fmt(f.createdAt)}
                                    </div>
                                </div>
                                <div style={styles.feedbackSide}>
                                    <button
                                        type="button"
                                        style={plused ? styles.plusBtnActive : styles.plusBtn}
                                        onClick={() => togglePlusOne(f)}
                                        disabled={mine}
                                        title={mine ? '自己提出的意見已計 1 次' : '我也有相同問題'}
                                    >
                                        +1 · {countOf(f)}
                                    </button>
                                    {isEditor && (
                                        <button type="button" style={styles.dangerLinkBtn} onClick={() => handleDelete(f)}>
                                            刪除
                                        </button>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
};

const btnBase: React.CSSProperties = { fontSize: '13px', fontWeight: 600, borderRadius: '6px', cursor: 'pointer' };

const styles: Record<string, React.CSSProperties> = {
    page: { padding: '28px 24px 60px', maxWidth: '760px', margin: '0 auto' },
    headerRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' },
    heading: { fontSize: '20px', fontWeight: 700, color: '#1a1d23', margin: 0 },
    tabRow: { display: 'flex', gap: '6px', marginBottom: '16px', flexWrap: 'wrap' },
    tab: { ...btnBase, padding: '7px 13px', border: '1px solid #e2e4e9', backgroundColor: '#fff', color: '#4b5563' },
    tabActive: { ...btnBase, padding: '7px 13px', border: '1px solid #2563eb', backgroundColor: '#eff6ff', color: '#2563eb' },
    subTabRow: { display: 'flex', borderBottom: '1px solid #e2e4e9', marginBottom: '14px' },
    subTab: { flex: 1, padding: '10px', fontSize: '14px', border: 'none', borderBottom: '2px solid transparent', backgroundColor: 'transparent', color: '#4b5563', cursor: 'pointer' },
    subTabActive: { flex: 1, padding: '10px', fontSize: '14px', fontWeight: 600, border: 'none', borderBottom: '2px solid #0f766e', backgroundColor: 'transparent', color: '#0f766e', cursor: 'pointer' },
    secondaryBtn: { ...btnBase, padding: '8px 14px', border: '1px solid #d1d5db', backgroundColor: '#fff', color: '#374151' },
    primaryBtnSmall: { ...btnBase, padding: '8px 14px', border: 'none', backgroundColor: '#2563eb', color: '#fff', marginBottom: '12px' },
    primaryBtnFull: { ...btnBase, width: '100%', marginTop: '18px', padding: '13px', fontSize: '15px', border: 'none', borderRadius: '999px', backgroundColor: '#0f766e', color: '#fff' },
    exportBtn: { ...btnBase, padding: '6px 12px', fontSize: '12.5px', border: '1px solid #2563eb', backgroundColor: '#eff6ff', color: '#2563eb', marginBottom: '10px' },
    linkBtn: { border: 'none', background: 'transparent', color: '#2563eb', fontSize: '12.5px', cursor: 'pointer', padding: '4px 0' },
    dangerLinkBtn: { border: 'none', background: 'transparent', color: '#b91c1c', fontSize: '12.5px', cursor: 'pointer', padding: '4px 0' },
    formBox: { border: '1px solid #e2e4e9', borderRadius: '8px', padding: '14px', backgroundColor: '#f9fafb', marginBottom: '14px' },
    label: { display: 'block', fontSize: '12.5px', fontWeight: 600, color: '#374151', margin: '10px 0 5px' },
    input: { width: '100%', boxSizing: 'border-box', padding: '9px 11px', fontSize: '13.5px', border: '1px solid #d1d5db', borderRadius: '6px', backgroundColor: '#fff', color: '#1a1d23' },
    textarea: { width: '100%', boxSizing: 'border-box', padding: '9px 11px', fontSize: '13.5px', border: '1px solid #d1d5db', borderRadius: '6px', backgroundColor: '#fff', color: '#1a1d23', fontFamily: 'inherit', resize: 'vertical', marginBottom: '8px' },
    row: { display: 'flex', gap: '10px' },
    actionRow: { display: 'flex', gap: '8px', justifyContent: 'flex-end', marginTop: '12px' },
    thumbRow: { display: 'flex', gap: '8px', flexWrap: 'wrap', margin: '6px 0' },
    thumbWrap: { position: 'relative' },
    thumb: { width: '72px', height: '72px', objectFit: 'cover', borderRadius: '6px', border: '1px solid #e2e4e9' },
    thumbRemove: { position: 'absolute', top: '-6px', right: '-6px', width: '20px', height: '20px', borderRadius: '50%', border: 'none', backgroundColor: '#b91c1c', color: '#fff', fontSize: '11px', cursor: 'pointer', lineHeight: '20px', padding: 0 },
    table: { border: '1px solid #e2e4e9', borderRadius: '8px', overflow: 'hidden', backgroundColor: '#fff' },
    tableHeader: { display: 'flex', padding: '10px 16px', backgroundColor: '#f9fafb', fontSize: '12px', fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e2e4e9' },
    tableRowWrap: { padding: '10px 16px', borderBottom: '1px solid #f1f2f4' },
    tableRow: { display: 'flex', alignItems: 'center', fontSize: '13.5px' },
    appNameBtn: { flex: 2, textAlign: 'left', border: 'none', background: 'transparent', color: '#2563eb', fontWeight: 600, fontSize: '14px', cursor: 'pointer', padding: 0 },
    descLine: { fontSize: '12.5px', color: '#4b5563', marginTop: '4px', whiteSpace: 'pre-wrap' },
    detailBox: { marginTop: '8px', padding: '10px', backgroundColor: '#f9fafb', borderRadius: '6px' },
    editorRow: { display: 'flex', gap: '14px', marginTop: '4px' },
    muted: { fontSize: '12px', color: '#6b7280', marginTop: '2px' },
    bankCard: { backgroundColor: '#d1ebe6', borderRadius: '12px', padding: '16px 18px', marginBottom: '12px' },
    bankTitle: { fontSize: '17px', fontWeight: 700, color: '#1a1d23', marginBottom: '6px' },
    bankText: { fontSize: '13.5px', color: '#374151', marginBottom: '8px' },
    bankLine: { fontSize: '15px', color: '#1a1d23', margin: '2px 0' },
    bankHint: { fontSize: '12.5px', color: '#6b7280', marginTop: '8px' },
    perkBox: { backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: '10px', padding: '12px 14px', fontSize: '13.5px', color: '#374151', lineHeight: 1.6, marginBottom: '6px' },
    successBox: { backgroundColor: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', borderRadius: '6px', padding: '9px 12px', fontSize: '13px', marginBottom: '12px' },
    list: { display: 'flex', flexDirection: 'column', gap: '8px' },
    recordRow: { display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 14px', border: '1px solid #e2e4e9', borderRadius: '8px', backgroundColor: '#fff' },
    heart: { color: '#e11d48', fontSize: '20px' },
    recordAmount: { fontSize: '16px', fontWeight: 700, color: '#1a1d23' },
    confirmedTag: { flexShrink: 0, fontSize: '12.5px', color: '#15803d', border: 'none', background: 'transparent', cursor: 'pointer' },
    pendingTag: { flexShrink: 0, fontSize: '12.5px', color: '#92400e' },
    pendingBtn: { ...btnBase, flexShrink: 0, padding: '5px 10px', fontSize: '12px', border: '1px solid #d1d5db', backgroundColor: '#fff', color: '#374151' },
    feedbackRow: { display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '12px 14px', border: '1px solid #e2e4e9', borderRadius: '8px', backgroundColor: '#fff' },
    feedbackText: { fontSize: '13.5px', color: '#1a1d23', lineHeight: 1.6, whiteSpace: 'pre-wrap' },
    feedbackSide: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px', flexShrink: 0 },
    plusBtn: { ...btnBase, padding: '5px 12px', fontSize: '12.5px', border: '1px solid #d1d5db', borderRadius: '999px', backgroundColor: '#fff', color: '#4b5563' },
    plusBtnActive: { ...btnBase, padding: '5px 12px', fontSize: '12.5px', border: '1px solid #2563eb', borderRadius: '999px', backgroundColor: '#eff6ff', color: '#2563eb' },
};
