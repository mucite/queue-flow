import { useState } from 'react';

type Lang = 'en' | 'am';

const STORAGE_KEY = 'tg_lang';

const T = {
    en: {
        // Common
        appName: 'Tera Queue',
        langToggle: 'አማርኛ',
        logout: 'Logout',

        // TelegramApp error
        openInTelegram: 'Please open this app inside Telegram.',

        // TelegramLogin
        enterPhone: 'Enter your phone number to continue',
        enterOtp: (phone: string) => `Enter the 6-digit code sent to ${phone}`,
        createAccount: 'Create your account to continue',
        invalidPhone: 'Enter a valid Ethiopian phone number (09... or 07...)',
        invalidOtp: 'Enter the 6-digit code',
        nameRequired: 'Both names are required',
        sendCode: 'Send Code',
        sending: 'Sending...',
        verify: 'Verify',
        verifying: 'Verifying...',
        createBtn: 'Create Account',
        creating: 'Creating account...',
        resendIn: (n: number) => `Resend in ${n}s`,
        changeOrResend: 'Change number or resend',
        firstNameLabel: 'First Name',
        fatherNameLabel: "Father's Name",
        passwordLabel: 'Password',
        confirmPasswordLabel: 'Confirm Password',
        firstNamePlaceholder: 'Your first name',
        fatherNamePlaceholder: "Your father's name",
        passwordPlaceholder: 'At least 4 characters',
        confirmPasswordPlaceholder: 'Repeat your password',
        passwordMismatch: 'Passwords do not match',
        passwordWeak: 'Password must be at least 4 characters',
        phonePlaceholder: '09xxxxxxxx',

        // TelegramBook
        selectArea: 'Select Area',
        chooseSubcity: 'Choose your subcity in Addis Ababa',
        selectService: 'Select Service',
        loadingServices: 'Loading services...',
        noServices: 'No services available in this area.',
        changeArea: '← Change area',
        selectWoreda: 'Select Woreda',
        searchServices: 'Search services...',
        chooseDatetime: 'Choose Date & Time',
        dateLabel: 'Date',
        timeLabel: 'Time',
        continueBtn: 'Continue',
        confirmBooking: 'Confirm Booking',
        booking: 'Booking...',
        serviceLabel: 'Service',
        locationLabel: 'Location',
        dateConfirmLabel: 'Date',
        timeConfirmLabel: 'Time',
        woreda: (n: string) => `Woreda ${n}`,
        noSlotsAvailable: 'No available time slots for this day.',
        loadingSlots: 'Loading available slots...',
        serviceLoadError: 'Failed to load services. Please try again.',
        bookingFeeLabel: 'Booking Fee',
        free: 'Free',

        // Debt warning on confirm step
        debtWarningTitle: 'Outstanding Debt',
        debtWarningMessage: (debt: number, fee: number, total: number) =>
            `You have ${debt} ETB outstanding from a previous cancellation. Booking fee: ${fee} ETB. Total charge: ${total} ETB.`,

        // Telegram re-link / unlink
        relinkTitle: 'Account Linked to Another Telegram',
        relinkBody: 'This phone is already connected to a different Telegram account. Do you want to switch access to THIS Telegram instead? The previous Telegram will lose access.',
        relinkBtn: 'Switch to This Telegram',
        relinkCancelBtn: 'Keep Existing Telegram',
        relinkSuccess: 'This Telegram is now linked to your account.',
        unlinkBtn: 'Unlink Telegram',
        unlinkConfirm: 'Remove Telegram access from your account? You can re-link any time using your phone and OTP.',
        unlinkSuccess: 'Telegram unlinked. You can now re-link from your own Telegram.',

        // Booking error messages (from backend)
        errAlreadyActive: 'You already have an active appointment for this service. Please wait for it to complete or cancel it first.',
        errSlotFull: 'This time slot is already fully booked. Please select another time.',
        errDayFull: 'This day is fully booked. Please select another date.',
        errServiceUnavailable: 'This service is currently unavailable.',
        errBookingFailed: 'Booking failed. Please try again.',

        // TelegramPaymentPending
        paymentPendingTitle: 'Payment Processing',
        paymentPendingBody: 'Waiting for your payment to be confirmed...',
        paymentConfirmed: 'Payment confirmed! Loading your booking...',
        paymentFailed: 'Payment failed or expired. Please try booking again.',
        checkNow: 'Check Now',
        backToBook: 'Back to Booking',

        // TelegramPaymentSuccess (Chapa return page)
        chapaReturnTitle: 'Payment Submitted',
        chapaReturnBody: 'Your payment has been received and is being processed.',
        processingPayment: 'Processing your booking... Opening webapp in:',
        returnNow: 'Return Now',
        redirecting: 'Opening webapp to show confirmation...',
        returnToTelegram: 'Return to Telegram',
        autoRedirect: (countdown: number) => `Auto-redirecting in ${countdown}s`,

        // TelegramStatus
        myAppointment: 'My Appointments',
        refresh: 'Refresh ↻',
        queueNumber: 'Queue #',
        noActiveAppointment: 'You have no active appointments.',
        bookAppointment: 'Book an Appointment',
        bookAnother: 'Book Another',
        yourTurn: "🎉 It's your turn — please proceed!",
        showToStaff: 'Show to Staff',
        hideDetails: 'Hide',
        cancelBtn: 'Cancel',
        cancelConfirm: 'Cancel this appointment?',
        cancelSameDayTitle: 'No Refund — Same-Day Cancellation',
        cancelSameDayBody: (fee: number) => `Your ${fee} ETB booking fee is non-refundable for same-day cancellations.`,
        cancelFutureDayTitle: 'Full Refund',
        cancelFutureDayBody: (fee: number) => `Your ${fee} ETB booking fee will be refunded in full.`,
        cancelFreeTitle: 'Cancel Walk-In Booking',
        cancelFreeBody: 'This is a free booking — no fee involved.',
        yes: 'Yes, Cancel',
        no: 'No',
        providerLabel: 'Provider',
        counterLabel: 'Counter',
        bookingIdLabel: 'Booking ID',
        bookingFeePaid: 'Booking Fee',
        paid: 'Paid ✓',
        customerNameLabel: 'Customer',
        forStaffNote: 'Show this screen to the staff member at the counter.',
        cancelSuccess: 'Appointment cancelled.',
        cancelPolicyNote: 'Cancel before the appointment day for a full refund. Same-day cancellations are non-refundable.',

        // Status chip labels
        statusLabel: 'Status',
        statusWaiting: 'Waiting',
        statusServing: 'Now Serving',
        statusScheduled: 'Scheduled',
        statusCompleted: 'Completed',
        statusCancelled: 'Cancelled',
        statusNoShow: 'No Show',

        // Past appointments history
        pastAppointments: 'Past Appointments',
        showHistory: 'Show history',
        hideHistory: 'Hide history',
        noPastAppointments: 'No past appointments.',
    },
    am: {
        // Common
        appName: 'ተራ',
        langToggle: 'English',
        logout: 'ውጣ',

        // TelegramApp error
        openInTelegram: 'እባክዎ ይህን መተግበሪያ ቴሌግራም ውስጥ ይክፈቱ።',

        // TelegramLogin
        enterPhone: 'ለመቀጠል ስልክ ቁጥርዎን ያስገቡ',
        enterOtp: (phone: string) => `ወደ ${phone} የተላከ 6 አሃዝ ኮድ ያስገቡ`,
        createAccount: 'ለመቀጠል መለያ ይፍጠሩ',
        invalidPhone: 'ትክክለኛ የኢትዮጵያ ስልክ ቁጥር ያስገቡ (09... ወይም 07...)',
        invalidOtp: '6 አሃዝ ኮዱን ያስገቡ',
        nameRequired: 'ሁለቱም ስሞች ያስፈልጋሉ',
        sendCode: 'ኮድ ላክ',
        sending: 'እየተላከ...',
        verify: 'አረጋግጥ',
        verifying: 'እያረጋገጠ...',
        createBtn: 'መለያ ፍጠር',
        creating: 'መለያ እየተፈጠረ...',
        resendIn: (n: number) => `ድጋሜ ላክ ${n}ሰ`,
        changeOrResend: 'ቁጥር ቀይር ወይም ዳግም ላክ',
        firstNameLabel: 'ስም',
        fatherNameLabel: 'የአባት ስም',
        passwordLabel: 'የይለፍ ቃል',
        confirmPasswordLabel: 'የይለፍ ቃል አረጋግጥ',
        firstNamePlaceholder: 'ስምዎን ያስገቡ',
        fatherNamePlaceholder: 'የአባት ስምዎን ያስገቡ',
        passwordPlaceholder: 'ቢያንስ 4 ቁምፊዎች',
        confirmPasswordPlaceholder: 'የይለፍ ቃሉን ድጋሜ ያስገቡ',
        passwordMismatch: 'የይለፍ ቃሎቹ አይዛመዱም',
        passwordWeak: 'የይለፍ ቃል ቢያንስ 4 ቁምፊዎች መሆን አለበት',
        phonePlaceholder: '09xxxxxxxx',

        // TelegramBook
        selectArea: 'አካባቢ ምረጥ',
        chooseSubcity: 'ክፍለ ከተማዎን ይምረጡ',
        selectService: 'አገልግሎት ምረጥ',
        loadingServices: 'አገልግሎቶችን በመጫን ላይ...',
        noServices: 'በዚህ አካባቢ አገልግሎት የለም።',
        changeArea: '← አካባቢ ቀይር',
        selectWoreda: 'ወረዳ ምረጥ',
        searchServices: 'አገልግሎቶችን ፈልግ...',
        chooseDatetime: 'ቀን እና ሰዓት ምረጥ',
        dateLabel: 'ቀን',
        timeLabel: 'ሰዓት',
        continueBtn: 'ቀጥል',
        confirmBooking: 'ቀጠሮ አስይዝ',
        booking: 'እያስያዘ...',
        serviceLabel: 'አገልግሎት',
        locationLabel: 'አካባቢ',
        dateConfirmLabel: 'ቀን',
        timeConfirmLabel: 'ሰዓት',
        woreda: (n: string) => `ወረዳ ${n}`,
        noSlotsAvailable: 'ለዚህ ቀን ምንም ሰዓት አልተገኘም።',
        loadingSlots: 'ሰዓቶችን በመጫን ላይ...',
        serviceLoadError: 'አገልግሎቶችን ማምጣት አልተቻለም። ዳግም ይሞክሩ።',
        bookingFeeLabel: 'ክፍያ',
        free: 'ነፃ',

        // Debt warning on confirm step
        debtWarningTitle: 'ያልተከፈለ ዕዳ',
        debtWarningMessage: (debt: number, fee: number, total: number) =>
            `ከቀድሞ ሰርዝ ${debt} ብር ዕዳ አለዎት። የቀጠሮ ክፍያ: ${fee} ብር። ጠቅላላ: ${total} ብር።`,

        // Telegram re-link / unlink
        relinkTitle: 'ቴሌግራም ለሌላ መለያ ተያይዟል',
        relinkBody: 'ይህ ስልክ ከሌላ ቴሌግራም ጋር ተሳስሯል። ከዚህ ቴሌግራም ለማዛወር ይፈልጋሉ? የቀደመው ቴሌግራም መዳረሻ ያጣል።',
        relinkBtn: 'ወደዚህ ቴሌግራም ቀይር',
        relinkCancelBtn: 'ያለውን ቴሌግራም ጠብቅ',
        relinkSuccess: 'ይህ ቴሌግራም ከመለያዎ ጋር ተሳስሯል።',
        unlinkBtn: 'ቴሌግራም አቋርጥ',
        unlinkConfirm: 'ቴሌግራምን ከመለያዎ ያቋርጡ? ስልክ እና ኮድ ተጠቅመው ዳግም ማሰር ይችላሉ።',
        unlinkSuccess: 'ቴሌግራም ተቋርጧል። አሁን ከራስዎ ቴሌግራም ማሰር ይችላሉ።',

        // Booking error messages (from backend)
        errAlreadyActive: 'ለዚህ አገልግሎት ቀጠሮ አለዎት። ሲጠናቀቅ ወይም ሲሰርዙ ዳግም ያስይዙ።',
        errSlotFull: 'ይህ ሰዓት ተሞልቷል። ሌላ ሰዓት ይምረጡ።',
        errDayFull: 'ይህ ቀን ተሞልቷል። ሌላ ቀን ይምረጡ።',
        errServiceUnavailable: 'ይህ አገልግሎት አሁን አይገኝም።',
        errBookingFailed: 'ቀጠሮ አልተያዘም። እባክዎ ዳግም ይሞክሩ።',

        // TelegramPaymentPending
        paymentPendingTitle: 'ክፍያ እየሰራ ነው',
        paymentPendingBody: 'ክፍያዎ ሲረጋገጥ እየጠበቅን ነው...',
        paymentConfirmed: 'ክፍያ ተረጋግጧል! ቀጠሮዎን በመጫን ላይ...',
        paymentFailed: 'ክፍያ አልተሳካም። እባክዎ ዳግም ያስይዙ።',
        checkNow: 'አሁን ፈትሽ',
        backToBook: 'ወደ ቀጠሮ ይሂዱ',

        // TelegramPaymentSuccess (Chapa return page)
        chapaReturnTitle: 'ክፍያ ተልኳል',
        chapaReturnBody: 'ክፍያዎ ተቀብሏል እና እየሰራ ነው።',
        processingPayment: 'ቀጠሮዎን እየመዘገበ... ዌብ መተግበሪያ በ:',
        returnNow: 'አሁን ተመለስ',
        redirecting: 'ማረጋገጫ ለማሳየት ዌብ መተግበሪያ በመክፈት ላይ...',
        returnToTelegram: 'ወደ ቴሌግራም ተመለስ',
        autoRedirect: (countdown: number) => `በ${countdown}ሰ ራስ-አዝዋር`,

        // TelegramStatus
        myAppointment: 'ቀጠሮዎቼ',
        refresh: 'አድስ ↻',
        queueNumber: 'ተራ #',
        noActiveAppointment: 'ንቁ ቀጠሮ የሎትም።',
        bookAppointment: 'ቀጠሮ ያዝ',
        bookAnother: 'ሌላ ቀጠሮ',
        yourTurn: '🎉 ተርዎ ደርሷል — እባክዎ ሂዱ!',
        showToStaff: 'ለሰራተኛ አሳይ',
        hideDetails: 'ደብቅ',
        cancelBtn: 'ሰርዝ',
        cancelConfirm: 'ይህን ቀጠሮ ሰርዝ?',
        cancelSameDayTitle: 'ተመላሽ የለም — ዛሬ ሰርዝ',
        cancelSameDayBody: (fee: number) => `${fee} ብር የቀጠሮ ክፍያ ዛሬ ከሰረዙ ይቀጣሉ።`,
        cancelFutureDayTitle: 'ሙሉ ተመላሽ',
        cancelFutureDayBody: (fee: number) => `${fee} ብር ሙሉ ወደ መለያዎ ይመለሳል።`,
        cancelFreeTitle: 'ነፃ ቀጠሮ ሰርዝ',
        cancelFreeBody: 'ይህ ነፃ ቀጠሮ ነው — ምንም ክፍያ አይቀጣም።',
        yes: 'አዎ፣ ሰርዝ',
        no: 'አይ',
        providerLabel: 'አቅራቢ',
        counterLabel: 'ካውንቴር',
        bookingIdLabel: 'መለያ',
        bookingFeePaid: 'ክፍያ',
        paid: 'ተከፍሏል ✓',
        customerNameLabel: 'ደንበኛ',
        forStaffNote: 'ይህን ስክሪን ካውንቴር ላይ ለሰራተኛ ያሳዩ።',
        cancelSuccess: 'ቀጠሮ ተሰርዟል።',
        cancelPolicyNote: 'የቀጠሮ ቀን ከመድረሱ በፊት ከሰረዙ ሙሉ ተመላሽ ያገኛሉ። ዛሬ ከሰረዙ ተመላሽ አይደረግም።',

        // Status chip labels
        statusLabel: 'ሁኔታ',
        statusWaiting: 'እየጠበቀ',
        statusServing: 'አሁን እያገለገሉ',
        statusScheduled: 'ቀጠሮ ያለ',
        statusCompleted: 'ተጠናቀቀ',
        statusCancelled: 'ተሰርዟል',
        statusNoShow: 'አልቀረበም',

        // Past appointments history
        pastAppointments: 'ያለፉ ቀጠሮዎች',
        showHistory: 'ታሪክ አሳይ',
        hideHistory: 'ታሪክ ደብቅ',
        noPastAppointments: 'ያለፈ ቀጠሮ የለም።',
    },
} as const;

export type TgStrings = typeof T.en;

export function useTgLang() {
    const [lang, setLang] = useState<Lang>(() => {
        return (sessionStorage.getItem(STORAGE_KEY) as Lang) || 'am';
    });

    const toggle = () => {
        const next: Lang = lang === 'en' ? 'am' : 'en';
        setLang(next);
        sessionStorage.setItem(STORAGE_KEY, next);
    };

    const s = T[lang] as TgStrings;

    /** Map a backend English error message to the current language. */
    const translateBookingError = (msg: string): string => {
        if (!msg) return s.errBookingFailed;
        const m = msg.toLowerCase();
        if (m.includes('already have an active')) return s.errAlreadyActive;
        if (m.includes('time slot is already booked') || m.includes('slot is already')) return s.errSlotFull;
        if (m.includes('day is fully booked') || m.includes('fully booked')) return s.errDayFull;
        if (m.includes('service is no longer') || m.includes('service is not active') || m.includes('service not found')) return s.errServiceUnavailable;
        // For already-translated or unknown messages, return as-is (may already be in user's language)
        return msg;
    };

    return { s, lang, toggle, translateBookingError };
}
