import type { LucideIcon } from 'lucide-react';

/* The circle an icon sits in, in one place. Every dashboard tile, empty state
   and modal header was hand-rolling its own `bg-x-100 rounded-full p-3` around
   an emoji, which is why no two of them were the same size. */

const TONES = {
    gray: 'bg-gray-100 text-gray-600',
    emerald: 'bg-emerald-100 text-emerald-700',
    green: 'bg-green-100 text-green-700',
    teal: 'bg-teal-100 text-teal-700',
    blue: 'bg-blue-100 text-blue-700',
    purple: 'bg-purple-100 text-purple-700',
    amber: 'bg-amber-100 text-amber-700',
    yellow: 'bg-yellow-100 text-yellow-700',
    orange: 'bg-orange-100 text-orange-700',
    red: 'bg-red-100 text-red-700',
} as const;

const SIZES = {
    sm: 'w-9 h-9 [&>svg]:w-4 [&>svg]:h-4',
    md: 'w-12 h-12 [&>svg]:w-5 [&>svg]:h-5',
    lg: 'w-16 h-16 [&>svg]:w-7 [&>svg]:h-7',
    xl: 'w-20 h-20 [&>svg]:w-9 [&>svg]:h-9',
} as const;

export type IconBadgeTone = keyof typeof TONES;
export type IconBadgeSize = keyof typeof SIZES;

interface IconBadgeProps {
    icon: LucideIcon;
    tone?: IconBadgeTone;
    size?: IconBadgeSize;
    className?: string;
}

export default function IconBadge({ icon: Icon, tone = 'gray', size = 'md', className = '' }: IconBadgeProps) {
    return (
        <span
            className={`inline-flex flex-shrink-0 items-center justify-center rounded-full ${SIZES[size]} ${TONES[tone]} ${className}`}
        >
            <Icon aria-hidden="true" strokeWidth={2} />
        </span>
    );
}
