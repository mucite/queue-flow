import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NOTICE_KEY } from '../../utils/otherTab';

const roleName = (role: string) => `roles.${role}`;

export default function OtherTabNotice() {
    const { t } = useTranslation();
    const [notice] = useState<{ from: string; to: string | null } | null>(() => {
        try {
            const raw = sessionStorage.getItem(NOTICE_KEY);
            sessionStorage.removeItem(NOTICE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    });
    const [open, setOpen] = useState(Boolean(notice));
    useEffect(() => {
        if (!open) return;
        const id = window.setTimeout(() => setOpen(false), 12_000);
        return () => window.clearTimeout(id);
    }, [open]);
    if (!open || !notice) return null;

    const text = notice.to
        ? t('otherTab.switched', {
            to: t(roleName(notice.to)),
            from: t(roleName(notice.from)),
            defaultValue: 'You signed in as {{to}} in another tab, so the {{from}} sign-in ended. One browser keeps one sign-in; use a private window to stay signed in as both.',
        })
        : t('otherTab.signedOut', 'You signed out in another tab.');

    return (
        <div role="status" className="fixed inset-x-0 top-0 z-50 flex justify-center p-3 pointer-events-none" style={{ paddingTop: 'max(12px, env(safe-area-inset-top))' }}>
            <div className="pointer-events-auto max-w-xl w-full flex items-start gap-3 rounded-lg border border-line bg-white px-4 py-3 text-sm text-body shadow-lg">
                <p className="flex-1">{text}</p>
                <button type="button" onClick={() => setOpen(false)} className="shrink-0 font-semibold text-brand hover:underline">
                    {t('otherTab.ok', 'OK')}
                </button>
            </div>
        </div>
    );
}
