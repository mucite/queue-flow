import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import axiosInstance from '../../api/axios';
import { formatEthiopianDateOnly } from '../../utils/ethiopian';

/*
 * The owner's history, from GET /stats/provider/history: per day and per
 * service, how many were booked, seen, missed and cancelled, how many came in
 * at the desk, and the average wait from their time to being called. Days are
 * Addis Ababa calendar days. CSV for anyone who wants it in a spreadsheet.
 */

interface Row {
    total: number;
    completed: number;
    missed: number;
    cancelled: number;
    walkIns: number;
    avgWaitMin: number | null;
}
interface History {
    from: string;
    to: string;
    days: (Row & { day: string })[];
    services: (Row & { serviceId: string; name: string })[];
    totals: Row | null;
}

const RANGES = [7, 30, 90] as const;

export default function ProviderReports() {
    const { t, i18n } = useTranslation();
    const lang: 'en' | 'am' = i18n.language === 'am' ? 'am' : 'en';
    const [range, setRange] = useState<typeof RANGES[number]>(30);
    const [data, setData] = useState<History | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        const controller = new AbortController();
        axiosInstance.get<History>(`/stats/provider/history?days=${range}`, { signal: controller.signal })
            .then(res => { setData(res.data); setFailed(false); })
            .catch(err => { if (!controller.signal.aborted) setFailed(Boolean(err)); });
        return () => controller.abort();
    }, [range]);

    const ethDay = (day: string) => formatEthiopianDateOnly(`${day}T12:00:00+03:00`, lang);
    const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '–');
    const wait = (min: number | null) => (min == null ? '–' : t('providerReports.minutes', { count: min, defaultValue: '{{count}} min' }));

    const columns = [
        t('providerReports.booked', 'Booked'),
        t('providerReports.seen', 'Seen'),
        t('providerReports.missed', 'No-show'),
        t('providerReports.cancelled', 'Cancelled'),
        t('providerReports.walkIns', 'Walk-ins'),
        t('providerReports.avgWait', 'Avg wait'),
    ];
    const cells = (r: Row) => [r.total, r.completed, r.missed, r.cancelled, r.walkIns, wait(r.avgWaitMin)];

    const downloadCsv = () => {
        if (!data) return;
        const header = ['date_gregorian', 'date_ethiopian', 'booked', 'seen', 'no_show', 'cancelled', 'walk_ins', 'avg_wait_min'];
        const lines = data.days.map(d => [d.day, ethDay(d.day), d.total, d.completed, d.missed, d.cancelled, d.walkIns, d.avgWaitMin ?? '']);
        const csv = [header, ...lines].map(row => row.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
        const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `teraye-report-${data.from}-to-${data.to}.csv`;
        a.click();
        URL.revokeObjectURL(url);
    };

    const totals = data?.totals;

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex rounded-full border border-line p-0.5 bg-white" role="tablist">
                    {RANGES.map(r => (
                        <button
                            key={r}
                            role="tab"
                            aria-selected={range === r}
                            onClick={() => setRange(r)}
                            className={`rounded-full px-3 py-1.5 text-sm transition-colors ${range === r ? 'bg-brand text-white' : 'text-body hover:bg-subtle'}`}
                        >
                            {t('providerReports.lastDays', { count: r, defaultValue: 'Last {{count}} days' })}
                        </button>
                    ))}
                </div>
                <button
                    onClick={downloadCsv}
                    disabled={!data?.days.length}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-line bg-white hover:bg-subtle text-ink text-sm font-semibold px-4 py-2 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    {t('providerReports.csv', 'Download CSV')}
                </button>
            </div>

            {failed && <p className="rounded-lg border px-4 py-3 text-sm bg-red-50 border-red-200 text-red-800">{t('providerReports.failed', 'Could not load the report.')}</p>}

            {totals && (
                <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {[
                        [t('providerReports.booked', 'Booked'), totals.total, ''],
                        [t('providerReports.seen', 'Seen'), totals.completed, pct(totals.completed, totals.total)],
                        [t('providerReports.missed', 'No-show'), totals.missed, pct(totals.missed, totals.total)],
                        [t('providerReports.avgWait', 'Avg wait'), wait(totals.avgWaitMin), ''],
                    ].map(([label, value, sub]) => (
                        <div key={String(label)} className="bg-white border border-line rounded-lg p-4 sm:p-5">
                            <div className="text-sm text-muted">{label}</div>
                            <div className="mt-1 text-2xl sm:text-3xl font-semibold text-ink tabular-nums">{value}</div>
                            {sub && <div className="text-sm text-muted">{sub}</div>}
                        </div>
                    ))}
                </section>
            )}

            {data && data.days.length === 0 && (
                <p className="text-sm text-muted">{t('providerReports.empty', 'No appointments in this period yet.')}</p>
            )}

            {data && data.services.length > 1 && (
                <ReportTable
                    title={t('providerReports.byService', 'By service')}
                    columns={columns}
                    rows={data.services.map(s => ({ key: s.serviceId, label: s.name, cells: cells(s) }))}
                />
            )}

            {data && data.days.length > 0 && (
                <ReportTable
                    title={t('providerReports.byDay', 'By day')}
                    columns={columns}
                    rows={data.days.map(d => ({ key: d.day, label: ethDay(d.day), cells: cells(d) }))}
                />
            )}
        </div>
    );
}

function ReportTable({ title, columns, rows }: {
    title: string;
    columns: string[];
    rows: { key: string; label: string; cells: (string | number)[] }[];
}) {
    return (
        <section className="bg-white border border-line rounded-lg overflow-hidden">
            <h3 className="px-4 py-3 text-base font-semibold text-ink">{title}</h3>
            <div className="overflow-x-auto">
                <table className="w-full text-sm">
                    <thead className="bg-subtle">
                        <tr className="text-left text-sm text-muted">
                            <th className="px-4 py-3 font-medium" />
                            {columns.map(c => <th key={c} className="px-3 py-3 font-medium text-right whitespace-nowrap">{c}</th>)}
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {rows.map(r => (
                            <tr key={r.key}>
                                <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">{r.label}</td>
                                {r.cells.map((v, i) => <td key={i} className="px-3 py-3 text-right tabular-nums text-body whitespace-nowrap">{v}</td>)}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
