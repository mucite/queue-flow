import { useState, useRef, useEffect } from 'react';

interface UseTOTPInputOptions {
    length?: number;
    autoSubmit?: boolean;
    onComplete?: (code: string) => void;
    autoFocusFirst?: boolean;
}

interface UseTOTPInputReturn {
    code: string[];
    inputRefs: React.MutableRefObject<(HTMLInputElement | null)[]>;
    handleChange: (index: number, value: string) => void;
    handleKeyDown: (index: number, e: React.KeyboardEvent<HTMLInputElement>) => void;
    handlePaste: (e: React.ClipboardEvent<HTMLInputElement>) => void;
    reset: () => void;
}

/**
 * Custom hook for handling TOTP/OTP input fields
 * Provides auto-focus, paste handling, and auto-submit functionality
 */
export function useTOTPInput({
    length = 6,
    autoSubmit = true,
    onComplete,
    autoFocusFirst = true
}: UseTOTPInputOptions = {}): UseTOTPInputReturn {
    const [code, setCode] = useState<string[]>(Array(length).fill(''));
    const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

    useEffect(() => {
        if (autoFocusFirst) {
            inputRefs.current[0]?.focus();
        }
    }, [autoFocusFirst]);

    const handleChange = (index: number, value: string) => {
        // Only allow digits
        if (value && !/^\d$/.test(value)) return;

        const newCode = [...code];
        newCode[index] = value;
        setCode(newCode);

        // Auto-focus next input
        if (value && index < length - 1) {
            inputRefs.current[index + 1]?.focus();
        }

        // Auto-submit when all filled
        if (autoSubmit && index === length - 1 && value && newCode.every(digit => digit !== '')) {
            onComplete?.(newCode.join(''));
        }
    };

    const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Backspace' && !code[index] && index > 0) {
            // Move to previous input on backspace if current is empty
            inputRefs.current[index - 1]?.focus();
        }
    };

    const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, length);

        if (!/^\d+$/.test(pastedData)) return;

        const newCode = [...code];
        for (let i = 0; i < pastedData.length && i < length; i++) {
            newCode[i] = pastedData[i];
        }
        setCode(newCode);

        // Focus last filled input
        const lastIndex = Math.min(pastedData.length, length - 1);
        inputRefs.current[lastIndex]?.focus();

        // Auto-submit if complete
        if (autoSubmit && pastedData.length === length) {
            onComplete?.(pastedData);
        }
    };

    const reset = () => {
        setCode(Array(length).fill(''));
        inputRefs.current[0]?.focus();
    };

    return {
        code,
        inputRefs,
        handleChange,
        handleKeyDown,
        handlePaste,
        reset
    };
}
