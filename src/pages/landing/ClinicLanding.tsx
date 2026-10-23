import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Check, Volume2 } from 'lucide-react';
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
 * itself uses. Everything else stays quiet: a calm, clinical page in blue and
 * white, with the amber of a call display used only on the board.
 */

const DEMO_LINK = 'https://t.me/easymaz';

const palette = {
    '--paper': '#FFFFFF',
    '--band': '#F4F6F8',
    '--ink': '#111418',
    '--soft': '#4A5058',
    '--brand': '#0B4F9F',
    '--brand-deep': '#083F80',
    '--scrub': '#E9EEF4',
    '--rule': '#DDE1E6',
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
            {/* The waiting-room TV, as the clinic will see it: who is being
                called now, where each room is up to, and who is next */}
            <div className="mx-auto max-w-5xl rounded-[22px] bg-[#1B1F24] p-2.5 sm:p-3.5 shadow-[0_40px_80px_-40px_rgba(8,40,90,0.55)]">
                <div className="rounded-[14px] bg-[#0A1A30] text-white overflow-hidden">
                    <div className="flex items-center justify-between px-5 sm:px-8 py-3 text-[13px] sm:text-[14px] text-white/55 border-b border-white/10">
                        <span>{copy.boardClinic}</span>
                        <span className="tabular-nums">09:41</span>
                    </div>
                    <div className="grid md:grid-cols-[1.25fr_1fr]">
                        <div className="px-5 sm:px-8 py-7 sm:py-10 md:border-r border-white/10">
                            <div className="text-[14px] text-white/55">{copy.boardNow}</div>
                            <div className="mt-2 flex items-end gap-5 sm:gap-8">
                                <span
                                    className={`font-semibold leading-[0.85] tabular-nums text-[var(--amber)] text-[104px] sm:text-[150px] tracking-[-0.05em] ${calling ? 'motion-safe:animate-pulse' : ''}`}
                                >
                                    12
                                </span>
                                <div className="pb-2 sm:pb-4">
                                    <div className="text-[30px] sm:text-[40px] font-semibold leading-tight">ክፍል 2</div>
                                    <div className="text-[15px] sm:text-[17px] text-white/60">{copy.boardRoom}</div>
                                </div>
                            </div>
                        </div>
                        <ul className="list-none m-0 p-0 divide-y divide-white/10 border-t md:border-t-0 border-white/10">
                            {copy.boardRooms.map(r => (
                                <li key={r.name} className="flex items-center justify-between px-5 sm:px-8 py-4 sm:py-5">
                                    <span className="text-[16px] sm:text-[18px] text-white/80">{r.name}</span>
                                    <span className="text-[24px] sm:text-[28px] font-semibold tabular-nums">{r.n}</span>
                                </li>
                            ))}
                            <li className="flex items-center justify-between px-5 sm:px-8 py-4 sm:py-5 text-white/55">
                                <span className="text-[15px]">{copy.boardNext}</span>
                                <span className="text-[18px] tabular-nums tracking-wide">13 &nbsp;15 &nbsp;16</span>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
            <figcaption className="mt-6 flex flex-col items-center gap-3 text-center">
                <button
                    type="button"
                    onClick={hear}
                    disabled={calling || unavailable}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--ink)] text-[var(--ink)] px-5 py-2.5 text-[15px] font-medium hover:bg-[var(--ink)] hover:text-white disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    {calling ? copy.hearing : copy.hear}
                </button>
                <span className="text-[14px] text-[var(--soft)]">{copy.hearNote}</span>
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

    // The header's Business tab points at /#business
    useEffect(() => {
        if (location.hash !== '#business') return;
        document.getElementById('provider-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, [location.hash]);

    return (
        <div
            style={palette}
            className="min-h-screen bg-[var(--paper)] text-[var(--ink)] antialiased"
        >
            <Header />

            <main>
                {/* Hero: the promise, then the screen that keeps it */}
                <section className="px-4 sm:px-6 pt-28 sm:pt-36 pb-16 sm:pb-24">
                    <div className="max-w-6xl mx-auto">
                        <div className="mx-auto max-w-3xl text-center">
                            <h1 className="text-[42px] leading-[1.08] sm:text-[68px] sm:leading-[1.02] font-normal tracking-[-0.02em] text-balance">
                                {copy.heroTitle}
                            </h1>
                            <p className="mt-6 mx-auto text-[18px] sm:text-[20px] leading-[1.6] text-[var(--soft)] max-w-[52ch] text-pretty">
                                {copy.heroBody}
                            </p>
                            <div className="mt-9 flex flex-wrap justify-center gap-3">
                                <a
                                    href={DEMO_LINK}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center rounded-full bg-[var(--brand)] text-white px-7 py-3.5 text-[16px] font-semibold hover:bg-[var(--brand-deep)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                                >
                                    {copy.demoCta}
                                </a>
                                <Link
                                    to="/provider/register"
                                    className="inline-flex items-center rounded-full border border-[var(--brand)] text-[var(--brand)] px-7 py-3.5 text-[16px] font-semibold hover:bg-[var(--band)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                                >
                                    {copy.registerCta}
                                </Link>
                            </div>
                            <ul className="mt-8 flex flex-wrap justify-center gap-x-8 gap-y-2 list-none p-0 text-[15px] text-[var(--soft)]">
                                {copy.proof.map(p => (
                                    <li key={p} className="flex items-center gap-2">
                                        <Check className="w-4 h-4 text-[var(--brand)]" aria-hidden="true" />
                                        {p}
                                    </li>
                                ))}
                            </ul>
                        </div>
                        <div className="mt-14 sm:mt-20">
                            <CallBoard copy={copy} />
                        </div>
                        {/* For the patient who landed here looking to book */}
                        <div className="mt-14 mx-auto max-w-5xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-lg border border-[var(--rule)] px-6 py-5">
                            <div>
                                <p className="text-[17px] font-semibold text-[var(--ink)]">{copy.patientTitle}</p>
                                <p className="mt-1 text-[15px] text-[var(--soft)]">{copy.patientBody}</p>
                            </div>
                            <Link
                                to={`${base}/book`}
                                className="shrink-0 text-center rounded-full border border-[var(--ink)] text-[var(--ink)] px-5 py-2.5 text-[15px] font-semibold hover:bg-[var(--ink)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand)]"
                            >
                                {copy.patientLink}
                            </Link>
                        </div>
                    </div>
                </section>

                {/* A morning, in order: a real sequence, so it is numbered */}
                <section className="px-4 sm:px-6 py-16 sm:py-20 bg-[var(--band)] border-y border-[var(--rule)]">
                    <div className="max-w-6xl mx-auto">
                        <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.01em]">{copy.morningTitle}</h2>
                        <ol className="mt-10 grid md:grid-cols-3 gap-10 md:gap-8 list-none p-0">
                            {copy.morning.map((step, i) => (
                                <li key={step.title} className="relative pl-12">
                                    <span className="absolute left-0 top-0 w-8 h-8 rounded-full bg-[var(--scrub)] text-[var(--brand)] text-[15px] font-semibold flex items-center justify-center tabular-nums">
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
                                            <span className="mt-[9px] w-1.5 h-1.5 rounded-full bg-[var(--brand)] shrink-0" aria-hidden="true" />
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
                <section className="px-4 sm:px-6 py-16 sm:py-20 bg-[var(--band)] border-y border-[var(--rule)]">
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
                            <Link to={`${base}/pricing`} className="text-[var(--brand)] underline underline-offset-4">{copy.pricingLink}</Link>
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
                                    <summary className="cursor-pointer list-none flex justify-between gap-6 text-[17px] font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--brand)]">
                                        {item.q}
                                        <span className="text-[var(--brand)] text-[22px] leading-none transition-transform group-open:rotate-45" aria-hidden="true">+</span>
                                    </summary>
                                    <p className="mt-3 text-[16px] leading-[1.65] text-[var(--soft)] max-w-[62ch]">{item.a}</p>
                                </details>
                            ))}
                        </div>
                    </div>
                </section>

                {/* The ask */}
                <section className="px-4 sm:px-6 pb-20 sm:pb-28">
                    <div className="max-w-6xl mx-auto rounded-lg bg-[var(--brand)] text-white px-7 py-12 sm:px-14 sm:py-16 grid md:grid-cols-[2fr_1fr] gap-8 items-center">
                        <div>
                            <h2 className="text-[28px] sm:text-[36px] font-semibold tracking-[-0.01em]">{copy.closeTitle}</h2>
                            <p className="mt-3 text-[17px] leading-[1.6] text-white/80 max-w-[52ch]">{copy.closeBody}</p>
                        </div>
                        <div className="md:justify-self-end flex flex-col items-start md:items-end gap-3">
                            <Link
                                to="/provider/register"
                                className="inline-flex items-center rounded-full bg-white text-[var(--brand-deep)] px-6 py-3.5 text-[16px] font-semibold hover:bg-[var(--scrub)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                {copy.registerCta}
                            </Link>
                            <a href={DEMO_LINK} target="_blank" rel="noopener noreferrer" className="text-[15px] text-white/85 underline underline-offset-4 hover:text-white">
                                {copy.talkLink}
                            </a>
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
}
