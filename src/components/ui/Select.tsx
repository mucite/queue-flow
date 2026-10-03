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
                className={`w-full min-h-[46px] rounded-xl border px-3.5 py-2.5 text-left text-base transition-colors flex items-center justify-between ${
                    disabled
                        ? 'border-gray-300 bg-gray-50 text-gray-500 cursor-not-allowed'
                        : 'border-gray-500 bg-white text-gray-900 hover:border-gray-600 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-100 outline-hidden'
                } ${!value ? 'text-gray-400' : ''}`}
            >
                <span>{displayText}</span>
                <ChevronDown
                    className={`w-5 h-5 transition-transform ${
                        disabled ? 'text-gray-300' : 'text-gray-400'
                    } ${isOpen ? 'rotate-180' : ''}`}
                />
            </button>

            {isOpen && !disabled && (
                <div className="absolute z-50 mt-2 w-full rounded-xl bg-white border border-gray-300 shadow-lg overflow-hidden max-h-60 overflow-y-auto">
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
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            <span>{option.label}</span>
                            {value?.trim() === option.value.trim() && (
                                <Check className="w-5 h-5 text-emerald-600" strokeWidth={2.5} />
                            )}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}