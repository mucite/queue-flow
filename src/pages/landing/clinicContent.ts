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
    patientTitle: string;
    patientBody: string;
    talkLink: string;
    proof: string[];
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
        metaTitle: 'Teraye | Patient queue system for Ethiopian clinics',
        metaDescription: 'Patients get a number at reception and are called on your TV, out loud in Amharic. Built for private clinics, dental and eye clinics, and labs.',
        heroTitle: 'End the crowd at your clinic door',
        heroBody: 'Patients get a number at reception, or book ahead online when you allow it, and sit down. When the doctor is ready, your TV calls them in, out loud in Amharic. Your staff stop shouting names, and patients stop asking if it is their turn.',
        demoCta: 'Book a demo at your clinic',
        registerCta: 'Register your clinic',
        patientLink: 'Find your clinic',
        patientTitle: 'Coming to a clinic as a patient?',
        patientBody: 'Book your appointment and follow your turn from your phone. Always free.',
        talkLink: 'Or talk to us on Telegram',
        proof: ['Set up in one visit', 'Works on a smart TV or a TV stick', 'From 2,500 birr a month'],
        hear: 'Hear the call',
        hearing: 'Calling…',
        hearNote: 'A recorded Amharic voice, the same one patients hear in the waiting room.',
        morningTitle: 'What a morning looks like',
        morning: [
            { title: 'Reception gives a number', body: 'On the reception phone or computer, with the patient’s name and card number. Patients without a phone get one too.' },
            { title: 'Patients sit and wait', body: 'Their number and place in the queue are on the TV.' },
            { title: 'The TV calls them in', body: 'The doctor presses Next. The TV shows the number and says it in Amharic, for example “ቁጥር አስራ ሁለት ወደ ክፍል ሁለት ይግቡ”.' },
        ],
        featuresTitle: 'Made for how clinics work',
        features: [
            { title: 'Card room first', body: 'Patients start at the card room and are sent on to the right doctor.' },
            { title: 'Transfers between rooms', body: 'From OPD to lab and back without a new queue.' },
            { title: 'Priority patients', body: 'Move elderly, pregnant and urgent patients to the front of the queue.' },
            { title: 'Card numbers on tickets', body: 'Each room sees the patient’s card number, so the file is ready.' },
            { title: 'Your own TV', body: 'A smart TV, or any TV with an Android TV stick. The screen stays on all day.' },
            { title: 'Reports', body: 'Patients seen per day and average waiting time for each room.' },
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
            { q: 'Do we need to buy a TV?', a: 'Usually not. A smart TV with a web browser works as it is. If your TV has no browser, plug an Android TV stick into its HDMI port; any TV or monitor works that way. If it isn’t on the wall yet, a wall mount and fitting from any electronics shop is all you need.' },
            { q: 'Does it need internet?', a: 'Yes. The TV and the reception phone or computer need a connection. Wi-Fi works, and so does a mobile data hotspot.' },
            { q: 'What does reception use?', a: 'The phone or computer already at the desk. Teraye opens in the browser; nothing to install.' },
            { q: 'Do patients need a phone?', a: 'No. Reception can give a number to someone with no phone at all. Patients who have one can follow their turn and get an SMS.' },
            { q: 'How long does it take to start?', a: 'One visit. We set up your rooms and the TV the same day and stay for the first morning.' },
            { q: 'Can patients book from home?', a: 'Yes, for the services you open to online booking. You set a daily limit for each, so walk-ins always have room. Services you keep closed take patients at reception only.' },
        ],
        closeTitle: 'Start with one room',
        closeBody: 'Register your clinic, set up your card room or first doctor’s room, and put the board on your waiting-room TV. Add rooms when you are ready.',
    },
    am: {
        metaTitle: 'ተራዬ | ለኢትዮጵያ ክሊኒኮች የታካሚ ወረፋ ሥርዓት',
        metaDescription: 'ታካሚው በመቀበያ ቁጥር ይወስዳል፤ በቴሌቪዥንዎ ላይ በአማርኛ ድምፅ ይጠራል። ለግል ክሊኒኮች፣ ለጥርስና ለዓይን ክሊኒኮች እና ለላቦራቶሪዎች።',
        heroTitle: 'በክሊኒክዎ በር ላይ ያለውን ግርግር ያስቁሙ',
        heroBody: 'ታካሚዎች በመቀበያ ቁጥር ይወስዳሉ፣ ወይም ሲፈቅዱ በመስመር ላይ አስቀድመው ይይዛሉ፤ ከዚያም ይቀመጣሉ። ሐኪሙ ዝግጁ ሲሆን ቴሌቪዥንዎ በአማርኛ ድምፅ ይጠራቸዋል። ሰራተኞችዎ ስም መጮህ ያቆማሉ፤ ታካሚዎችም «ተራዬ ደረሰ?» ብለው መጠየቅ ያቆማሉ።',
        demoCta: 'በክሊኒክዎ ማሳያ ይያዙ',
        registerCta: 'ክሊኒክዎን ይመዝግቡ',
        patientLink: 'ክሊኒክዎን ያግኙ',
        patientTitle: 'ወደ ክሊኒክ የሚሄዱ ታካሚ ነዎት?',
        patientBody: 'ቀጠሮ ይያዙ፣ ተራዎንም በስልክዎ ይከታተሉ። ሁሌም ነጻ ነው።',
        talkLink: 'ወይም በቴሌግራም ያነጋግሩን',
        proof: ['በአንድ ጉብኝት ይጀምራል', 'በስማርት ቴሌቪዥን ወይም በቲቪ ስቲክ ይሰራል', 'ከ2,500 ብር በወር'],
        hear: 'ጥሪውን ያዳምጡ',
        hearing: 'እየጠራ ነው…',
        hearNote: 'ታካሚዎች በመጠበቂያው ክፍል የሚሰሙት የተቀዳ የአማርኛ ድምፅ።',
        morningTitle: 'ጠዋቱ እንዴት ይሄዳል',
        morning: [
            { title: 'መቀበያው ቁጥር ይሰጣል', body: 'ከስልክ ወይም ከመቀበያው ኮምፒውተር፣ ከታካሚው ስምና የካርድ ቁጥር ጋር። ስልክ የሌላቸውም ቁጥር ያገኛሉ።' },
            { title: 'ታካሚዎች ተቀምጠው ይጠብቃሉ', body: 'ቁጥራቸውና በወረፋው ያሉበት ቦታ በቴሌቪዥኑ ላይ ይታያል።' },
            { title: 'ቴሌቪዥኑ ይጠራቸዋል', body: 'ሐኪሙ «ቀጣይ» የሚለውን ሲጫን ቴሌቪዥኑ ቁጥሩን ያሳያል፣ በአማርኛም ይናገራል፦ «ቁጥር አስራ ሁለት ወደ ክፍል ሁለት ይግቡ።»' },
        ],
        featuresTitle: 'ለክሊኒክ አሠራር የተሰራ',
        features: [
            { title: 'መጀመሪያ የካርድ ክፍል', body: 'ታካሚዎች ከካርድ ክፍል ጀምረው ወደ ትክክለኛው ሐኪም ይላካሉ።' },
            { title: 'በክፍሎች መካከል ማስተላለፍ', body: 'ከተመላላሽ ወደ ላቦራቶሪ እና ተመልሶ፣ አዲስ ወረፋ ሳይኖር።' },
            { title: 'ቅድሚያ የሚሰጣቸው', body: 'አረጋውያንን፣ እርጉዞችንና አስቸኳይ ታካሚዎችን ወደ ወረፋው ፊት ያምጡ።' },
            { title: 'የካርድ ቁጥር በቲኬቱ ላይ', body: 'ቀጣዩ ክፍል የካርድ ቁጥሩን ያያል፤ ፋይሉ በፍጥነት ይገኛል።' },
            { title: 'የራስዎ ቴሌቪዥን', body: 'ስማርት ቴሌቪዥን፣ ወይም የAndroid ቲቪ ስቲክ የተሰካበት ማንኛውም ቴሌቪዥን። ስክሪኑ ቀኑን ሙሉ አይጠፋም።' },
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
            { key: 'STARTER', name: 'ክሊኒክ', fit: 'አንድ ክሊኒክ፣ በቀን እስከ 80 ታካሚዎች', lines: ['5 ሰራተኞች፣ 4 ክፍሎች', 'በአማርኛ ድምፅ የሚጠራ ቴሌቪዥን', 'ታካሚ በመስመር ላይ ቀጠሮ ሲይዝ SMS'] },
            { key: 'GROWTH', name: 'ክሊኒክ ፕላስ', fit: 'ብዙ ክፍሎች ያሉት ሥራ የበዛበት ክሊኒክ', lines: ['15 ሰራተኞች፣ 12 ክፍሎች፣ 3 ቅርንጫፎች', '«ተራዎ ቀርቧል» SMS', 'በቴሌግራም ቀጠሮ'] },
            { key: 'PRO', name: 'ብዙ ቅርንጫፍ', fit: 'የክሊኒክ ቡድኖች እና የሆስፒታል ተመላላሽ ክፍሎች', lines: ['በሰራተኛ፣ በክፍልና በቅርንጫፍ ገደብ የለም', 'ዝርዝር ሪፖርቶች', 'የተመደበ የድጋፍ ሰው'] },
        ],
        faqTitle: 'ክሊኒኮች የሚጠይቁት',
        faq: [
            { q: 'ቴሌቪዥን መግዛት አለብን?', a: 'ብዙውን ጊዜ አያስፈልግም። ብራውዘር ያለው ስማርት ቴሌቪዥን እንዳለ ይሰራል። ቴሌቪዥንዎ ብራውዘር ከሌለው በHDMI የሚሰካ የAndroid ቲቪ ስቲክ ይጠቀሙ፤ በዚህ መንገድ ማንኛውም ቴሌቪዥን ወይም ሞኒተር ይሰራል። ግድግዳ ላይ ካልተሰቀለ፣ ከማንኛውም የኤሌክትሮኒክስ ሱቅ ማንጠልጠያና መግጠም ብቻ ያስፈልጋል።' },
            { q: 'ኢንተርኔት ያስፈልገዋል?', a: 'አዎ። ቴሌቪዥኑና የመቀበያው ስልክ ወይም ኮምፒውተር ኢንተርኔት ያስፈልጋቸዋል። Wi-Fi ወይም የሞባይል ዳታ ሆትስፖት ይበቃል።' },
            { q: 'መቀበያው ምን ይጠቀማል?', a: 'ጠረጴዛው ላይ ያለውን ስልክ ወይም ኮምፒውተር። ተራዬ በብራውዘር ይከፈታል፤ የሚጫን ነገር የለም።' },
            { q: 'ታካሚዎች ስልክ ያስፈልጋቸዋል?', a: 'አያስፈልጋቸውም። መቀበያው ስልክ ለሌለው ሰው ቁጥር መስጠት ይችላል። ስልክ ያላቸው ተራቸውን መከታተልና SMS ማግኘት ይችላሉ።' },
            { q: 'ለመጀመር ምን ያህል ጊዜ ይወስዳል?', a: 'አንድ ጉብኝት። ክፍሎችዎንና ቴሌቪዥኑን በዚያው ቀን እናዘጋጃለን፣ የመጀመሪያውን ጠዋትም አብረን እንቆያለን።' },
            { q: 'ታካሚዎች ከቤት ቀጠሮ መያዝ ይችላሉ?', a: 'አዎ፣ ለመስመር ላይ ቀጠሮ ለከፈቷቸው አገልግሎቶች። ለእያንዳንዱ የቀን ገደብ ያስቀምጣሉ፤ ስለዚህ በእግር ለሚመጡ ሁሌም ቦታ አለ። የዘጓቸው አገልግሎቶች ታካሚዎችን በመቀበያ ብቻ ይቀበላሉ።' },
        ],
        closeTitle: 'በአንድ ክፍል ይጀምሩ',
        closeBody: 'ክሊኒክዎን ይመዝግቡ፣ የካርድ ክፍልዎን ወይም የመጀመሪያውን የሐኪም ክፍል ያዘጋጁ፣ ሰሌዳውን በመጠበቂያው ቴሌቪዥን ላይ ያድርጉ። ሲዘጋጁ ክፍሎችን ይጨምሩ።',
    },
};
