import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Volume2 } from 'lucide-react';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { usePageMeta } from '../../hooks/usePageMeta';
import { TIERS } from '../../config/pricing';
import { loadAmharicClips, callClips, playClips, type Clips } from '../../utils/amharicVoice';
import { CLINIC_COPY } from './clinicContent';

/**
 * The home page, for the person who buys Teraye: a clinic manager.
 *
 * Opens on the thing that changes in their waiting room — the TV calling a
 * number — and lets them hear it in the recorded Amharic voice the board
 * itself uses. Everything else stays quiet: a calm, clinical page in teal and
 * white, with the amber of a call display used only on the board.
 */

const DEMO_LINK = 'https://t.me/easymaz';
const FONT_HREF = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=Noto+Sans+Ethiopic:wght@400;600;700&display=swap';

const palette = {
    '--paper': '#F6F9F8',
    '--ink': '#122321',
    '--soft': '#5A6B68',
    '--teal': '#0E5C57',
    '--teal-deep': '#0A4642',
    '--scrub': '#D7ECE7',
    '--rule': '#DCE6E3',
    '--amber': '#F2B544',
} as React.CSSProperties;

const fmt = (n: number) => n.toLocaleString('en-US');

function CallBoard({ copy }: { copy: (typeof CLINIC_COPY)['en'] }) {
    const [calling, setCalling] = useState(false);
    const [unavailable, setUnavailable] = useState(false);
    const ctxRef = useRef<AudioContext | null>(null);
    const clipsRef = useRef<Clips | null>(null);

    const hear = async () => {
        if (calling) return;
        setCalling(true);
        try {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            ctxRef.current ??= new Ctx();
            await ctxRef.current.resume();
            clipsRef.current ??= await loadAmharicClips(ctxRef.current);
            const names = callClips(clipsRef.current, 12, { place: 'room', n: 2 }, 'room');
            if (!names) { setUnavailable(true); return; }
            await playClips(ctxRef.current, clipsRef.current, names);
        } catch {
            setUnavailable(true);
        } finally {
            setCalling(false);
        }
    };

    return (
        <figure className="m-0">
            {/* The TV on the waiting-room wall, as the clinic will see it */}
            <div className="rounded-[18px] bg-[var(--scrub)] p-3 sm:p-4">
                <div className="rounded-xl bg-[#0D1B1A] text-white px-6 py-6 sm:px-8 sm:py-8 shadow-[0_24px_48px_-24px_rgba(10,70,66,0.55)]">
                    <div className="flex items-baseline justify-between text-[13px] text-white/55">
                        <span>{copy.boardNow}</span>
                        <span>ተራዬ</span>
                    </div>
                    <div className="mt-3 flex items-end gap-5 sm:gap-7">
                        <span
                            className={`font-semibold leading-none tabular-nums text-[var(--amber)] text-[96px] sm:text-[128px] tracking-[-0.04em] ${calling ? 'motion-safe:animate-pulse' : ''}`}
                            aria-label="12"
                        >
                            12
                        </span>
                        <div className="pb-3 sm:pb-5">
                            <div className="text-[28px] sm:text-[34px] font-semibold leading-tight">ክፍል 2</div>
                            <div className="text-[15px] text-white/60">{copy.boardRoom}</div>
                        </div>
                    </div>
                    <div className="mt-6 border-t border-white/10 pt-4 flex items-center gap-4 text-white/70 text-[15px]">
                        <span className="text-white/45">{copy.boardNext}</span>
                        <span className="tabular-nums">13</span>
                        <span className="tabular-nums">14</span>
                        <span className="tabular-nums">15</span>
                    </div>
                </div>
            </div>
            <figcaption className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button
                    type="button"
                    onClick={hear}
                    disabled={calling || unavailable}
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--ink)] text-white px-5 py-2.5 text-[15px] font-medium hover:bg-black disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
                >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    {calling ? copy.hearing : copy.hear}
                </button>
                <span className="text-[14px] text-[var(--soft)] max-w-[34ch]">{copy.hearNote}</span>
            </figcaption>
        </figure>
    );
}

