import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Header from '../../components/layout/Header';
import Footer from '../../components/layout/Footer';
import { usePageMeta } from '../../hooks/usePageMeta';
import { CLINIC_COPY } from './clinicContent';
import { GUIDE_COPY } from './queueGuideContent';

/**
 * A plain guide for the clinic owner who searches before they call anyone:
 * what a clinic queue system is, how the TV calls numbers, what it needs and
 * what it costs. Same calm look as the home page, set as one readable column.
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
} as React.CSSProperties;

export default function QueueGuide() {
    const { i18n } = useTranslation();
    const am = i18n.language === 'am';
    const copy = GUIDE_COPY[am ? 'am' : 'en'];
    const cta = CLINIC_COPY[am ? 'am' : 'en'];
    const base = am ? '/am' : '';

    usePageMeta({ title: copy.metaTitle, description: copy.metaDescription });

    return (
        <div style={palette} className="min-h-screen bg-[var(--paper)] text-[var(--ink)] antialiased">
            <Header />

            <main className="pt-16">
                <article className="px-4 sm:px-6 pt-14 sm:pt-20 pb-16">
                    <div className="max-w-3xl mx-auto">
                        <h1 className="text-[36px] leading-[1.1] sm:text-[48px] sm:leading-[1.05] font-normal tracking-[-0.02em] text-balance">
                            {copy.title}
                        </h1>
                        <p className="mt-6 text-[18px] leading-[1.65] text-[var(--soft)] max-w-[62ch]">{copy.intro}</p>

                        {copy.sections.map(section => (
                            <section key={section.heading} className="mt-12 pt-10 border-t border-[var(--rule)]">
                                <h2 className="text-[24px] sm:text-[28px] font-semibold tracking-[-0.01em]">{section.heading}</h2>
                                {section.paragraphs?.map(p => (
                                    <p key={p} className="mt-4 text-[17px] leading-[1.7] max-w-[62ch]">{p}</p>
                                ))}
                                {section.steps && (
                                    <ol className="mt-6 space-y-6 list-none p-0">
                                        {section.steps.map((step, i) => (
                                            <li key={step.title} className="relative pl-12">
                                                <span className="absolute left-0 top-0 w-8 h-8 rounded-full bg-[var(--scrub)] text-[var(--brand)] text-[15px] font-semibold flex items-center justify-center tabular-nums">
                                                    {i + 1}
                                                </span>
                                                <h3 className="text-[18px] font-semibold leading-snug">{step.title}</h3>
                                                <p className="mt-1.5 text-[17px] leading-[1.65] text-[var(--soft)] max-w-[56ch]">{step.body}</p>
                                            </li>
                                        ))}
                                    </ol>
                                )}
                                {section.bullets && (
                                    <ul className="mt-5 space-y-3 list-none p-0">
                                        {section.bullets.map(b => (
                                            <li key={b} className="text-[17px] leading-[1.65] flex gap-3 max-w-[62ch]">
                                                <span className="mt-[11px] w-1.5 h-1.5 rounded-full bg-[var(--brand)] shrink-0" aria-hidden="true" />
                                                {b}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </section>
                        ))}

                        <p className="mt-8 text-[16px]">
                            <Link to={`${base}/pricing`} className="text-[var(--brand)] underline underline-offset-4">{copy.pricingLink}</Link>
                        </p>
                    </div>
                </article>

                <section className="px-4 sm:px-6 pb-20 sm:pb-28">
                    <div className="max-w-3xl mx-auto rounded-lg bg-[var(--brand)] text-white px-7 py-10 sm:px-12 sm:py-12">
                        <h2 className="text-[24px] sm:text-[30px] font-semibold tracking-[-0.01em]">{copy.closeTitle}</h2>
                        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
                            <Link
                                to="/provider/register"
                                className="inline-flex items-center rounded-full bg-white text-[var(--brand-deep)] px-6 py-3.5 text-[16px] font-semibold hover:bg-[var(--scrub)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                {cta.registerCta}
                            </Link>
                            <a href={DEMO_LINK} target="_blank" rel="noopener noreferrer" className="text-[15px] text-white/85 underline underline-offset-4 hover:text-white">
                                {cta.talkLink}
                            </a>
                        </div>
                    </div>
                </section>
            </main>

            <Footer />
        </div>
    );
}
