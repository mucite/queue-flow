import type { ReactNode } from 'react';

interface ModalProps {
    open: boolean;
    title: string;
    description?: string;
    children?: ReactNode;
    primaryLabel?: string;
    secondaryLabel?: string;
    onClose: () => void;
    onPrimary?: () => void;
    hideActions?: boolean;
    /** 'lg' for forms: wider, and near full-screen on phones */
    size?: 'md' | 'lg';
}

export default function Modal({
    open,
    title,
    description,
    children,
    primaryLabel = 'Confirm',
    secondaryLabel = 'Cancel',
    onClose,
    onPrimary,
    hideActions = false,
    size = 'md'
}: ModalProps) {
    if (!open) return null;

    return (
        <div className="fixed inset-0 z-50 overflow-y-auto">
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />
            <div className={`flex min-h-full items-center justify-center ${size === 'lg' ? 'p-0 sm:p-4' : 'p-4'}`}>
                <div className={`relative w-full bg-white shadow-2xl border border-slate-100 ${
                    size === 'lg' ? 'max-w-2xl min-h-screen sm:min-h-0 sm:rounded-2xl' : 'max-w-md rounded-2xl'
                }`}>
                    <div className={`px-6 pt-5 ${hideActions ? 'pb-6' : ''}`}>
                        <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
                        {description && (
                            <p className="mt-2 text-sm text-slate-500">{description}</p>
                        )}
                        {children && (
                            <div className="mt-4">{children}</div>
                        )}
                    </div>
                    {!hideActions && (
                        <div className="mt-6 flex items-center justify-end gap-3 border-t border-slate-100 px-6 py-4">
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                            >
                                {secondaryLabel}
                            </button>
                            {onPrimary && (
                                <button
                                    type="button"
                                    onClick={onPrimary}
                                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                                >
                                    {primaryLabel}
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
