export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      animation: {
        'slide-up': 'slideUp 0.3s ease-out',
        'bounce-slow': 'bounce 3s infinite',
        'float': 'float 6s ease-in-out infinite',
        'fade-slide-up': 'fadeSlideUp 1.6s ease-out forwards',
      },
      keyframes: {
        slideUp: {
          '0%': { transform: 'translateY(100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-20px)' },
        },
        fadeSlideUp: {
          '0%': { transform: 'translateY(4px)', opacity: '0' },
          '15%': { transform: 'translateY(-4px)', opacity: '1' },
          '85%': { transform: 'translateY(-4px)', opacity: '1' },
          '100%': { transform: 'translateY(-10px)', opacity: '0' },
        },
      },
    },
  },
  safelist: [
    // SVG classes
    'opacity-25',
    'opacity-75',
    'animate-spin',
    
    // Text colors
    'text-white',
    'text-gray-600',
    'text-gray-700',
    'text-gray-500',
    
    // Background colors
    'bg-gray-100',
    'bg-gray-50',
    'bg-emerald-50',
    'bg-emerald-100',
    'bg-red-50',
    'bg-red-100',
    
    // Border colors
    'border-emerald-600',
    'border-emerald-200',
    'border-gray-200',
    
    // Text colors for links/active
    'text-emerald-700',
    'text-red-700',
    
    // Hover states
    'hover:bg-gray-100',
    'hover:bg-gray-200',
    'hover:bg-red-100',
    'hover:text-emerald-600',
    
    // Border/shape
    'rounded-full',
    'rounded-lg',
    'rounded-md',
    'shadow-sm',
    'border-2',
    'border-t-emerald-600',
    
    // Fill/stroke
    'fill-none',
    'stroke-currentColor',
    'fill-currentColor',
  ],
  plugins: [],
}
