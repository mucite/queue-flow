/*
 * The privacy policy and terms of use, in English and Amharic.
 *
 * Every statement here describes what the code actually does — retention
 * periods are those of the cleanup job and the TTL indexes in the API, and the
 * processors are the ones the API and the site call. Change the code and this
 * file together. Not legal advice: have a lawyer review before relying on it.
 */

export type LegalBlock = { heading: string; paragraphs?: string[]; bullets?: string[] };
export type LegalDoc = { title: string; description: string; updated: string; intro: string; sections: LegalBlock[] };
export type LegalKind = 'privacy' | 'terms';

const UPDATED_EN = 'Last updated: 22 October 2026 (Tikimt 12, 2019 E.C.)';
const UPDATED_AM = 'መጨረሻ የተሻሻለው፦ ጥቅምት 12 ቀን 2019 ዓ.ም.';

export const LEGAL: Record<LegalKind, Record<'en' | 'am', LegalDoc>> = {
    privacy: {
        en: {
            title: 'Privacy Policy',
            description: 'How Teraye collects, uses, shares and protects your personal information when you book appointments and join queues.',
            updated: UPDATED_EN,
            intro: 'Teraye (ተራዬ) is an appointment and queue service operated by Easymaz in Addis Ababa, Ethiopia. This policy explains what personal information we collect when you use teraye.com, our Telegram bot or a business\'s Teraye screen, and what we do with it.',
            sections: [
                {
                    heading: '1. Who is responsible',
                    paragraphs: [
                        'Easymaz, Addis Ababa, Ethiopia, is responsible for your information on Teraye. The business you book with (for example a clinic) also uses the information about your visit to serve you, and is responsible for how its own staff use it.',
                        'Contact: info@easymaz.app · Telegram @easymaz',
                    ],
                },
                {
                    heading: '2. What we collect',
                    bullets: [
                        'Your account: first, father\'s and grandfather\'s name, phone number, password (stored only in scrambled, hashed form), preferred language, and your Telegram chat if you choose to link it.',
                        'Your bookings: the business and service, date and time, ticket number and status (waiting, called, served, missed or cancelled).',
                        'What the business records to serve you: its card or record number for you, the patient\'s name when someone books for a family member, and a priority category (elderly, pregnant, disability or emergency) when staff give one.',
                        'ID details, only when a business requires them for a service: the ID type, its number and the name on it.',
                        'Technical information: IP address, browser and device details, and activity and security logs. Visitor statistics are collected without cookies.',
                        'For businesses: business details, staff accounts, and subscription and payment records. Payments are made through Chapa; we do not see or store card or bank details.',
                    ],
                },
                {
                    heading: '3. Health-related information',
                    paragraphs: [
                        'Booking with a clinic, a priority category such as pregnancy or disability, and a clinic card number can reveal something about your health. We collect only what is needed to serve you in the right order, and only the business you booked with, its staff and our support team can see it. We never use it for advertising.',
                    ],
                },
                {
                    heading: '4. Why we use it',
                    bullets: [
                        'To make and manage your bookings and your place in the queue.',
                        'To send booking confirmations, reminders and "your turn is near" messages by SMS or Telegram.',
                        'To let the business call you, send you on to another service and keep your record.',
                        'To prevent abuse: bot checks, ID checks where a business asks for them, and a business\'s no-show rules.',
                        'To keep the service secure and working, and to improve it using statistics that do not identify you.',
                        'To bill businesses for their subscription.',
                    ],
                    paragraphs: ['We do not sell your information and do not use it for advertising.'],
                },
                {
                    heading: '5. Who we share it with',
                    bullets: [
                        'The business you book with, and its staff.',
                        'Companies that run parts of the service for us, only for that purpose: AfroMessage (SMS), Telegram (messages, if you link it), Cloudflare (bot checks), Vercel (website hosting and cookie-free statistics), DigitalOcean (application servers), MongoDB Atlas (database) and Chapa (business subscription payments).',
                        'Authorities, only when Ethiopian law requires it.',
                    ],
                },
                {
                    heading: '6. Where it is stored',
                    paragraphs: [
                        'Our servers are outside Ethiopia; the application servers are in Frankfurt, Germany. Information is sent to them over encrypted connections (HTTPS).',
                    ],
                },
                {
                    heading: '7. How long we keep it',
                    bullets: [
                        'Cancelled appointments: 30 days.',
                        'Completed and missed appointments: 90 days.',
                        'Activity logs: 90 days. Security logs: 180 days.',
                        'No-show records: as long as the business\'s no-show rule needs them.',
                        'Your account: until you ask us to delete it, or the business\'s account is closed for business data.',
                    ],
                },
                {
                    heading: '8. Your rights',
                    paragraphs: [
                        'You can ask to see the information we hold about you, correct it, delete your account, object to a use of it, or withdraw consent you gave. Write to info@easymaz.app or message @easymaz on Telegram from the phone number on your account; we answer within 30 days. Deleting your account removes your bookings from our service; a business may keep its own records where the law allows.',
                        'You may also complain to the authority responsible for personal data protection under Ethiopia\'s Personal Data Protection Proclamation No. 1321/2024.',
                    ],
                },
                {
                    heading: '9. Security',
                    paragraphs: [
                        'All traffic is encrypted, passwords are stored hashed, staff only see the queues of their own business, and business accounts can use two-step sign-in. No system is perfectly secure; if a breach affects you, we will tell you and the authority as the law requires.',
                    ],
                },
                {
                    heading: '10. Children',
                    paragraphs: [
                        'Accounts are for adults. A parent or guardian may book on their own account for a child, using the child\'s name as the patient.',
                    ],
                },
                {
                    heading: '11. Cookies and storage on your device',
                    paragraphs: [
                        'We use one sign-in cookie to keep you signed in, and store your language and an unfinished booking in your browser. We use no advertising or tracking cookies.',
                    ],
                },
                {
                    heading: '12. Changes',
                    paragraphs: [
                        'If we change this policy we update the date above, and tell you on the site or by message before a significant change applies.',
                    ],
                },
            ],
        },
        am: {
            title: 'የግላዊነት ፖሊሲ',
            description: 'ቀጠሮ ሲያስይዙና ወረፋ ሲይዙ ተራዬ የግል መረጃዎን እንዴት እንደሚሰበስብ፣ እንደሚጠቀም፣ እንደሚያጋራና እንደሚጠብቅ።',
            updated: UPDATED_AM,
            intro: 'ተራዬ (Teraye) በኢትዮጵያ፣ አዲስ አበባ የሚገኘው ኢዚማዝ (Easymaz) የሚያንቀሳቅሰው የቀጠሮና የወረፋ አገልግሎት ነው። ይህ ፖሊሲ teraye.comን፣ የቴሌግራም ቦታችንን ወይም የአንድ ድርጅት የተራዬ ማሳያን ሲጠቀሙ ምን የግል መረጃ እንደምንሰበስብና ምን እንደምናደርግበት ያብራራል።',
            sections: [
                {
                    heading: '1. ኃላፊነቱ የማን ነው',
                    paragraphs: [
                        'በተራዬ ላይ ላለው መረጃዎ ኃላፊው ኢዚማዝ (Easymaz)፣ አዲስ አበባ፣ ኢትዮጵያ ነው። ቀጠሮ የያዙበት ድርጅት (ለምሳሌ ክሊኒክ) እርስዎን ለማገልገል የጉብኝትዎን መረጃ ይጠቀማል፤ ሰራተኞቹ እንዴት እንደሚጠቀሙበትም ኃላፊነቱ የድርጅቱ ነው።',
                        'አድራሻ፦ info@easymaz.app · ቴሌግራም @easymaz',
                    ],
                },
                {
                    heading: '2. የምንሰበስበው መረጃ',
                    bullets: [
                        'መለያዎ፦ ስም፣ የአባት ስምና የአያት ስም፣ ስልክ ቁጥር፣ የይለፍ ቃል (በተመሰጠረ/hashed መልክ ብቻ የሚቀመጥ)፣ የሚመርጡት ቋንቋ፣ እና ቢያገናኙት የቴሌግራም መለያዎ።',
                        'ቀጠሮዎችዎ፦ ድርጅቱና አገልግሎቱ፣ ቀንና ሰዓት፣ የተራ ቁጥርና ሁኔታው (በመጠባበቅ ላይ፣ የተጠራ፣ የተስተናገደ፣ ያልመጣ ወይም የተሰረዘ)።',
                        'ድርጅቱ እርስዎን ለማገልገል የሚመዘግበው፦ የካርድ ወይም የመዝገብ ቁጥርዎ፣ ለቤተሰብ አባል ቀጠሮ ሲያዝ የታካሚው ስም፣ እና ሰራተኞች ሲሰጡ የቅድሚያ ምድብ (አረጋዊ፣ ነፍሰ ጡር፣ አካል ጉዳተኛ ወይም ድንገተኛ)።',
                        'መታወቂያ፦ አንድ ድርጅት ለአገልግሎቱ ሲጠይቅ ብቻ፣ የመታወቂያው ዓይነት፣ ቁጥሩና በላዩ ያለው ስም።',
                        'ቴክኒካዊ መረጃ፦ የአይፒ አድራሻ፣ የብራውዘርና የመሣሪያ መረጃ፣ እና የእንቅስቃሴና የደህንነት መዝገቦች። የጎብኚዎች ስታቲስቲክስ ያለ ኩኪ ይሰበሰባል።',
                        'ለድርጅቶች፦ የድርጅቱ መረጃ፣ የሰራተኞች መለያዎች፣ የምዝገባና የክፍያ መዝገቦች። ክፍያዎች በቻፓ (Chapa) ይፈጸማሉ፤ የካርድ ወይም የባንክ መረጃ አናይም፣ አናስቀምጥም።',
                    ],
                },
                {
                    heading: '3. ከጤና ጋር የተያያዘ መረጃ',
                    paragraphs: [
                        'በክሊኒክ ቀጠሮ መያዝ፣ እንደ እርግዝና ወይም አካል ጉዳት ያለ የቅድሚያ ምድብ፣ እና የክሊኒክ ካርድ ቁጥር ስለ ጤናዎ የሆነ ነገር ሊያሳዩ ይችላሉ። እርስዎን በትክክለኛው ቅደም ተከተል ለማገልገል የሚያስፈልገውን ብቻ እንሰበስባለን፤ ማየት የሚችሉትም ቀጠሮ የያዙበት ድርጅት፣ ሰራተኞቹና የኛ የድጋፍ ቡድን ብቻ ናቸው። ለማስታወቂያ ፈጽሞ አንጠቀምበትም።',
                    ],
                },
                {
                    heading: '4. ለምን እንጠቀምበታለን',
                    bullets: [
                        'ቀጠሮዎችዎንና በወረፋው ያለዎትን ቦታ ለማስተዳደር።',
                        'የቀጠሮ ማረጋገጫ፣ ማስታወሻና "ተራዎ ደርሷል" መልዕክቶችን በኤስኤምኤስ ወይም በቴሌግራም ለመላክ።',
                        'ድርጅቱ እርስዎን እንዲጠራ፣ ወደ ሌላ አገልግሎት እንዲያስተላልፍና መዝገብዎን እንዲይዝ።',
                        'አላግባብ መጠቀምን ለመከላከል፦ የቦት ፍተሻ፣ ድርጅት ሲጠይቅ የመታወቂያ ፍተሻ፣ እና የድርጅቱ ያለመምጣት ደንቦች።',
                        'አገልግሎቱ ደህንነቱ ተጠብቆ እንዲሰራና እርስዎን በማይለዩ ስታቲስቲክሶች ለማሻሻል።',
                        'ድርጅቶችን ለምዝገባቸው ለማስከፈል።',
                    ],
                    paragraphs: ['መረጃዎን አንሸጥም፤ ለማስታወቂያም አንጠቀምበትም።'],
                },
                {
                    heading: '5. ከማን ጋር እናጋራዋለን',
                    bullets: [
                        'ቀጠሮ ከያዙበት ድርጅትና ከሰራተኞቹ ጋር።',
                        'የአገልግሎቱን ክፍሎች ለኛ ከሚያንቀሳቅሱ ኩባንያዎች ጋር፣ ለዚያ ዓላማ ብቻ፦ አፍሮሜሴጅ (ኤስኤምኤስ)፣ ቴሌግራም (ቢያገናኙት መልዕክቶች)፣ ክላውድፍሌር (የቦት ፍተሻ)፣ ቨርሰል (የድረ-ገጽ ማስተናገጃና ያለ ኩኪ ስታቲስቲክስ)፣ ዲጂታልኦሽን (የመተግበሪያ ሰርቨሮች)፣ ሞንጎዲቢ አትላስ (የመረጃ ቋት) እና ቻፓ (የድርጅቶች የምዝገባ ክፍያ)።',
                        'ከባለሥልጣናት ጋር፣ የኢትዮጵያ ሕግ ሲያስገድድ ብቻ።',
                    ],
                },
                {
                    heading: '6. የት ይቀመጣል',
                    paragraphs: [
                        'ሰርቨሮቻችን ከኢትዮጵያ ውጭ ናቸው፤ የመተግበሪያ ሰርቨሮቹ በፍራንክፈርት፣ ጀርመን ይገኛሉ። መረጃው በተመሰጠረ ግንኙነት (HTTPS) ይላካል።',
                    ],
                },
                {
                    heading: '7. ለምን ያህል ጊዜ እናስቀምጠዋለን',
                    bullets: [
                        'የተሰረዙ ቀጠሮዎች፦ 30 ቀናት።',
                        'የተጠናቀቁና ያልተገኘባቸው ቀጠሮዎች፦ 90 ቀናት።',
                        'የእንቅስቃሴ መዝገቦች፦ 90 ቀናት። የደህንነት መዝገቦች፦ 180 ቀናት።',
                        'ያለመምጣት መዝገቦች፦ የድርጅቱ ያለመምጣት ደንብ እስከሚያስፈልጋቸው ድረስ።',
                        'መለያዎ፦ እንድንሰርዘው እስኪጠይቁ ድረስ፤ የድርጅት መረጃ ደግሞ የድርጅቱ መለያ እስኪዘጋ ድረስ።',
                    ],
                },
                {
                    heading: '8. መብቶችዎ',
                    paragraphs: [
                        'ስለ እርስዎ የያዝነውን መረጃ ለማየት፣ ለማስተካከል፣ መለያዎን ለማሰረዝ፣ በአንድ አጠቃቀም ላይ ለመቃወም ወይም የሰጡትን ፈቃድ ለመሰረዝ መጠየቅ ይችላሉ። በመለያዎ ላይ ካለው ስልክ ቁጥር ወደ info@easymaz.app ይጻፉ ወይም በቴሌግራም @easymaz ላይ መልዕክት ይላኩ፤ በ30 ቀናት ውስጥ እንመልሳለን። መለያዎን መሰረዝ ቀጠሮዎችዎን ከአገልግሎታችን ያስወግዳል፤ ድርጅቱ ግን ሕግ በሚፈቅደው መሠረት የራሱን መዝገብ ሊይዝ ይችላል።',
                        'እንዲሁም በኢትዮጵያ የግል መረጃ ጥበቃ አዋጅ ቁጥር 1321/2016 መሠረት ለግል መረጃ ጥበቃ ኃላፊ ለሆነው ባለሥልጣን ቅሬታ ማቅረብ ይችላሉ።',
                    ],
                },
                {
                    heading: '9. ደህንነት',
                    paragraphs: [
                        'ሁሉም ግንኙነት የተመሰጠረ ነው፣ የይለፍ ቃሎች በተመሰጠረ መልክ ይቀመጣሉ፣ ሰራተኞች የሚያዩት የራሳቸውን ድርጅት ወረፋ ብቻ ነው፣ የድርጅት መለያዎችም ባለሁለት ደረጃ መግቢያ መጠቀም ይችላሉ። ፍጹም ደህንነቱ የተጠበቀ ስርዓት የለም፤ እርስዎን የሚነካ የመረጃ ጥሰት ቢከሰት ሕጉ በሚጠይቀው መሠረት ለእርስዎና ለባለሥልጣኑ እናሳውቃለን።',
                    ],
                },
                {
                    heading: '10. ልጆች',
                    paragraphs: [
                        'መለያዎች ለአዋቂዎች ናቸው። ወላጅ ወይም አሳዳጊ በራሱ መለያ የልጁን ስም እንደ ታካሚ በመጠቀም ለልጅ ቀጠሮ ማስያዝ ይችላል።',
                    ],
                },
                {
                    heading: '11. ኩኪዎችና በመሣሪያዎ ላይ የሚቀመጥ መረጃ',
                    paragraphs: [
                        'እንደገቡ ለማቆየት አንድ የመግቢያ ኩኪ እንጠቀማለን፤ ቋንቋዎንና ያልጨረሱትን ቀጠሮ በብራውዘርዎ ውስጥ እናስቀምጣለን። የማስታወቂያ ወይም የመከታተያ ኩኪዎችን አንጠቀምም።',
                    ],
                },
                {
                    heading: '12. ለውጦች',
                    paragraphs: [
                        'ይህን ፖሊሲ ብንቀይር ከላይ ያለውን ቀን እናሻሽላለን፤ ጉልህ ለውጥ ከመተግበሩ በፊትም በድረ-ገጹ ወይም በመልዕክት እናሳውቅዎታለን።',
                    ],
                },
            ],
        },
    },
    terms: {
        en: {
            title: 'Terms of Use',
            description: 'The terms for using Teraye to book appointments and join queues, and for businesses that use Teraye.',
            updated: UPDATED_EN,
            intro: 'These terms apply when you use Teraye (teraye.com, the Telegram bot or a business\'s Teraye screen), operated by Easymaz in Addis Ababa, Ethiopia. By creating an account or booking, you agree to them and to our Privacy Policy.',
            sections: [
                {
                    heading: '1. The service',
                    paragraphs: [
                        'Teraye lets you book appointments and take a place in the queue at health facilities in Ethiopia, such as clinics, dental and eye clinics, labs and hospital outpatient departments, and lets those facilities run their queues.',
                        'Booking is free for customers. Businesses pay a subscription as shown on our pricing page.',
                    ],
                },
                {
                    heading: '2. Your account',
                    bullets: [
                        'Give accurate information and keep your password to yourself. You are responsible for what is done with your account.',
                        'One account per person. You may book for a family member with their permission, entering their name as the patient.',
                    ],
                },
                {
                    heading: '3. Bookings and the queue',
                    bullets: [
                        'Times and your place in the queue are estimates. The business decides the order it serves people in, including putting elderly, pregnant, disabled and emergency patients first, and may move or cancel a booking.',
                        'Arrive in time. A business may temporarily stop you booking with it online after repeated no-shows.',
                        'Some services can only be reached through a business\'s reception (for example a clinic\'s doctor, lab or pharmacy); staff send you on there.',
                    ],
                },
                {
                    heading: '4. Not for emergencies, not medical advice',
                    paragraphs: [
                        'Teraye does not provide medical care or advice and is not for emergencies. In an emergency, go to the nearest hospital or call emergency services without waiting for a booking.',
                    ],
                },
                {
                    heading: '5. Fair use',
                    paragraphs: ['Do not make fake bookings, sell or trade places in a queue, use bots or automated tools, use someone else\'s ID number, or try to break or overload the service. We may suspend accounts that do.'],
                },
                {
                    heading: '6. Businesses',
                    bullets: [
                        'You are responsible for your services, your staff and the accuracy of what you publish on Teraye.',
                        'Use customers\' information only to serve them, and follow Ethiopian law on personal data.',
                        'Subscriptions are paid through Chapa for the period you choose and renew as described on the pricing page.',
                    ],
                },
                {
                    heading: '7. Availability and liability',
                    paragraphs: [
                        'We work to keep Teraye running, but it can be interrupted by internet or power problems and by maintenance. As far as Ethiopian law allows, Easymaz is not liable for indirect losses, or for delays or missed appointments caused by such interruptions or by a business.',
                    ],
                },
                {
                    heading: '8. Ending',
                    paragraphs: [
                        'You can stop using Teraye at any time and ask us to delete your account. We may suspend or close an account that breaks these terms.',
                    ],
                },
                {
                    heading: '9. Changes and law',
                    paragraphs: [
                        'We may update these terms; we update the date above and tell you before a significant change applies. These terms are governed by the laws of Ethiopia.',
                        'Contact: info@easymaz.app · Telegram @easymaz',
                    ],
                },
            ],
        },
        am: {
            title: 'የአጠቃቀም ደንቦች',
            description: 'ቀጠሮ ለማስያዝና ወረፋ ለመያዝ ተራዬን ለመጠቀም፣ እንዲሁም ተራዬን ለሚጠቀሙ ድርጅቶች የሚያገለግሉ ደንቦች።',
            updated: UPDATED_AM,
            intro: 'እነዚህ ደንቦች በኢትዮጵያ፣ አዲስ አበባ የሚገኘው ኢዚማዝ (Easymaz) የሚያንቀሳቅሰውን ተራዬን (teraye.com፣ የቴሌግራም ቦታችንን ወይም የአንድ ድርጅት የተራዬ ማሳያን) ሲጠቀሙ ተፈጻሚ ይሆናሉ። መለያ በመክፈት ወይም ቀጠሮ በማስያዝ በእነዚህ ደንቦችና በግላዊነት ፖሊሲያችን ይስማማሉ።',
            sections: [
                {
                    heading: '1. አገልግሎቱ',
                    paragraphs: [
                        'ተራዬ በኢትዮጵያ ውስጥ እንደ ክሊኒክ፣ የጥርስና የዓይን ክሊኒክ፣ ላብራቶሪና የሆስፒታል ተመላላሽ ሕክምና ክፍል ባሉ የጤና ተቋማት ቀጠሮ እንዲያስይዙና በወረፋው ቦታ እንዲይዙ፣ ተቋማቱም ወረፋቸውን እንዲያስተዳድሩ ያስችላል።',
                        'ለደንበኞች ቀጠሮ ማስያዝ ነጻ ነው። ድርጅቶች በዋጋ ገጻችን ላይ እንደተገለጸው የምዝገባ ክፍያ ይከፍላሉ።',
                    ],
                },
                {
                    heading: '2. መለያዎ',
                    bullets: [
                        'ትክክለኛ መረጃ ይስጡ፤ የይለፍ ቃልዎንም ለራስዎ ይያዙ። በመለያዎ ለሚፈጸመው ነገር ኃላፊው እርስዎ ነዎት።',
                        'ለአንድ ሰው አንድ መለያ። ለቤተሰብ አባል በፈቃዱ ስሙን እንደ ታካሚ በማስገባት ቀጠሮ ማስያዝ ይችላሉ።',
                    ],
                },
                {
                    heading: '3. ቀጠሮዎችና ወረፋው',
                    bullets: [
                        'ሰዓቶችና በወረፋው ያለዎት ቦታ ግምቶች ናቸው። ሰዎችን በምን ቅደም ተከተል እንደሚያገለግል የሚወስነው ድርጅቱ ነው፤ ይህም አረጋውያንን፣ ነፍሰ ጡሮችን፣ አካል ጉዳተኞችንና ድንገተኛ ታካሚዎችን ማስቀደምን ያካትታል፤ ቀጠሮን ሊያዛውር ወይም ሊሰርዝም ይችላል።',
                        'በሰዓቱ ይድረሱ። ተደጋጋሚ ያለመምጣት ሲኖር ድርጅቱ ለጊዜው በኦንላይን ቀጠሮ እንዳያስይዙ ሊያግድ ይችላል።',
                        'አንዳንድ አገልግሎቶች የሚደረሱት በድርጅቱ መቀበያ በኩል ብቻ ነው (ለምሳሌ የክሊኒክ ሐኪም፣ ላብራቶሪ ወይም ፋርማሲ)፤ ሰራተኞች ወደዚያ ያስተላልፉዎታል።',
                    ],
                },
                {
                    heading: '4. ለድንገተኛ አደጋ አይደለም፤ የሕክምና ምክር አይደለም',
                    paragraphs: [
                        'ተራዬ የሕክምና አገልግሎት ወይም ምክር አይሰጥም፤ ለድንገተኛ አደጋም አይደለም። ድንገተኛ አደጋ ሲያጋጥም ቀጠሮ ሳይጠብቁ በአቅራቢያዎ ወዳለ ሆስፒታል ይሂዱ ወይም ለአደጋ ጊዜ አገልግሎት ይደውሉ።',
                    ],
                },
                {
                    heading: '5. ተገቢ አጠቃቀም',
                    paragraphs: ['የሐሰት ቀጠሮ አያስይዙ፣ በወረፋ ያለ ቦታን አይሽጡ ወይም አይለውጡ፣ ቦቶችን ወይም አውቶማቲክ መሣሪያዎችን አይጠቀሙ፣ የሌላ ሰውን የመታወቂያ ቁጥር አይጠቀሙ፣ አገልግሎቱን ለማበላሸት ወይም ከአቅም በላይ ለመጫን አይሞክሩ። ይህን የሚያደርጉ መለያዎችን ልናግድ እንችላለን።'],
                },
                {
                    heading: '6. ድርጅቶች',
                    bullets: [
                        'ለአገልግሎቶችዎ፣ ለሰራተኞችዎና በተራዬ ላይ ለሚያወጡት መረጃ ትክክለኛነት ኃላፊው እርስዎ ነዎት።',
                        'የደንበኞችን መረጃ እነሱን ለማገልገል ብቻ ይጠቀሙ፤ የኢትዮጵያን የግል መረጃ ሕግም ያክብሩ።',
                        'ምዝገባዎች ለመረጡት ጊዜ በቻፓ ይከፈላሉ፤ በዋጋ ገጹ ላይ እንደተገለጸው ይታደሳሉ።',
                    ],
                },
                {
                    heading: '7. አገልግሎት መገኘትና ተጠያቂነት',
                    paragraphs: [
                        'ተራዬ እንዲሰራ እንተጋለን፤ ሆኖም በኢንተርኔት ወይም በኤሌክትሪክ ችግርና በጥገና ሊቋረጥ ይችላል። የኢትዮጵያ ሕግ በሚፈቅደው መጠን፣ ኢዚማዝ ለተዘዋዋሪ ኪሳራዎች፣ ወይም በእንዲህ ያሉ መቋረጦች ወይም በድርጅት ምክንያት ለሚፈጠሩ መዘግየቶችና ላመለጡ ቀጠሮዎች ተጠያቂ አይሆንም።',
                    ],
                },
                {
                    heading: '8. ማቋረጥ',
                    paragraphs: [
                        'ተራዬን መጠቀም በማንኛውም ጊዜ ማቆምና መለያዎ እንዲሰረዝ መጠየቅ ይችላሉ። እነዚህን ደንቦች የሚጥስ መለያን ልናግድ ወይም ልንዘጋ እንችላለን።',
                    ],
                },
                {
                    heading: '9. ለውጦችና ሕግ',
                    paragraphs: [
                        'እነዚህን ደንቦች ልናሻሽል እንችላለን፤ ከላይ ያለውን ቀን እናሻሽላለን፣ ጉልህ ለውጥ ከመተግበሩ በፊትም እናሳውቅዎታለን። እነዚህ ደንቦች በኢትዮጵያ ሕጎች ይመራሉ።',
                        'አድራሻ፦ info@easymaz.app · ቴሌግራም @easymaz',
                    ],
                },
            ],
        },
    },
};