export default function ClinicLanding() {
    const { i18n } = useTranslation();
    const am = i18n.language === 'am';
    const copy = CLINIC_COPY[am ? 'am' : 'en'];
    const location = useLocation();
    const base = am ? '/am' : '';

    usePageMeta({ title: copy.metaTitle, description: copy.metaDescription });

    // The fonts are this page's own; loaded once, on first visit
    useEffect(() => {
        if (document.querySelector(`link[href="${FONT_HREF}"]`)) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = FONT_HREF;
        document.head.appendChild(link);
    }, []);

    // The header's Business tab points at /#business
    useEffect(() => {
        if (location.hash !== '#business') return;
        document.getElementById('provider-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [location.hash]);

    return (
        <div
            style={{ ...palette, fontFamily: '"IBM Plex Sans", "Noto Sans Ethiopic", system-ui, sans-serif' }}
            className="min-h-screen bg-[var(--paper)] text-[var(--ink)] antialiased"
        >
            <Header />

            <main>
                {/* Hero: what changes in the waiting room, and how it sounds */}
                <section className="px-4 sm:px-6 pt-28 sm:pt-36 pb-16 sm:pb-24">
                    <div className="max-w-6xl mx-auto grid lg:grid-cols-[1.05fr_1fr] gap-12 lg:gap-16 items-center">
                        <div>
                            <h1 className="text-[40px] leading-[1.12] sm:text-[56px] sm:leading-[1.06] font-semibold tracking-[-0.02em] max-w-[16ch]">
                                {copy.heroTitle}
                            </h1>
                            <p className="mt-6 text-[18px] sm:text-[20px] leading-[1.6] text-[var(--soft)] max-w-[46ch]">
                                {copy.heroBody}
                            </p>
                            <div className="mt-9 flex flex-wrap gap-3">
                                <a
                                    href={DEMO_LINK}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center rounded-lg bg-[var(--teal)] text-white px-6 py-3.5 text-[16px] font-semibold hover:bg-[var(--teal-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
                                >
                                    {copy.demoCta}
                                </a>
                                <Link
                                    to="/provider/register"
                                    className="inline-flex items-center rounded-lg border border-[var(--teal)] text-[var(--teal)] px-6 py-3.5 text-[16px] font-semibold hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)]"
                                >
                                    {copy.registerCta}
                                </Link>
                            </div>
                            <p className="mt-7 text-[15px]">
                                <Link to={`${base}/book`} className="text-[var(--soft)] underline decoration-[var(--rule)] underline-offset-4 hover:text-[var(--ink)]">
                                    {copy.patientLink}
                                </Link>
                            </p>
                        </div>
                        <CallBoard copy={copy} />
                    </div>
                </section>

                {/* A morning, in order: a real sequence, so it is numbered */}
                <section className="px-4 sm:px-6 py-16 sm:py-20 bg-white border-y border-[var(--rule)]">
                    <div className="max-w-6xl mx-auto">
                        <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.01em]">{copy.morningTitle}</h2>
                        <ol className="mt-10 grid md:grid-cols-3 gap-10 md:gap-8 list-none p-0">
                            {copy.morning.map((step, i) => (
                                <li key={step.title} className="relative pl-12">
                                    <span className="absolute left-0 top-0 w-8 h-8 rounded-full bg-[var(--scrub)] text-[var(--teal)] text-[15px] font-semibold flex items-center justify-center tabular-nums">
                                        {i + 1}
                                    </span>
                                    <h3 className="text-[18px] font-semibold leading-snug">{step.title}</h3>
                                    <p className="mt-2 text-[16px] leading-[1.6] text-[var(--soft)] max-w-[38ch]">{step.body}</p>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                {/* What it does for a clinic */}
                <section id="provider-section" className="px-4 sm:px-6 py-16 sm:py-24 scroll-mt-24">
                    <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_2fr] gap-10 lg:gap-16">
                        <div>
                            <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.01em] max-w-[14ch]">{copy.featuresTitle}</h2>
                            <div className="mt-8">
                                <h3 className="text-[15px] font-semibold text-[var(--soft)]">{copy.whoTitle}</h3>
                                <ul className="mt-3 space-y-2 list-none p-0">
                                    {copy.who.map(w => (
                                        <li key={w} className="text-[16px] flex gap-3">
                                            <span className="mt-[9px] w-1.5 h-1.5 rounded-full bg-[var(--teal)] shrink-0" aria-hidden="true" />
                                            {w}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>
                        <dl className="grid sm:grid-cols-2 gap-x-10 m-0">
                            {copy.features.map(f => (
                                <div key={f.title} className="py-5 border-t border-[var(--rule)]">
                                    <dt className="text-[17px] font-semibold">{f.title}</dt>
                                    <dd className="m-0 mt-1.5 text-[16px] leading-[1.6] text-[var(--soft)]">{f.body}</dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </section>

                {/* Pricing, read from the same table the pricing page uses */}
                <section className="px-4 sm:px-6 py-16 sm:py-20 bg-white border-y border-[var(--rule)]">
                    <div className="max-w-6xl mx-auto">
                        <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.01em]">{copy.pricingTitle}</h2>
                        <p className="mt-3 text-[16px] text-[var(--soft)]">{copy.pricingBody}</p>
                        <div className="mt-10 grid md:grid-cols-3 border border-[var(--rule)] rounded-xl overflow-hidden">
                            {copy.plans.map((plan, i) => (
                                <div
                                    key={plan.key}
                                    className={`p-6 sm:p-7 ${i > 0 ? 'border-t md:border-t-0 md:border-l border-[var(--rule)]' : ''} ${plan.key === 'GROWTH' ? 'bg-[var(--paper)]' : ''}`}
                                >
                                    <h3 className="text-[18px] font-semibold">{plan.name}</h3>
                                    <p className="mt-1 text-[15px] text-[var(--soft)] min-h-[2.8em]">{plan.fit}</p>
                                    <p className="mt-5">
                                        <span className="text-[34px] font-semibold tabular-nums tracking-[-0.02em]">{fmt(TIERS[plan.key].priceEtb)}</span>
                                        <span className="ml-2 text-[15px] text-[var(--soft)]">{copy.perMonth}</span>
                                    </p>
                                    <ul className="mt-5 space-y-2 list-none p-0 text-[15px]">
                                        {plan.lines.map(l => <li key={l}>{l}</li>)}
                                    </ul>
                                </div>
                            ))}
                        </div>
                        <p className="mt-5 text-[15px] text-[var(--soft)]">
                            {copy.pricingFoot}{' '}
                            <Link to={`${base}/pricing`} className="text-[var(--teal)] underline underline-offset-4">{copy.pricingLink}</Link>
                        </p>
                    </div>
                </section>

                {/* Questions a clinic manager asks in the first meeting */}
                <section className="px-4 sm:px-6 py-16 sm:py-24">
                    <div className="max-w-3xl mx-auto">
                        <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.01em]">{copy.faqTitle}</h2>
                        <div className="mt-8 border-t border-[var(--rule)]">
                            {copy.faq.map(item => (
                                <details key={item.q} className="group border-b border-[var(--rule)] py-5">
                                    <summary className="cursor-pointer list-none flex justify-between gap-6 text-[17px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--teal)]">
                                        {item.q}
                                        <span className="text-[var(--teal)] text-[22px] leading-none transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                                    </summary>
                                    <p className="mt-3 text-[16px] leading-[1.65] text-[var(--soft)] max-w-[62ch]">{item.a}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>

                {/* The ask */}
                <section className="px-4 sm:px-6 pb-20 sm:pb-28">
                    <div className="max-w-6xl mx-auto rounded-2xl bg-[var(--teal)] text-white px-7 py-12 sm:px-14 sm:py-16 grid md:grid-cols-[2fr_1fr] gap-8 items-center">
                        <div>
                            <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.01em]">{copy.closeTitle}</h2>
                            <p className="mt-3 text-[17px] leading-[1.6] text-white/80 max-w-[52ch]">{copy.closeBody}</p>
                        </div>
                        <div className="md:justify-self-end">
                            <a
                                href={DEMO_LINK}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center rounded-lg bg-white text-[var(--teal-deep)] px-6 py-3.5 text-[16px] font-semibold hover:bg-[var(--scrub)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                {copy.demoCta}
                            </a>
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
}
