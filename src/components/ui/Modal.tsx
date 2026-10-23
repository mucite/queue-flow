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
            <div className="fixed inset-0 bg-black/40" onClick={onClose} />
            <div className={`flex min-h-full items-center justify-center ${size === 'lg' ? 'p-0 sm:p-4' : 'p-4'}`}>
                <div className={`relative w-full bg-white border border-line ${
                    size === 'lg' ? 'max-w-2xl min-h-screen sm:min-h-0 sm:rounded-lg' : 'max-w-md rounded-lg'
                }`}>
                    <div className={`px-6 pt-5 ${hideActions ? 'pb-6' : ''}`}>
                        <h3 className="text-lg font-semibold text-ink">{title}</h3>
                        {description && (
                            <p className="mt-2 text-sm text-body">{description}</p>
                        )}
                        {children && (
                            <div className="mt-4">{children}</div>
                        )}
                    </div>
                    {!hideActions && (
                        <div className="mt-6 flex items-center justify-end gap-3 border-t border-line px-6 py-4">
                            <button
                                type="button"
                                onClick={onClose}
                                className="rounded-full border border-line bg-white px-5 py-2 text-sm font-semibold text-ink hover:bg-subtle transition-colors"
                            >
                                {secondaryLabel}
                            </button>
                            {onPrimary && (
                                <button
                                    type="button"
                                    onClick={onPrimary}
                                    className="rounded-full bg-brand px-5 py-2 text-sm font-semibold text-white hover:bg-brand-dark transition-colors"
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
