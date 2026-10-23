import { useState, useEffect, useRef } from 'react';
import { ChevronDown, Check } from 'lucide-react';

export interface SelectOption {
    value: string;
    label: string;
}

interface SelectProps {
    value: string;
    onChange: (value: string) => void;
    options: SelectOption[];
    placeholder?: string;
    disabled?: boolean;
    className?: string;
}

export default function Select({ value, onChange, options, placeholder = 'Select...', disabled = false, className = '' }: SelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef<HTMLDivElement>(null);

    // Close dropdown when clicking outside
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };

        if (isOpen) {
            document.addEventListener('mousedown', handleClickOutside);
        }

        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, [isOpen]);

    const selectedOption = options.find(opt => opt.value.trim() === value?.trim());
    const displayText = selectedOption ? selectedOption.label : placeholder;

    return (
        <div className={`relative ${className}`} ref={dropdownRef}>
            <button
                type="button"
                onClick={() => !disabled && setIsOpen(!isOpen)}
                disabled={disabled}
                className={`w-full min-h-[46px] rounded-lg border px-3.5 py-2.5 text-left text-base transition-colors flex items-center justify-between ${
                    disabled
                        ? 'border-line bg-subtle text-muted cursor-not-allowed'
                        : `border-gray-500 bg-white ${value ? 'text-ink' : 'text-gray-400'} hover:border-gray-600 focus:border-brand focus:ring-2 focus:ring-emerald-100 outline-hidden`
                }`}
            >
                <span>{displayText}</span>
                <ChevronDown
                    className={`w-5 h-5 transition-transform ${
                        disabled ? 'text-gray-300' : 'text-gray-400'
                    } ${isOpen ? 'rotate-180' : ''}`}
                />
            </button>

            {isOpen && !disabled && (
                <div className="absolute z-50 mt-1 w-full rounded-lg bg-white border border-line shadow-xs overflow-hidden max-h-60 overflow-y-auto">
                    {options.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            onClick={() => {
                                onChange(option.value);
                                setIsOpen(false);
                            }}
                            className={`w-full px-4 py-3 text-left text-base transition-colors flex items-center justify-between ${
                                value?.trim() === option.value.trim()
                                    ? 'bg-emerald-50 text-brand-dark font-medium'
                                    : 'text-body hover:bg-subtle'
                            }`}
                        >
                            <span>{option.label}</span>
                            {value?.trim() === option.value.trim() && (
                                <Check className="w-5 h-5 text-brand" strokeWidth={2.5} />
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}