/**
 * The clinic queue system guide, in both languages. Written for the words clinic
 * owners search: "clinic queue system Ethiopia", "patient number calling TV",
 * "የክሊኒክ ወረፋ". The build script renders the same text into the static page,
 * so crawlers that run little JavaScript still read all of it.
 *
 * Prices are written out for that reason; keep them in step with
 * src/config/pricing.ts.
 */

export interface GuideSection {
    heading: string;
    paragraphs?: string[];
    /** A real sequence, shown numbered */
    steps?: { title: string; body: string }[];
    bullets?: string[];
}

export interface GuideCopy {
    metaTitle: string;
    metaDescription: string;
    title: string;
    intro: string;
    sections: GuideSection[];
    pricingLink: string;
    closeTitle: string;
}

export const GUIDE_PATH = '/clinic-queue-system';

export const GUIDE_COPY: Record<'en' | 'am', GuideCopy> = {
    en: {
        metaTitle: 'Clinic Queue System in Ethiopia | Patient Number Calling on TV | Teraye',
        metaDescription: 'How a clinic queue system works in an Ethiopian clinic: reception gives a number, the TV calls it out in Amharic, and patients wait seated. What you need and what it costs.',
        title: 'Clinic queue system for Ethiopian clinics',
        intro: 'In many Ethiopian clinics the morning starts with a crowd at the card room door and staff calling names over it. A queue system gives each patient a number and lets a TV call that number when the room is ready. This page explains how it works in a clinic, what you need, and what it costs with Teraye.',
        sections: [
            {
                heading: 'What a clinic queue system does',
                paragraphs: [
                    'A patient gets a number when they register at reception, then sits down. The number and their place in the queue are on the waiting-room TV, so nobody has to ask whether it is their turn.',
                    'When the doctor is ready for the next patient, they press Next. The TV shows the number and the room and says it out loud in Amharic. Staff no longer call names, and people stop gathering at the door.',
                ],
            },
            {
                heading: 'How patient number calling on a TV works',
                steps: [
                    { title: 'Reception gives a number', body: 'On the reception phone or computer, with the patient’s name and card number. A patient without a phone gets a number too.' },
                    { title: 'The TV shows the queue', body: 'The waiting numbers for every room are on one TV for the whole clinic.' },
                    { title: 'The doctor presses Next', body: 'The TV shows the number and the room and calls it in a recorded Amharic voice, for example “ቁጥር አስራ ሁለት ወደ ክፍል ሁለት ይግቡ”.' },
                    { title: 'The patient keeps the same number', body: 'From the card room to the doctor, or from the doctor to the lab and back, the number stays the same and the next room sees the card number.' },
                ],
            },
            {
                heading: 'What you need',
                bullets: [
                    'A TV in the waiting room. A smart TV with a web browser works as it is. Any other TV or monitor works with an Android TV stick in its HDMI port.',
                    'Internet at the TV and at reception. Wi-Fi or a mobile data hotspot is enough.',
                    'The phone or computer already at reception. Teraye opens in the browser, so there is nothing to install.',
                ],
            },
            {
                heading: 'Built around the card room',
                paragraphs: [
                    'Patients start at the card room and are sent on to the right doctor. Elderly, pregnant and urgent patients can be moved to the front. Each room sees the patient’s card number, so the file is ready before they walk in.',
                    'At the end of the day you see how many patients each room saw and how long they waited on average.',
                ],
            },
            {
                heading: 'Patients without a phone, and booking ahead',
                paragraphs: [
                    'Patients do not need a phone. Reception gives anyone a number. Patients who have a phone can follow their turn and get an SMS.',
                    'You can also let patients book from home, for the services you choose. Each one has a daily limit, so walk-ins always have room.',
                ],
            },
            {
                heading: 'What it costs',
                paragraphs: [
                    'Clinic is 2,500 birr a month for one clinic seeing up to about 80 patients a day. Clinic Plus is 4,500 birr and adds the “your turn is near” SMS. Multi-Branch is 6,500 birr for two branches under one login.',
                    'Plans are paid 3 months upfront, with 10% off for 6 months and 15% off for 12. Patients never pay to use Teraye.',
                ],
            },
            {
                heading: 'How to start',
                paragraphs: [
                    'It takes one visit. We set up your rooms and the TV the same day and stay for the first morning. You can start with the card room or one doctor’s room and add rooms later.',
                ],
            },
        ],
        pricingLink: 'Compare plans in full',
        closeTitle: 'Register your clinic, or ask us to visit',
    },
    am: {
        metaTitle: 'የክሊኒክ ወረፋ ሥርዓት በኢትዮጵያ | ቁጥር በቴሌቪዥን የሚጠራ | ተራዬ',
        metaDescription: 'የክሊኒክ ወረፋ ሥርዓት እንዴት እንደሚሰራ፦ መቀበያው ቁጥር ይሰጣል፣ ቴሌቪዥኑ ቁጥሩን በአማርኛ ጮክ ብሎ ይጠራል፣ ታካሚዎች ተቀምጠው ይጠብቃሉ። ምን እንደሚያስፈልግና ዋጋው።',
        title: 'ለኢትዮጵያ ክሊኒኮች የወረፋ ሥርዓት',
        intro: 'በብዙ የኢትዮጵያ ክሊኒኮች ጠዋት የሚጀምረው በካርድ ክፍሉ በር ላይ በተሰበሰበ ሰው ነው፤ ሠራተኞችም በግርግሩ መካከል ስም ይጠራሉ። የወረፋ ሥርዓት ለእያንዳንዱ ታካሚ ቁጥር ይሰጣል፤ ክፍሉ ሲዘጋጅ ቴሌቪዥኑ ቁጥሩን ይጠራል። ይህ ገጽ የክሊኒክ ወረፋ በተራዬ እንዴት እንደሚሰራ፣ ምን እንደሚያስፈልግና ምን ያህል እንደሚያስከፍል ያብራራል።',
        sections: [
            {
                heading: 'የክሊኒክ ወረፋ ሥርዓት ምን ይሰራል',
                paragraphs: [
                    'ታካሚው መቀበያ ላይ ሲመዘገብ ቁጥር ያገኛል፤ ከዚያ ተቀምጦ ይጠብቃል። ቁጥሩና በወረፋው ያለበት ቦታ በመጠበቂያው ቴሌቪዥን ላይ ይታያል፤ ስለዚህ «ተራዬ ደረሰ?» ብሎ መጠየቅ አያስፈልገውም።',
                    'ሐኪሙ ቀጣዩን ታካሚ ሲፈልግ «ቀጣይ» ይጫናል። ቴሌቪዥኑ ቁጥሩንና ክፍሉን ያሳያል፤ በአማርኛም ጮክ ብሎ ይጠራል። ሠራተኞች ስም መጥራት አያስፈልጋቸውም፤ በሩ ላይም ሰው አይሰበሰብም።',
                ],
            },
            {
                heading: 'ቁጥር በቴሌቪዥን እንዴት ይጠራል',
                steps: [
                    { title: 'መቀበያው ቁጥር ይሰጣል', body: 'ከመቀበያው ስልክ ወይም ኮምፒውተር፣ ከታካሚው ስምና የካርድ ቁጥር ጋር። ስልክ የሌለው ታካሚም ቁጥር ያገኛል።' },
                    { title: 'ቴሌቪዥኑ ወረፋውን ያሳያል', body: 'የሁሉም ክፍሎች ተጠባቂ ቁጥሮች ለክሊኒኩ በሙሉ በአንድ ቴሌቪዥን ላይ ይታያሉ።' },
                    { title: 'ሐኪሙ «ቀጣይ» ይጫናል', body: 'ቴሌቪዥኑ ቁጥሩንና ክፍሉን ያሳያል፤ በተቀዳ የአማርኛ ድምፅም «ቁጥር አስራ ሁለት ወደ ክፍል ሁለት ይግቡ» ብሎ ይጠራል።' },
                    { title: 'ታካሚው ቁጥሩን አይቀይርም', body: 'ከካርድ ክፍል ወደ ሐኪም፣ ከሐኪም ወደ ላቦራቶሪ እና ተመልሶ ቁጥሩ አንድ ነው፤ ቀጣዩ ክፍልም የካርድ ቁጥሩን ያያል።' },
                ],
            },
            {
                heading: 'ምን ያስፈልጋል',
                bullets: [
                    'በመጠበቂያው ክፍል አንድ ቴሌቪዥን። ብራውዘር ያለው ስማርት ቴሌቪዥን እንዳለ ይሰራል። ሌላ ማንኛውም ቴሌቪዥን ወይም ሞኒተር በHDMI የሚሰካ የAndroid ቲቪ ስቲክ ይጠቀማል።',
                    'በቴሌቪዥኑና በመቀበያው ኢንተርኔት። Wi-Fi ወይም የሞባይል ዳታ ሆትስፖት ይበቃል።',
                    'መቀበያው ላይ ያለው ስልክ ወይም ኮምፒውተር። ተራዬ በብራውዘር ይከፈታል፤ የሚጫን ነገር የለም።',
                ],
            },
            {
                heading: 'በካርድ ክፍል ዙሪያ የተሰራ',
                paragraphs: [
                    'ታካሚዎች ከካርድ ክፍል ጀምረው ወደ ትክክለኛው ሐኪም ይላካሉ። አረጋውያንን፣ እርጉዞችንና አስቸኳይ ታካሚዎችን ወደ ወረፋው ፊት ማምጣት ይቻላል። እያንዳንዱ ክፍል የታካሚውን የካርድ ቁጥር ያያል፤ ታካሚው ከመግባቱ በፊት ፋይሉ ይዘጋጃል።',
                    'በቀኑ መጨረሻ እያንዳንዱ ክፍል ስንት ታካሚ እንዳየና ታካሚዎች በአማካይ ምን ያህል እንደጠበቁ ያያሉ።',
                ],
            },
            {
                heading: 'ስልክ የሌላቸው ታካሚዎች እና ቀድሞ ቀጠሮ',
                paragraphs: [
                    'ታካሚዎች ስልክ አያስፈልጋቸውም። መቀበያው ለማንም ሰው ቁጥር ይሰጣል። ስልክ ያላቸው ተራቸውን መከታተልና SMS ማግኘት ይችላሉ።',
                    'ለመረጧቸው አገልግሎቶች ታካሚዎች ከቤት ቀጠሮ እንዲይዙም መፍቀድ ይችላሉ። እያንዳንዱ የቀን ገደብ አለው፤ ስለዚህ በእግር ለሚመጡ ሁሌም ቦታ አለ።',
                ],
            },
            {
                heading: 'ዋጋው',
                paragraphs: [
                    'ክሊኒክ ጥቅል በቀን እስከ 80 ገደማ ታካሚዎች ላለው አንድ ክሊኒክ በወር 2,500 ብር ነው። ክሊኒክ ፕላስ 4,500 ብር ሲሆን «ተራዎ ቀርቧል» SMS ይጨምራል። ባለብዙ ቅርንጫፍ ለሁለት ቅርንጫፎች በአንድ መግቢያ 6,500 ብር ነው።',
                    'ቢያንስ ለ3 ወር አስቀድሞ ይከፈላል፤ ለ6 ወር 10%፣ ለ12 ወር 15% ቅናሽ። ታካሚዎች ተራዬን ለመጠቀም አይከፍሉም።',
                ],
            },
            {
                heading: 'እንዴት ይጀመራል',
                paragraphs: [
                    'አንድ ጉብኝት ይበቃል። ክፍሎችዎንና ቴሌቪዥኑን በዚያው ቀን እናዘጋጃለን፤ የመጀመሪያውን ጠዋትም አብረን እንቆያለን። በካርድ ክፍሉ ወይም በአንድ የሐኪም ክፍል ጀምረው ሌሎች ክፍሎችን በኋላ መጨመር ይችላሉ።',
                ],
            },
        ],
        pricingLink: 'እቅዶቹን በዝርዝር ያወዳድሩ',
        closeTitle: 'ክሊኒክዎን ይመዝግቡ፣ ወይም እንድንመጣ ይጠይቁን',
    },
};
