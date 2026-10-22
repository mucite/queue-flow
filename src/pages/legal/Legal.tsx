import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import Layout from '../../components/layout/Layout';
import { usePageMeta } from '../../hooks/usePageMeta';
import { LEGAL, type LegalKind } from './legalContent';

/** The privacy policy or the terms of use, in the reader's language. */
export default function Legal({ kind }: { kind: LegalKind }) {
    const { i18n } = useTranslation();
    const am = i18n.language === 'am';
    const doc = LEGAL[kind][am ? 'am' : 'en'];
    const other = kind === 'privacy' ? 'terms' : 'privacy';
    const base = am ? '/am' : '';

    usePageMeta({ title: `${doc.title} — ተራዬ Teraye`, description: doc.description });

    return (
        <Layout>
            <article className="max-w-3xl mx-auto py-6 sm:py-10 text-gray-800">
                <h1 className="text-3xl sm:text-4xl font-black text-gray-900">{doc.title}</h1>
                <p className="mt-2 text-sm text-gray-500">{doc.updated}</p>
                <p className="mt-6 text-lg leading-relaxed">{doc.intro}</p>

                {doc.sections.map(section => (
                    <section key={section.heading} className="mt-8">
                        <h2 className="text-xl font-bold text-gray-900">{section.heading}</h2>
                        {section.bullets && (
                            <ul className="mt-3 list-disc pl-6 space-y-2 leading-relaxed">
                                {section.bullets.map(b => <li key={b}>{b}</li>)}
                            </ul>
                        )}
                        {section.paragraphs?.map(p => <p key={p} className="mt-3 leading-relaxed">{p}</p>)}
                    </section>
                ))}

                <p className="mt-10 text-sm">
                    <Link to={`${base}/${other}`} className="font-semibold text-emerald-700 underline">
                        {LEGAL[other][am ? 'am' : 'en'].title}
                    </Link>
                </p>
            </article>
        </Layout>
    );
}
