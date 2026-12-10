// Exports a vote topic's ballots (with each voter's real name / code) as an
// Excel file. Used by the 匯出投票結果 button — only available for
// 'members'-visibility topics that have requiresRealName enabled, shown
// only to the topic creator / an admin (see VoteListScreen.tsx).

import * as XLSX from 'xlsx';
import type { VoteBallot, VoteTopic } from './types';

function formatDate(ts: number): string {
    const d = new Date(ts);
    return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes()
    ).padStart(2, '0')}`;
}

export function exportVoteResultsToExcel(topic: VoteTopic, ballots: VoteBallot[]): void {
    const optionLabel = (optionId: string) => topic.options.find((o) => o.id === optionId)?.label || optionId;

    // Sheet 1: per-option tally (agree/oppose counts), matching what the
    // detail screen already shows on screen.
    const tally: Record<string, { agree: number; oppose: number }> = {};
    for (const opt of topic.options) tally[opt.id] = { agree: 0, oppose: 0 };
    for (const b of ballots) {
        if (tally[b.optionId]) tally[b.optionId][b.stance]++;
    }
    const summaryRows = topic.options.map((opt) => ({
        選項: opt.label,
        同意票數: tally[opt.id].agree,
        反對票數: tally[opt.id].oppose,
        合計: tally[opt.id].agree + tally[opt.id].oppose,
    }));

    // Sheet 2: one row per ballot, with the voter's real name/code — this
    // is the detail the "需實名或代碼" option exists to make auditable.
    const detailRows = ballots.map((b) => ({
        選項: optionLabel(b.optionId),
        立場: b.stance === 'agree' ? '同意' : '反對',
        實名或代碼: b.realNameOrCode || '',
        投票時間: formatDate(b.createdAt),
    }));

    const workbook = XLSX.utils.book_new();
    const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
    const detailSheet = XLSX.utils.json_to_sheet(detailRows);
    XLSX.utils.book_append_sheet(workbook, summarySheet, '投票結果統計');
    XLSX.utils.book_append_sheet(workbook, detailSheet, '投票明細(含實名)');

    const safeTitle = topic.title.replace(/[\\/:*?"<>|]/g, '_').slice(0, 40);
    const filename = `投票結果_${safeTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`;
    XLSX.writeFile(workbook, filename);
}
