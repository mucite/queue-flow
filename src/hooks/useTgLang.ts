import { useState } from 'react';

type Lang = 'en' | 'am';

const STORAGE_KEY = 'tg_lang';

const T = {
    en: {
        // Common
        appName: 'Teraye',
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
        phoneLabel: 'Phone number',
        otpLabel: 'Six digit code',

        // TelegramBook
        selectSubcity: 'Select sub-city',
        selectArea: 'Select Neighborhood',
        allAreas: 'All neighborhoods',
        chooseSubcity: 'Choose your subcity in Addis Ababa',
        selectService: 'Select Service',
        loadingServices: 'Loading services...',
        noServices: 'No services available in this area.',
        changeArea: '← Change area',
        selectWoreda: 'Select Woreda',
        searchServices: 'Search services...',
        searchAreas: 'Search neighborhood...',
        noAreasMatch: 'No neighborhoods match your search.',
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
        showAllServices: (n: number) => `Show all ${n}`,
        noSlotsAvailable: 'No available time slots for this day.',
        loadingSlots: 'Loading available slots...',
        serviceLoadError: 'Failed to load services. Please try again.',
        free: 'Free',
        openInMaps: 'Open in Maps',

        // Telegram re-link / unlink
        // Share-contact sign in
        welcomeTitle: 'Skip the queue',
        welcomeBody: 'Book your turn at clinics, hospitals, dental and eye clinics and labs — free, in about 30 seconds.',
        shareBtn: 'Share my phone number',
        sharing: 'Connecting…',
        shareWhy: 'Telegram shares your number so you never type a code. Nothing is posted, and only you see your bookings.',
        shareDeclined: 'No problem — you can enter your number instead.',
        manualLink: 'Enter my number instead',
        shareInstead: '← Share instead',
        perkBooking: 'Free for you, always',
        perkReminder: 'SMS reminder before your turn',
        perkQueue: 'See how many are ahead of you',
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

        // TelegramStatus
        myAppointment: 'My Appointments',
        refresh: 'Refresh ↻',
        queueNumber: 'Queue no.',
        noActiveAppointment: 'You have no active appointments.',
        bookAppointment: 'Book an Appointment',
        bookAnother: 'Book Another',
        yourTurn: "🎉 It's your turn — please proceed!",
        showToStaff: 'Show to Staff',
        hideDetails: 'Hide',
        cancelBtn: 'Cancel',
        cancelConfirm: 'Cancel this appointment?',
        cancelConfirmBody: 'Your appointment will be removed from the queue. You can rebook anytime.',
        yes: 'Yes, Cancel',
        no: 'No',
        providerLabel: 'Provider',
        bookingIdLabel: 'Booking ID',
        customerNameLabel: 'Customer',
        forStaffNote: 'Show this screen to the staff member at the counter.',
        cancelSuccess: 'Appointment cancelled.',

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
        appName: 'ተራዬ',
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
        phoneLabel: 'ስልክ ቁጥር',
        otpLabel: 'ስድስት አሃዝ ኮድ',

        // TelegramBook
        selectSubcity: 'ክፍለ ከተማ ይምረጡ',
        selectArea: 'ሰፈር ይምረጡ',
        allAreas: 'ሁሉም ሰፈሮች',
        chooseSubcity: 'ክፍለ ከተማዎን ይምረጡ',
        selectService: 'አገልግሎት ምረጥ',
        loadingServices: 'አገልግሎቶችን በመጫን ላይ...',
        noServices: 'በዚህ አካባቢ አገልግሎት የለም።',
        changeArea: '← አካባቢ ቀይር',
        selectWoreda: 'ወረዳ ምረጥ',
        searchServices: 'አገልግሎቶችን ፈልግ...',
        searchAreas: 'ሰፈር ይፈልጉ...',
        noAreasMatch: 'ከፍለጋዎ ጋር የሚዛመድ ሰፈር የለም።',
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
        showAllServices: (n: number) => `ሁሉንም አሳይ (${n})`,
        noSlotsAvailable: 'ለዚህ ቀን ምንም ሰዓት አልተገኘም።',
        loadingSlots: 'ሰዓቶችን በመጫን ላይ...',
        serviceLoadError: 'አገልግሎቶችን ማምጣት አልተቻለም። ዳግም ይሞክሩ።',
        free: 'ነፃ',
        openInMaps: 'ካርታ ይክፈቱ',

        // Telegram re-link / unlink
        // Share-contact sign in
        welcomeTitle: 'ሰልፍ አይጠብቁ',
        welcomeBody: 'በክሊኒክ፣ በሆስፒታል፣ በጥርስና በዓይን ክሊኒክ እና በላብራቶሪ ተራዎን ያስይዙ — ነጻ፣ በ30 ሰከንድ።',
        shareBtn: 'ስልክ ቁጥሬን አጋራ',
        sharing: 'በመገናኘት ላይ…',
        shareWhy: 'ቴሌግራም ቁጥርዎን ስለሚያጋራ ኮድ መጻፍ አያስፈልግም። ምንም አይለጠፍም፤ ቀጠሮዎችዎን የሚያዩት እርስዎ ብቻ ነዎት።',
        shareDeclined: 'ችግር የለም — ቁጥርዎን በእጅ ማስገባት ይችላሉ።',
        manualLink: 'ቁጥሬን በእጅ አስገባ',
        shareInstead: '← በምትኩ አጋራ',
        perkBooking: 'ለእርስዎ ሁሌም ነጻ',
        perkReminder: 'ከተራዎ በፊት በኤስኤምኤስ ማስታወሻ',
        perkQueue: 'ስንት ሰው እንደቀደመዎት ይዩ',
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

        // TelegramStatus
        myAppointment: 'ቀጠሮዎቼ',
        refresh: 'አድስ ↻',
        queueNumber: 'ተራ ቁጥር',
        noActiveAppointment: 'ንቁ ቀጠሮ የሎትም።',
        bookAppointment: 'ቀጠሮ ያዝ',
        bookAnother: 'ሌላ ቀጠሮ',
        yourTurn: '🎉 ተርዎ ደርሷል — እባክዎ ሂዱ!',
        showToStaff: 'ለሰራተኛ አሳይ',
        hideDetails: 'ደብቅ',
        cancelBtn: 'ሰርዝ',
        cancelConfirm: 'ይህን ቀጠሮ ሰርዝ?',
        cancelConfirmBody: 'ቀጠሮዎ ከተራ ይወጣል። በማንኛውም ጊዜ ዳግም ማስያዝ ይችላሉ።',
        yes: 'አዎ፣ ሰርዝ',
        no: 'አይ',
        providerLabel: 'አቅራቢ',
        bookingIdLabel: 'መለያ',
        customerNameLabel: 'ደንበኛ',
        forStaffNote: 'ይህን ስክሪን ካውንቴር ላይ ለሰራተኛ ያሳዩ።',
        cancelSuccess: 'ቀጠሮ ተሰርዟል።',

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
        return (sessionStorage.getItem(STORAGE_KEY) as Lang) || 'en';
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
