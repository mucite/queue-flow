/**
 * The words on the clinic landing page, in both languages. Kept together like
 * the legal pages' content so a sentence and its Amharic stay side by side.
 */

export interface ClinicCopy {
    metaTitle: string;
    metaDescription: string;
    heroTitle: string;
    heroBody: string;
    demoCta: string;
    registerCta: string;
    patientLink: string;
    boardNow: string;
    boardRoom: string;
    boardNext: string;
    hear: string;
    hearing: string;
    hearNote: string;
    morningTitle: string;
    morning: { title: string; body: string }[];
    featuresTitle: string;
    features: { title: string; body: string }[];
    whoTitle: string;
    who: string[];
    pricingTitle: string;
    pricingBody: string;
    perMonth: string;
    pricingFoot: string;
    pricingLink: string;
    plans: { key: 'STARTER' | 'GROWTH' | 'PRO'; name: string; fit: string; lines: string[] }[];
    faqTitle: string;
    faq: { q: string; a: string }[];
    closeTitle: string;
    closeBody: string;
}

export const CLINIC_COPY: Record<'en' | 'am', ClinicCopy> = {
    en: {
        metaTitle: 'Teraye — a calm waiting room for Ethiopian clinics',
        metaDescription: 'Patients get a number at reception and are called on your TV, out loud in Amharic. Built for private clinics, dental and eye clinics, and labs.',
        heroTitle: 'A calm waiting room for your clinic',
        heroBody: 'Reception gives each patient a number. Your TV calls them in, out loud in Amharic. Nobody crowds the door, nobody shouts names.',
        demoCta: 'Book a demo at your clinic',
        registerCta: 'Register your clinic',
        patientLink: 'Booking as a patient? Find your clinic',
        boardNow: 'Now',
        boardRoom: 'Room 2',
        boardNext: 'Next',
        hear: 'Hear the call',
        hearing: 'Calling…',
        hearNote: 'The voice your patients hear: recorded Amharic, not a robot.',
        morningTitle: 'What a morning looks like',
        morning: [
            { title: 'Reception gives a number', body: 'From a phone or the reception computer, with the patient’s name and card number. Walk-ins without a phone too.' },
            { title: 'Patients sit and wait', body: 'They see their place on the TV. No standing at the door, no asking “is it me yet?”.' },
            { title: 'The TV calls them in', body: 'The doctor presses next. The TV shows the number and says it in Amharic: “ቁጥር አስራ ሁለት ወደ ክፍል ሁለት ይግቡ.”' },
        ],
        featuresTitle: 'Made for how clinics work',
        features: [
            { title: 'Card room first', body: 'Patients start at the card room and are sent on to the right doctor.' },
            { title: 'Transfers between rooms', body: 'From OPD to lab and back without a new queue.' },
            { title: 'Priority patients', body: 'Elderly, pregnant and urgent patients go first, and everyone can see why.' },
            { title: 'Card numbers on tickets', body: 'The next desk sees the card number, so files are found faster.' },
            { title: 'Your own TV', body: 'Any TV or monitor with a browser. The screen stays awake all day.' },
            { title: 'Reports', body: 'Patients per day and how long they waited, by room.' },
        ],
        whoTitle: 'For',
        who: ['General and specialist clinics', 'Dental clinics', 'Eye clinics', 'Laboratories and diagnostic centres', 'Hospital outpatient departments'],
        pricingTitle: 'Pricing',
        pricingBody: 'Paid every 3 months, upfront. 10% off for 6 months, 15% off for 12.',
        perMonth: 'birr a month',
        pricingFoot: 'Patients never pay to use Teraye.',
        pricingLink: 'Compare plans in full',
        plans: [
            { key: 'STARTER', name: 'Clinic', fit: 'One clinic, up to about 80 patients a day', lines: ['5 staff, 4 rooms', 'TV board with Amharic voice', 'SMS when a patient books online'] },
            { key: 'GROWTH', name: 'Clinic Plus', fit: 'A busy clinic with several rooms', lines: ['15 staff, 12 rooms, 3 branches', '“Your turn is near” SMS', 'Telegram booking'] },
            { key: 'PRO', name: 'Multi-Branch', fit: 'Clinic groups and hospital OPDs', lines: ['No limits on staff, rooms or branches', 'Advanced reports', 'A named contact for support'] },
        ],
        faqTitle: 'Questions clinics ask',
        faq: [
            { q: 'Do we need to buy a TV?', a: 'No. Use the TV you have. Any TV or monitor with a web browser works, or a cheap TV stick plugged into it. If it isn’t on the wall yet, a wall mount and fitting from any electronics shop is all you need.' },
            { q: 'What does reception use?', a: 'The phone or computer already at the desk. Teraye opens in the browser; nothing to install.' },
            { q: 'Do patients need a phone?', a: 'No. Reception can give a number to someone with no phone at all. Patients who have one can follow their turn and get an SMS.' },
            { q: 'How long does it take to start?', a: 'One visit. We set up your rooms and the TV the same day and stay for the first morning.' },
            { q: 'Can patients book from home?', a: 'Yes, when you are ready. Online booking has a daily limit you set, so walk-ins always have room.' },
        ],
        closeTitle: 'See it working at your clinic',
        closeBody: 'We come to you, set up one room on your TV, and you hear the first call before we leave.',
    },
    am: {
        metaTitle: 'ተራዬ — ለኢትዮጵያ ክሊኒኮች የተረጋጋ የመጠበቂያ ክፍል',
        metaDescription: 'ታካሚው በመቀበያ ቁጥር ይወስዳል፤ በቴሌቪዥንዎ ላይ በአማርኛ ድምፅ ይጠራል። ለግል ክሊኒኮች፣ ለጥርስና ለዓይን ክሊኒኮች እና ለላቦራቶሪዎች።',
        heroTitle: 'ለክሊኒክዎ የተረጋጋ የመጠበቂያ ክፍል',
        heroBody: 'መቀበያው ለእያንዳንዱ ታካሚ ቁጥር ይሰጣል። ቴሌቪዥንዎ በአማርኛ ድምፅ ይጠራቸዋል። በበሩ ላይ መጨናነቅ የለም፣ ስም መጮህ የለም።',
        demoCta: 'በክሊኒክዎ ማሳያ ይያዙ',
        registerCta: 'ክሊኒክዎን ይመዝግቡ',
        patientLink: 'ታካሚ ነዎት? ክሊኒክዎን ያግኙ',
        boardNow: 'አሁን',
        boardRoom: 'ክፍል 2',
        boardNext: 'ቀጣይ',
        hear: 'ጥሪውን ያዳምጡ',
        hearing: 'እየጠራ ነው…',
        hearNote: 'ታካሚዎችዎ የሚሰሙት ድምፅ፦ የተቀዳ የአማርኛ ድምፅ እንጂ ሮቦት አይደለም።',
        morningTitle: 'ጠዋቱ እንዴት ይሄዳል',
        morning: [
            { title: 'መቀበያው ቁጥር ይሰጣል', body: 'ከስልክ ወይም ከመቀበያው ኮምፒውተር፣ ከታካሚው ስምና የካርድ ቁጥር ጋር። ስልክ የሌላቸውም ቁጥር ያገኛሉ።' },
            { title: 'ታካሚዎች ተቀምጠው ይጠብቃሉ', body: 'ተራቸውን በቴሌቪዥኑ ያያሉ። በሩ ላይ መቆም የለም፣ «ደረሰኝ?» ብሎ መጠየቅ የለም።' },
            { title: 'ቴሌቪዥኑ ይጠራቸዋል', body: 'ሐኪሙ «ቀጣይ» ይጫናል። ቴሌቪዥኑ ቁጥሩን ያሳያል፣ በአማርኛም ይናገራል፦ «ቁጥር አስራ ሁለት ወደ ክፍል ሁለት ይግቡ።»' },
        ],
        featuresTitle: 'ለክሊኒክ አሠራር የተሰራ',
        features: [
            { title: 'መጀመሪያ የካርድ ክፍል', body: 'ታካሚዎች ከካርድ ክፍል ጀምረው ወደ ትክክለኛው ሐኪም ይላካሉ።' },
            { title: 'በክፍሎች መካከል ማስተላለፍ', body: 'ከተመላላሽ ወደ ላቦራቶሪ እና ተመልሶ፣ አዲስ ወረፋ ሳይኖር።' },
            { title: 'ቅድሚያ የሚሰጣቸው', body: 'አረጋውያን፣ እርጉዞች እና አስቸኳይ ታካሚዎች ይቀድማሉ፤ ምክንያቱንም ሁሉም ያያል።' },
            { title: 'የካርድ ቁጥር በቲኬቱ ላይ', body: 'ቀጣዩ ክፍል የካርድ ቁጥሩን ያያል፤ ፋይሉ በፍጥነት ይገኛል።' },
            { title: 'የራስዎ ቴሌቪዥን', body: 'ብራውዘር ያለው ማንኛውም ቴሌቪዥን ወይም ሞኒተር። ስክሪኑ ቀኑን ሙሉ አይጠፋም።' },
            { title: 'ሪፖርቶች', body: 'በቀን ስንት ታካሚ እንደመጣ እና ምን ያህል እንደጠበቀ፣ በክፍል።' },
        ],
        whoTitle: 'ለማን',
        who: ['አጠቃላይ እና ልዩ ክሊኒኮች', 'የጥርስ ክሊኒኮች', 'የዓይን ክሊኒኮች', 'ላቦራቶሪዎች እና የምርመራ ማዕከላት', 'የሆስፒታል ተመላላሽ ክፍሎች'],
        pricingTitle: 'ዋጋ',
        pricingBody: 'በየ3 ወሩ አስቀድሞ ይከፈላል። ለ6 ወር 10%፣ ለ12 ወር 15% ቅናሽ።',
        perMonth: 'ብር በወር',
        pricingFoot: 'ታካሚዎች ተራዬን ለመጠቀም አይከፍሉም።',
        pricingLink: 'እቅዶቹን በዝርዝር ያወዳድሩ',
        plans: [
            { key: 'STARTER', name: 'ክሊኒክ', fit: 'አንድ ክሊኒክ፣ በቀን እስከ 80 ታካሚዎች', lines: ['5 ሰራተኞች፣ 4 ክፍሎች', 'በአማርኛ ድምፅ የሚጠራ ቴሌቪዥን', 'ታካሚ በመስመር ላይ ሲይዝ SMS'] },
            { key: 'GROWTH', name: 'ክሊኒክ ፕላስ', fit: 'ብዙ ክፍሎች ያሉት ሥራ የበዛበት ክሊኒክ', lines: ['15 ሰራተኞች፣ 12 ክፍሎች፣ 3 ቅርንጫፎች', '«ተራዎ ቀርቧል» SMS', 'በቴሌግራም ቀጠሮ'] },
            { key: 'PRO', name: 'ብዙ ቅርንጫፍ', fit: 'የክሊኒክ ቡድኖች እና የሆስፒታል ተመላላሽ ክፍሎች', lines: ['በሰራተኛ፣ በክፍልና በቅርንጫፍ ገደብ የለም', 'ዝርዝር ሪፖርቶች', 'የተመደበ የድጋፍ ሰው'] },
        ],
        faqTitle: 'ክሊኒኮች የሚጠይቁት',
        faq: [
            { q: 'ቴሌቪዥን መግዛት አለብን?', a: 'አይ። ያለዎትን ቴሌቪዥን ይጠቀሙ። ብራውዘር ያለው ማንኛውም ቴሌቪዥን ወይም ሞኒተር፣ ወይም የሚሰካ ርካሽ የቲቪ ስቲክ ይበቃል። ግድግዳ ላይ ካልተሰቀለ፣ ከማንኛውም የኤሌክትሮኒክስ ሱቅ ማንጠልጠያና መግጠም ብቻ ያስፈልጋል።' },
            { q: 'መቀበያው ምን ይጠቀማል?', a: 'ጠረጴዛው ላይ ያለውን ስልክ ወይም ኮምፒውተር። ተራዬ በብራውዘር ይከፈታል፤ የሚጫን ነገር የለም።' },
            { q: 'ታካሚዎች ስልክ ያስፈልጋቸዋል?', a: 'አያስፈልጋቸውም። መቀበያው ስልክ ለሌለው ሰው ቁጥር መስጠት ይችላል። ስልክ ያላቸው ተራቸውን መከታተልና SMS ማግኘት ይችላሉ።' },
            { q: 'ለመጀመር ምን ያህል ጊዜ ይወስዳል?', a: 'አንድ ጉብኝት። ክፍሎችዎንና ቴሌቪዥኑን በዚያው ቀን እናዘጋጃለን፣ የመጀመሪያውን ጠዋትም አብረን እንቆያለን።' },
            { q: 'ታካሚዎች ከቤት ቀጠሮ መያዝ ይችላሉ?', a: 'አዎ፣ ሲዘጋጁ። የመስመር ላይ ቀጠሮ እርስዎ የሚወስኑት የቀን ገደብ አለው፤ ስለዚህ በእግር ለሚመጡ ሁሌም ቦታ አለ።' },
        ],
        closeTitle: 'በክሊኒክዎ ሲሰራ ይዩት',
        closeBody: 'ወደ እርስዎ እንመጣለን፣ አንድ ክፍል በቴሌቪዥንዎ ላይ እናዘጋጃለን፣ ከመሄዳችን በፊት የመጀመሪያውን ጥሪ ይሰማሉ።',
    },
};
