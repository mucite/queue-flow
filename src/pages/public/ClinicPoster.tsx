import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { usePageMeta } from '../../hooks/usePageMeta';

/**
 * A printable A4 poster for a clinic's reception: its name and a large QR code
 * to its booking page, where a patient books or follows their turn.
 *
 * Opened from Share your queue on the clinic's dashboard and printed from the
 * browser. Public, like the booking page it points at, and it reads the same
 * allow-listed fields (/api/public/providers/:slug).
 */

interface PublicService {
    name: string;
    providerName?: string;
    branch?: string;
    publicSlug: string;
}

export default function ClinicPoster() {
    const { slug = '' } = useParams();
    const [service, setService] = useState<PublicService | null>(null);
    const [missing, setMissing] = useState(false);

    // A print sheet, not a page to find in search
    usePageMeta({ title: 'QR poster | Teraye', description: 'Printable reception poster', robots: 'noindex, nofollow' });

    // The site's type, loaded here too because the poster is printed on its own
    useEffect(() => {
        const href = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700&family=Source+Serif+4:opsz,wght@8..60,600&family=Noto+Sans+Ethiopic:wght@400;600;700&family=Noto+Serif+Ethiopic:wght@600&display=swap';
        if (document.querySelector(`link[href="${href}"]`)) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = href;
        document.head.appendChild(link);
    }, []);

    useEffect(() => {
        fetch(`/api/public/providers/${encodeURIComponent(slug)}`)
            .then(r => (r.ok ? r.json() : Promise.reject(r.status)))
            .then(setService)
            .catch(() => setMissing(true));
    }, [slug]);

    if (missing) {
        return <p className="p-10 text-gray-700">This clinic’s booking page isn’t public yet, so there is no poster to print.</p>;
    }
    if (!service) return null;

    const link = `${window.location.origin}/p/${service.publicSlug}`;
    const title = service.providerName || service.name;
    const subtitle = [service.providerName ? service.name : '', service.branch].filter(Boolean).join(' · ');

    return (
        <div className="min-h-screen bg-gray-100 print:bg-white flex flex-col items-center py-8 print:py-0">
            <style>{'@page { size: A4; margin: 0; } @media print { body { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }'}</style>

            <button
                type="button"
                onClick={() => window.print()}
                className="mb-6 print:hidden rounded-lg bg-[#0B4F9F] text-white px-6 py-3 font-semibold hover:bg-[#083F80]"
            >
                Print poster
            </button>

            <article
                className="bg-white w-[210mm] h-[297mm] shadow-lg print:shadow-none flex flex-col items-center text-center px-[18mm] pt-[22mm] pb-[16mm] text-[#111418]"
                style={{ fontFamily: 'Figtree, "Noto Sans Ethiopic", system-ui, sans-serif' }}
            >
                <h1 className="text-[34pt] leading-tight font-bold">{title}</h1>
                {subtitle && <p className="mt-2 text-[16pt] text-[#4A5058]">{subtitle}</p>}

                <p className="mt-[14mm] text-[26pt] font-bold leading-snug">ተራዎን በስልክዎ ይያዙ እና ይከታተሉ</p>
                <p className="mt-2 text-[16pt] text-[#4A5058]">Scan to book or follow your turn</p>

                <div className="mt-[12mm] p-[6mm] rounded-2xl border-[3px] border-[#0B4F9F]">
                    <QRCodeSVG value={link} size={360} level="M" marginSize={0} fgColor="#111418" />
                </div>

                <ol className="mt-[12mm] text-left text-[14pt] leading-relaxed space-y-1 list-decimal pl-8">
                    <li>የስልክዎን ካሜራ ወደ ኮዱ ያቅርቡ · Point your phone camera at the code</li>
                    <li>የሚመጣውን ሊንክ ይክፈቱ · Open the link that appears</li>
                    <li>ቀጠሮ ይያዙ ወይም ተራዎን ይከታተሉ · Book, or follow your turn</li>
                </ol>

                <p className="mt-auto text-[12pt] text-[#4A5058]">{link.replace(/^https?:\/\//, '')}</p>
                <p className="mt-1 text-[11pt] text-[#4A5058]">ተራዬ · Teraye</p>
            </article>
        </div>
    );
}
