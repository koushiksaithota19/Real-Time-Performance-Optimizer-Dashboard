import { useEffect, useMemo, useState } from "react";
import { Line } from "react-chartjs-2";
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Legend,
} from "chart.js";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

type Metrics = {
    lcp: number | null;
    cls: number | null;
    fid: number | null;
    ttfb: number | null;
};

type AuditResult = {
    url: string;
    metrics: Metrics;
    score: number;
    suggestions: string[];
    timestamp: string;
};

const defaults: Metrics = {
    lcp: null,
    cls: null,
    fid: null,
    ttfb: null,
};

const thresholds = {
    lcp: 2500,
    cls: 0.1,
    fid: 100,
};

const coreMetrics = ["lcp", "cls", "fid"] as const;

const formatMs = (value: number | null) =>
    value === null ? "—" : `${Math.round(value)} ms`;

const statusLabel = (value: number | null, metric: keyof typeof thresholds) => {
    if (value === null) return "Unknown";
    return value <= thresholds[metric] ? "Good" : "Needs Attention";
};

const endpoint = "http://localhost:4000/api/audit";

export default function Home() {
    const [url, setUrl] = useState("https://example.com");
    const [liveMetrics, setLiveMetrics] = useState<Metrics>(defaults);
    const [auditResult, setAuditResult] = useState<AuditResult | null>(null);
    const [history, setHistory] = useState<AuditResult[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [socketMessage, setSocketMessage] = useState<string>("Connecting to live feed...");

    useEffect(() => {
        const saved = window.localStorage.getItem("perf-audit-history");
        if (saved) {
            try {
                setHistory(JSON.parse(saved));
            } catch {
                window.localStorage.removeItem("perf-audit-history");
            }
        }
    }, []);

    useEffect(() => {
        window.localStorage.setItem("perf-audit-history", JSON.stringify(history));
    }, [history]);

    useEffect(() => {
        let lcpObserver: PerformanceObserver | null = null;
        let clsObserver: PerformanceObserver | null = null;
        let fidObserver: PerformanceObserver | null = null;

        if (typeof PerformanceObserver !== "undefined") {
            try {
                lcpObserver = new PerformanceObserver((entryList) => {
                    const entries = entryList.getEntries();
                    const last = entries[entries.length - 1] as any;
                    setLiveMetrics((prev) => ({ ...prev, lcp: Math.round(last?.renderTime ?? last?.loadTime ?? prev.lcp ?? 0) }));
                });
                lcpObserver.observe({ type: "largest-contentful-paint", buffered: true });
            } catch { }

            try {
                clsObserver = new PerformanceObserver((entryList) => {
                    const entries = entryList.getEntries() as PerformanceEntry[];
                    const total = entries.reduce((sum, entry) => sum + (entry as any).value, 0);
                    setLiveMetrics((prev) => ({ ...prev, cls: Number(total.toFixed(3)) }));
                });
                clsObserver.observe({ type: "layout-shift", buffered: true });
            } catch { }

            try {
                fidObserver = new PerformanceObserver((entryList) => {
                    const entries = entryList.getEntries() as any[];
                    if (!entries.length) return;
                    const fid = entries[entries.length - 1].processingStart - entries[entries.length - 1].startTime;
                    setLiveMetrics((prev) => ({ ...prev, fid: Math.round(fid) }));
                });
                fidObserver.observe({ type: "first-input", buffered: true });
            } catch { }
        }

        return () => {
            lcpObserver?.disconnect();
            clsObserver?.disconnect();
            fidObserver?.disconnect();
        };
    }, []);

    useEffect(() => {
        if (typeof window === "undefined") return;
        const socket = new WebSocket("ws://localhost:4000/live");

        socket.addEventListener("open", () => {
            setSocketMessage("Live engine connected — real-time audit events ready.");
        });

        socket.addEventListener("message", (event) => {
            const payload = JSON.parse(event.data);
            setSocketMessage(payload.message || JSON.stringify(payload));
        });

        socket.addEventListener("error", () => {
            setSocketMessage("WebSocket error — backend live feed may be offline.");
        });

        return () => {
            socket.close();
        };
    }, []);

    const chartData = useMemo(() => {
        return {
            labels: history.map((item) => new Date(item.timestamp).toLocaleTimeString()),
            datasets: [
                {
                    label: "LCP (ms)",
                    data: history.map((item) => item.metrics.lcp ?? 0),
                    borderColor: "#38bdf8",
                    backgroundColor: "rgba(56, 189, 248, 0.25)",
                    tension: 0.3,
                },
                {
                    label: "CLS",
                    data: history.map((item) => item.metrics.cls ?? 0),
                    borderColor: "#f97316",
                    backgroundColor: "rgba(249, 115, 22, 0.2)",
                    tension: 0.3,
                },
            ],
        };
    }, [history]);

    const beforeAfter = useMemo(() => {
        if (history.length < 2) return null;
        const before = history[history.length - 2].metrics;
        const after = history[history.length - 1].metrics;
        return { before, after };
    }, [history]);

    const handleAudit = async () => {
        setError(null);
        setLoading(true);

        try {
            const response = await fetch(`${endpoint}?url=${encodeURIComponent(url)}`);
            if (!response.ok) {
                const body = await response.text();
                throw new Error(body || "Audit request failed");
            }
            const data: AuditResult = await response.json();
            setAuditResult(data);
            setHistory((prev) => [data, ...prev].slice(0, 8));
        } catch (err) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen px-4 py-8 sm:px-8">
            <div className="mx-auto max-w-7xl rounded-3xl border border-slate-700 bg-slate-950/80 p-8 shadow-glow backdrop-blur-xl">
                <header className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <p className="text-sm uppercase tracking-[0.35em] text-cyan-300/80">Performance Intelligence</p>
                        <h1 className="mt-3 text-4xl font-semibold text-white sm:text-5xl">Real-Time Performance Optimizer</h1>
                        <p className="mt-4 max-w-2xl text-slate-400">
                            Analyze Core Web Vitals live, compare before/after results, and get automated suggestions for LCP, CLS, and FID.
                        </p>
                    </div>
                    <div className="rounded-3xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-sm text-cyan-200">
                        Live feed: {socketMessage}
                    </div>
                </header>

                <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
                    <div className="space-y-6">
                        <div className="rounded-3xl border border-slate-700 bg-slate-900/80 p-6 shadow-xl">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <h2 className="text-xl font-semibold text-white">URL Performance Audit</h2>
                                    <p className="text-sm text-slate-400">Enter any website URL to trigger a Lighthouse-powered audit.</p>
                                </div>
                                <button
                                    className="rounded-full bg-cyan-500 px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
                                    onClick={handleAudit}
                                    disabled={loading}
                                >
                                    {loading ? "Auditing..." : "Run Audit"}
                                </button>
                            </div>
                            <div className="mt-6 grid gap-4 sm:grid-cols-[1fr_160px]">
                                <input
                                    value={url}
                                    onChange={(event) => setUrl(event.target.value)}
                                    placeholder="https://your-site.com"
                                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/90 px-4 py-3 text-slate-200 outline-none transition focus:border-cyan-400"
                                />
                                <div className="rounded-2xl border border-slate-700 bg-slate-950/90 p-4 text-sm text-slate-300">
                                    Enter a URL and click audit to compare performance over time.
                                </div>
                            </div>
                            {error ? <p className="mt-4 rounded-2xl bg-red-500/10 p-4 text-sm text-red-300">{error}</p> : null}
                        </div>

                        <div className="grid gap-6 lg:grid-cols-2">
                            {coreMetrics.map((metric) => (
                                <div key={metric} className="rounded-3xl border border-slate-700 bg-slate-900/80 p-5 shadow-xl">
                                    <p className="text-sm uppercase tracking-[0.24em] text-slate-400">{metric.toUpperCase()}</p>
                                    <p className="mt-4 text-3xl font-semibold text-white">
                                        {metric === "cls" ? liveMetrics.cls?.toFixed(3) ?? "—" : formatMs(liveMetrics[metric])}
                                    </p>
                                    <p className="mt-2 text-sm text-slate-400">Live browser metric</p>
                                    <span className="mt-4 inline-flex rounded-full bg-slate-800/90 px-3 py-1 text-xs font-medium text-cyan-300">
                                        {statusLabel(liveMetrics[metric], metric)}
                                    </span>
                                </div>
                            ))}
                        </div>

                        <div className="rounded-3xl border border-slate-700 bg-slate-900/80 p-6 shadow-xl">
                            <h2 className="text-xl font-semibold text-white">Historical Trend</h2>
                            <p className="mt-2 text-sm text-slate-400">Stored audit results help you track improvements over time.</p>
                            <div className="mt-6">
                                {history.length ? (
                                    <Line data={chartData} options={{ responsive: true, plugins: { legend: { labels: { color: "#cbd5e1" } } }, scales: { x: { ticks: { color: "#94a3b8" } }, y: { ticks: { color: "#94a3b8" } } } }} />
                                ) : (
                                    <div className="rounded-3xl border border-dashed border-slate-700/80 bg-slate-950/70 p-8 text-center text-slate-500">Run your first audit to see historical trends.</div>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <div className="rounded-3xl border border-slate-700 bg-slate-900/80 p-6 shadow-xl">
                            <h2 className="text-xl font-semibold text-white">Audit Summary</h2>
                            <p className="mt-2 text-sm text-slate-400">Live suggestions are generated from the performance report.</p>

                            {auditResult ? (
                                <div className="mt-6 space-y-5">
                                    <div className="rounded-3xl bg-slate-950/70 p-5">
                                        <p className="text-xs uppercase tracking-[0.24em] text-cyan-300/80">Result</p>
                                        <p className="mt-3 text-3xl font-semibold text-white">{auditResult.score.toFixed(1)}%</p>
                                        <p className="mt-1 text-sm text-slate-400">Generated: {new Date(auditResult.timestamp).toLocaleString()}</p>
                                    </div>

                                    <div className="grid gap-4">
                                        {auditResult.suggestions.map((suggestion, index) => (
                                            <div key={index} className="rounded-3xl border border-slate-700 bg-slate-950/80 p-4 text-slate-200">
                                                <p className="font-semibold text-white">Suggestion #{index + 1}</p>
                                                <p className="mt-2 text-sm text-slate-400">{suggestion}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ) : (
                                <div className="mt-6 rounded-3xl border border-dashed border-slate-700/80 bg-slate-950/70 p-8 text-center text-slate-500">Start an audit to populate performance results and recommendations.</div>
                            )}
                        </div>

                        <div className="rounded-3xl border border-slate-700 bg-slate-900/80 p-6 shadow-xl">
                            <h2 className="text-xl font-semibold text-white">Before vs After</h2>
                            <p className="mt-2 text-sm text-slate-400">Compare the last two audit runs.</p>
                            {beforeAfter ? (
                                <div className="mt-6 space-y-4">
                                    {(["lcp", "cls", "fid"] as Array<keyof Metrics>).map((metric) => (
                                        <div key={metric} className="grid gap-3 rounded-3xl border border-slate-700/80 bg-slate-950/70 p-4 sm:grid-cols-3 sm:items-center">
                                            <div>
                                                <p className="text-sm text-slate-400 uppercase tracking-[0.24em]">{metric.toUpperCase()}</p>
                                                <p className="mt-1 text-base font-semibold text-white">{metric === "cls" ? beforeAfter.before.cls?.toFixed(3) ?? "—" : formatMs(beforeAfter.before[metric])}</p>
                                            </div>
                                            <div>
                                                <p className="text-sm text-slate-400">After</p>
                                                <p className="mt-1 text-base font-semibold text-white">{metric === "cls" ? beforeAfter.after.cls?.toFixed(3) ?? "—" : formatMs(beforeAfter.after[metric])}</p>
                                            </div>
                                            <div className="text-right text-sm font-medium text-cyan-300">
                                                {metric === "cls"
                                                    ? beforeAfter.after.cls !== null && beforeAfter.before.cls !== null
                                                        ? `${((beforeAfter.after.cls - beforeAfter.before.cls) * 100).toFixed(1)}%`
                                                        : "—"
                                                    : beforeAfter.after[metric] !== null && beforeAfter.before[metric] !== null
                                                        ? `${Math.round(((beforeAfter.after[metric] ?? 0) - (beforeAfter.before[metric] ?? 0)) / (beforeAfter.before[metric] ?? 1) * 100)}%`
                                                        : "—"}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="mt-6 rounded-3xl border border-dashed border-slate-700/80 bg-slate-950/70 p-8 text-center text-slate-500">Run at least two audits to compare results.</div>
                            )}
                        </div>
                    </div>
                </section>
            </div>
        </main>
    );
}
