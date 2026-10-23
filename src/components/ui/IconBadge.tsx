import type { LucideIcon } from 'lucide-react';

/* The circle an icon sits in, in one place. Every dashboard tile, empty state
   and modal header was hand-rolling its own `bg-x-100 rounded-full p-3` around
   an emoji, which is why no two of them were the same size. */

const TONES = {
    gray: 'bg-subtle text-body',
    emerald: 'bg-emerald-50 text-brand',
    green: 'bg-green-50 text-green-700',
    // Decorative tones all resolve to the one brand blue: colour carries
    // meaning (success, warning, danger), not decoration.
    teal: 'bg-emerald-50 text-brand',
    blue: 'bg-emerald-50 text-brand',
    purple: 'bg-emerald-50 text-brand',
    amber: 'bg-amber-50 text-amber-700',
    yellow: 'bg-amber-50 text-amber-700',
    orange: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
} as const;

const SIZES = {
    sm: 'w-9 h-9 [&>svg]:w-4 [&>svg]:h-4',
    md: 'w-12 h-12 [&>svg]:w-5 [&>svg]:h-5',
    lg: 'w-16 h-16 [&>svg]:w-7 [&>svg]:h-7',
    xl: 'w-20 h-20 [&>svg]:w-9 [&>svg]:h-9',
} as const;

type IconBadgeTone = keyof typeof TONES;
type IconBadgeSize = keyof typeof SIZES;

interface IconBadgeProps {
    icon: LucideIcon;
    tone?: IconBadgeTone;
    size?: IconBadgeSize;
    className?: string;
}

export default function IconBadge({ icon: Icon, tone = 'gray', size = 'md', className = '' }: IconBadgeProps) {
    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center rounded-full ${SIZES[size]} ${TONES[tone]} ${className}`}
        >
            <Icon aria-hidden="true" strokeWidth={2} />
        </span>
    );
}
