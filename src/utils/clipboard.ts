/**
 * Copy text, with a fallback for browsers without the async clipboard API
 * (older Android WebViews). Resolves to whether it worked.
 */
export const copyText = async (value: string): Promise<boolean> => {
    if (!value) return false;
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(value);
        } else {
            const textarea = document.createElement('textarea');
            textarea.value = value;
            textarea.style.position = 'fixed';
            textarea.style.left = '-9999px';
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            document.execCommand('copy');
            document.body.removeChild(textarea);
        }
        return true;
    } catch (err) {
        console.error(err);
        return false;
    }
};
