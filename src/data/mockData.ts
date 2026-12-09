import {
  AnnouncementItem,
  GalleryEventItem,
  FacilityItem,
  CommitteePerson,
  ZikrItem,
  MadrasahInfo,
  DonationOfficeInfo,
  MosqueEventItem,
} from '../types';

export const MOSQUE_INFO = {
  nameEn: 'Jamia Masjid Usman-e-Ghani (R.A)',
  nameUr: 'جامع مسجد عثمانِ غنی رضی اللہ عنہ',
  titleUr: 'مرکزی جامع مسجد عثمانِ غنی (رضی اللہ عنہ)',
  addressEn: 'ST-11, Sector 5-A/1, North Karachi, Karachi, Sindh, Pakistan',
  addressUr: 'ایس ٹی 11، سیکٹر 5-اے/1، نارتھ کراچی، کراچی، سندھ، پاکستان',
  landmarkEn: 'Near 4-K Chowrangi & Power House, Sector 5-A/1',
  landmarkUr: 'قریب 4-کے چورنگی و پاور ہاؤس، سیکٹر 5-اے/1',
  phone: '0323 2456480',
  whatsapp: '03233469424',
  whatsappDisplay: '0323-3469424',
  donationPhone: '0323 2456480',
  donationPhoneDisplay: '0323-2456480',
  donationWhatsapp: '03232456480',
  donationWhatsappDisplay: '0323 2456480',
  email: 'info@masjid-usman-e-ghani.pk',
  establishedYear: '1988',
  capacity: '3,500+ Namazis',
  supervisionUr: 'زیرِ نگرانی: جماعتِ اسلامی کراچی',
  supervisionEn: 'Under the Supervision of Jamaat-e-Islami Karachi',
  organizationUr: 'جماعتِ اسلامی کراچی',
  organizationEn: 'Jamaat-e-Islami Karachi',
  jurisdiction: 'Hanafi (زیرِ نگرانی: جماعتِ اسلامی کراچی)',
};

export const ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-1',
    titleEn: 'Friday Khutbah & Special Dars by Maulana Younus Mansori',
    titleUr: 'خطبہ جمعۃ المبارک و خصوصی درس از مولانا یونس منصوری',
    category: 'juma',
    date: '2026-11-13',
    hijriDate: '3 Jumada al-Thani 1448 AH',
    important: true,
    time: 'Bayan 01:10 PM | 2nd Azan 01:40 PM | Jamaat 01:50 PM',
    speakerEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
    speakerUr: 'حضرت مولانا یونس منصوری صاحب (خطیب جامع مسجد عثمان غنی)',
    badgeEn: 'This Friday',
    badgeUr: 'اس جمعہ',
    contentEn:
      'This Friday’s Bayan will cover the virtues and life of Hazrat Usman-e-Ghani (R.A) and guidelines on financial integrity and charitable community support in contemporary times. Led by our Khateeb Maulana Younus Mansori, followed by prayer led by Imam Maulana Hidayatullah. All brothers from North Karachi are warmly welcomed to attend early.',
    contentUr:
      'اس جمعۃ المبارک کے موقع پر خلیفہ سوم حضرت سیدنا عثمانِ غنی رضی اللہ عنہ کی سخاوت، حیاء اور موجودہ معاشی حالات میں حقوق العباد کے موضوع پر خطیب مسجد حضرت مولانا یونس منصوری کا خصوصی بیان ہوگا۔ تمام اہل علاقہ سے قبل از وقت تشریف لانے کی گزارش ہے۔',
  },
  {
    id: 'ann-2',
    titleEn: 'Daily Dars-e-Quran & Tafseer Session After Fajr',
    titleUr: 'روزانہ بعد نمازِ فجر درسِ قرآن کریم و فہمِ دین',
    category: 'juma',
    date: '2026-11-12',
    hijriDate: '2 Jumada al-Thani 1448 AH',
    important: true,
    time: 'Daily After Fajr Prayer',
    badgeEn: 'Daily Dars',
    badgeUr: 'روزانہ درس',
    contentEn:
      'Daily morning Dars-e-Quran and Tafseer session held after Fajr prayer in the main prayer hall by respected scholars. All worshippers and neighborhood residents are warmly invited to attend.',
    contentUr:
      'جامع مسجد عثمان غنی میں روزانہ بعد نمازِ فجر مرکزی ہال میں درسِ قرآن مجید اور احادیثِ مبارکہ کا سلسلہ جاری رہتا ہے۔ تمام نمازی حضرات اور اہل محلہ سے شرکت کی گزارش ہے۔',
  },
  {
    id: 'ann-3',
    titleEn: 'Installation of 10 KV Solar Power Backup System (16 Plates)',
    titleUr: 'الحمدللہ! 10 کے وی سولر پاور سسٹم (16 پلیٹس) کی تنصیب',
    category: 'construction',
    date: '2026-11-11',
    hijriDate: '1 Jumada al-Thani 1448 AH',
    badgeEn: 'Masjid Project',
    badgeUr: 'مسجد منصوبہ',
    contentEn:
      'By the grace of Allah and generous donations from the community, the 10 KV hybrid solar power setup with 16 solar plates is now fully operational, ensuring continuous fans, lighting, and water pumps during load shedding.',
    contentUr:
      'اہل محلہ اور مخیر حضرات کے تعاون سے مسجد کا 10 KV جدید سولر سسٹم مع 16 سولر پلیٹس مکمل ہو چکا ہے۔ جس کی بدولت تمام نمازوں میں بلاتعطل پنکھے، لائٹس اور واٹر پمپس فعال رہتے ہیں۔ جزاکم اللہ خیرا۔',
  },
  {
    id: 'ann-4',
    titleEn: '100+ Marble Wudu Stations & Hygiene Upkeep',
    titleUr: 'مسجد کے کشادہ و جدید وضو خانے کی ہمہ وقت صفائی و انتظام',
    category: 'construction',
    date: '2026-11-10',
    hijriDate: '29 Jumada al-Awwal 1448 AH',
    time: '24 Hours Maintained',
    badgeEn: 'Wudu Facility',
    badgeUr: 'وضو سہولت',
    contentEn:
      'Over 100 dedicated marble wudu seating points with continuous solar-powered water supply, active sanitization, and clean washrooms for worshippers attending daily prayers.',
    contentUr:
      'نمازیوں کے لیے 100 سے زائد نشستوں پر مشتمل کشادہ و باحجاب سنگ مرمر کا وضو خانہ، بلاتعطل پانی کی ترسیل اور ہمہ وقت صفائی کا باقاعدہ اہتمام۔',
  },
  {
    id: 'ann-5',
    titleEn: 'Janazah Prayer Arrangement & Coordination',
    titleUr: 'نمازِ جنازہ کا اہتمام و بروقت رابطہ',
    category: 'janazah',
    date: '2026-11-09',
    hijriDate: '28 Jumada al-Awwal 1448 AH',
    badgeEn: 'Janazah Service',
    badgeUr: 'نمازِ جنازہ',
    contentEn:
      'Jamia Masjid Usman-e-Ghani provides spacious open courtyard facilities and imam arrangements for congregational Janazah prayers for Sector 5-A/1 residents.',
    contentUr:
      'مسجد میں نمازِ جنازہ کی باوقار ادائیگی کے لیے کشادہ صحن، صف بندی اور امامت کے انتظامات موجود ہیں۔ جنازہ کے وقت اور اعلان کے لیے مسجد دفتر سے رابطہ کریں۔',
  },
];

export const GALLERY_EVENTS: GalleryEventItem[] = [
  {
    id: 'gal-entrance',
    titleEn: 'Main Entrance Gate & Archway (Jamia Masjid Usman Ghani)',
    titleUr: 'مرکزی بابِ داخلہ و محراب (جامع مسجد عثمانِ غنی رضی اللہ عنہ)',
    date: 'Official Mosque Photo',
    category: 'renovation',
    coverImage: '/images/masjid_gate.jpg',
    locationEn: 'Main Entrance Gate, ST-11 Sector 5-A/1',
    locationUr: 'مرکزی گیٹ، ایس ٹی 11 سیکٹر 5-اے/1 نارتھ کراچی',
    attendees: 'All Namazis & Visitors',
    descriptionEn:
      'The prominent red-brick Islamic arched entrance of Jamia Masjid Usman-e-Ghani, inscribed with "جامع مسجد عثمان غنی" and the blessed entrance supplication "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ".',
    descriptionUr:
      'جامع مسجد عثمان غنی کا پرشکوہ سرخ اینٹوں سے بنا مرکزی بابِ داخلہ، جس کے محراب پر "جامع مسجد عثمان غنی" اور بالائی تختی پر مسنون دعا "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ" کندہ ہے۔',
    images: [
      {
        url: '/images/masjid_gate.jpg',
        captionEn: 'Main Entrance Arch with Arabic Calligraphy & Dua Plaque',
        captionUr: 'مرکزی گیٹ کا پرشکوہ منظر مع دعائے داخلۂ مسجد اور قرآنی خطاطی',
      },
      {
        url: '/images/masjid_logo.jpg',
        captionEn: 'Official Logo & Seal of Jamia Masjid Usman-e-Ghani',
        captionUr: 'جامع مسجد عثمان غنی کا باضابطہ مونوگرام و مہر',
      },
    ],
  },
  {
    id: 'gal-1',
    titleEn: 'Grand Juma-tul-Mubarak Congregation & Weekly Bayan',
    titleUr: 'روح پرور اجتماع جمعۃ المبارک و خطاب',
    date: 'Every Friday',
    category: 'events',
    coverImage: '/images/hero_masjid_sanctuary.jpg',
    locationEn: 'Main Prayer Hall & Courtyard',
    locationUr: 'مرکزی نماز ہال و بیرونی صحن',
    attendees: '2,800+ Namazis',
    descriptionEn:
      'Over 2,800 faithful attend the blessed Friday prayers and spiritual discourse at Jamia Masjid Usman-e-Ghani, Sector 5-A/1.',
    descriptionUr:
      'سیکٹر 5-اے/1 نارتھ کراچی میں جمعۃ المبارک کا پرشکوہ اجتماع جس میں ہزاروں نمازی شریک ہو کر خطبہ سنتے اور نماز ادا کرتے ہیں۔',
    images: [
      {
        url: '/images/hero_masjid_sanctuary.jpg',
        captionEn: 'Main Prayer Hall during Congregation',
        captionUr: 'مرکزی ہال میں باجماعت نماز کا روح پرور منظر',
      },
      {
        url: '/images/jumma_minbar_bayan.jpg',
        captionEn: 'Minbar and Mihrab of the Prayer Hall',
        captionUr: 'خطبہ جمعہ کے لیے منبر و محراب',
      },
    ],
  },
  {
    id: 'gal-2',
    titleEn: 'Daily Dars-e-Quran & Dar-ul-Quran Study Hall',
    titleUr: 'روزانہ درسِ قرآن و دارالقرآن کتب خانہ',
    date: 'Daily After Fajr',
    category: 'education',
    coverImage: '/images/dars_quran_manuscript.jpg',
    locationEn: 'Main Prayer Hall & Library',
    locationUr: 'مرکزی نماز ہال و کتب خانہ',
    attendees: 'Regular Community Attendees',
    descriptionEn:
      'Daily morning gathering of Quranic Tafseer and study of authentic Islamic books inside the serene Dar-ul-Quran and Research Library.',
    descriptionUr:
      'روزانہ بعد نمازِ فجر تفسیرِ قرآن کی پرنور نشست اور دارالقرآن کتب خانے میں مستند دینی کتب کا مطالعہ۔',
    images: [
      {
        url: '/images/dars_quran_manuscript.jpg',
        captionEn: 'Daily Dars-e-Quran & Tafseer Study',
        captionUr: 'روزانہ درسِ قرآن و تفسیر کی تیاری',
      },
      {
        url: '/images/madrasah_darul_quran.jpg',
        captionEn: 'Dar-ul-Quran & Islamic Reference Library',
        captionUr: 'دارالقرآن و اسلامی کتب خانہ',
      },
    ],
  },
  {
    id: 'gal-3',
    titleEn: 'Main Prayer Hall Interior & 10 KV Solar Power Backup',
    titleUr: 'مرکزی نماز ہال اور 10 کے وی سولر سسٹم (16 پلیٹس)',
    date: 'Year-Round Service',
    category: 'renovation',
    coverImage: '/images/usman_ghani_masjid_interior.jpg',
    locationEn: 'Main Hall & Rooftop Solar',
    locationUr: 'مرکزی ہال و چھت سولر پینل ایریا',
    descriptionEn:
      'Well-ventilated prayer sanctuary powered by 16 solar plates (10 KV hybrid system) providing uninterrupted ceiling fans, lighting, and wudu water pumps.',
    descriptionUr:
      'مسجد کے مرکزی ہال کی تزئین و آرائش اور 16 سولر پلیٹس کے 10 KV سسٹم کی تنصیب جس سے پنکھے اور لائٹس بلاتعطل چلتی ہیں۔',
    images: [
      {
        url: '/images/usman_ghani_masjid_interior.jpg',
        captionEn: 'Interior Sanctuary Prayer Hall of Jamia Masjid Usman-e-Ghani',
        captionUr: 'جامع مسجد عثمانِ غنی کا مرکزی نماز ہال',
      },
      {
        url: '/images/ramadan_hilal_lantern.jpg',
        captionEn: 'Dusk Tranquility & Hilal Observation',
        captionUr: 'غروبِ آفتاب کے وقت مسجد و ہلال کا روح پرور منظر',
      },
    ],
  },
];

export const FACILITIES: FacilityItem[] = [
  {
    id: 'fac-1',
    titleEn: 'Spacious Main Prayer Hall',
    titleUr: 'مرکزی نماز ہال',
    descriptionEn:
      'Three spacious floors with carpeted prayer areas accommodating over 3,500 worshippers with high-fidelity acoustics and ample ventilation.',
    descriptionUr:
      'تین منزلوں پر مشتمل کشادہ ہال جس میں 3500 سے زائد نمازیوں کے لیے نرم قالین، روشن ماحول اور اعلی ساؤنڈ سسٹم موجود ہے۔',
    icon: 'Building2',
    tagEn: 'Capacity 3500+',
    tagUr: 'گنجائش 3500+',
    detailsEn: [
      'Spacious well-ventilated halls with hybrid solar inverter backup',
      'Dedicated sound proofing for crystal clear Khutbah audio',
      'Comfortable seating chairs for elderly and special needs',
      'Separate women prayer gallery during Eid & Tarawih',
    ],
    detailsUr: [
      'سولر بیک اپ پر فعال پنکھے اور روشن ہوادار ماحول',
      'خطبات کے لیے واضح ڈیجیٹل آڈیو سسٹم',
      'معمر نمازیوں کے لیے مخصوص کرسیاں اور ٹیک',
      'عیدین و تراویح میں خواتین کے لیے پردے کا انتظام',
    ],
  },
  {
    id: 'fac-2',
    titleEn: 'Islamic Library & Research Center',
    titleUr: 'اسلامی دارالمطالعہ و کتب خانہ',
    descriptionEn:
      'A rich collection of authentic Tafseer, Hadith, Fiqh, Islamic jurisprudence, and Seerah literature for reading and spiritual guidance.',
    descriptionUr:
      'معتبر تفاسیر، کتبِ احادیث، سیرتِ طیبہ اور فقہی کتب پر مشتمل پرسکون اسلامی کتب خانہ برائے مطالعہ و دینی رہنمائی۔',
    icon: 'BookOpen',
    tagEn: 'Daily Open',
    tagUr: 'روزانہ کھلا ہے',
    detailsEn: [
      'Comprehensive collections of Sahih Bukhari, Muslim, and Sunan',
      'Classical Quranic exegesis (Tafseer Ibn Kathir, Maarif-ul-Quran)',
      'Comfortable study desks with peaceful reading atmosphere',
      'Resident scholars available for authentic Masail guidance',
    ],
    detailsUr: [
      'صحاح ستہ، تفاسیر (معارف القرآن، ابن کثیر) کے معتبر نسخے',
      'علمائے کرام کی زیر نگرانی مستند دینی و فقہی مسائل کی رہنمائی',
      'مطالعہ کے لیے پرسکون ماحول اور کتب بینی کا انتظام',
      'نمازیوں اور نوجوانوں کے لیے مفت مطالعہ کی سہولت',
    ],
  },
  {
    id: 'fac-3',
    titleEn: 'Modern Wudu Khana',
    titleUr: 'جدید وضو خانہ',
    descriptionEn:
      'Spacious hygienic wudu stations with continuous water supply, dedicated marble seating, and clean sanitization.',
    descriptionUr:
      'صاف ستھرا اور کشادہ وضو خانہ جس میں نمازیوں کے لیے ہمہ وقت پانی اور پاکیزہ ماحول کا انتظام ہے۔',
    icon: 'Droplets',
    tagEn: '100+ Wudu Points',
    tagUr: '100+ وضو نشستیں',
    detailsEn: [
      '100+ individual marble seating wudu points',
      'Clean washrooms with continuous sanitation upkeep',
      'Continuous uninterrupted water supply for ablution',
      'Solar-powered submersible pumps for uninterrupted water',
    ],
    detailsUr: [
      '100 سے زائد سنگ مرمر کی وضو نشستیں',
      'ہمہ وقت صفائی عملے کی موجودگی',
      'نمازیوں کے لیے وضو کے پانی کی بلاتعطل فراہمی',
      'سولر سے منسلک سبمرسیبل واٹر پمپس',
    ],
  },
  {
    id: 'fac-4',
    titleEn: 'Janazah Prayer Facility',
    titleUr: 'نمازِ جنازہ سہولت',
    descriptionEn:
      'Designated spacious courtyard and peaceful environment for holding congregational Janazah prayers with timely coordination.',
    descriptionUr:
      'نمازِ جنازہ کی باوقار ادائیگی کے لیے وسیع و کشادہ صحن، صفوں کی بہترین ترتیب اور فوری اعلانات کی سہولت۔',
    icon: 'HeartHandshake',
    tagEn: 'Available',
    tagUr: 'سہولت دستیاب',
    detailsEn: [
      'Spacious open courtyard for large Janazah prayers',
      'Proper row alignment and peaceful, respectful atmosphere',
      'Timely announcements across mosque speakers and portal',
      'Convenient vehicle accessibility and parking on ST-11',
    ],
    detailsUr: [
      'بڑے جنازوں کے لیے کھلا اور باحجاب صحن',
      'صفوں کی منظم ترتیب اور پرسکون ماحول',
      'نمازِ جنازہ کے اوقات کی بروقت اطلاع و اعلانات',
      'نمازیوں کی آمد و رفت کے لیے کشادہ راستے',
    ],
  },
  {
    id: 'fac-5',
    titleEn: 'Islamic Library & Research Section',
    titleUr: 'اسلامی دارالمطالعہ و کتب خانہ',
    descriptionEn:
      'Curated Islamic library containing classical Tafseer, Hadith collections (Sihah Sittah), Fatawa, Seerah, and contemporary Islamic research books.',
    descriptionUr:
      'تفاسیر، کتبِ احادیث (صحاح ستہ)، فتاویٰ، سیرت النبی ﷺ اور فکری کتب پر مشتمل پرسکون لائبریری۔',
    icon: 'Library',
    tagEn: '2,500+ Books',
    tagUr: '2500+ کتب',
    detailsEn: [
      'Tafseer-e-Usmani, Maariful Quran, and Ibn Kathir',
      'Complete Hadith encyclopedias with Urdu translations',
      'Quiet study atmosphere open between Dhuhr and Isha',
      'Islamic books for youth and moral development',
    ],
    detailsUr: [
      'تفسیر عثمانی، معارف القرآن اور تفسیر ابن کثیر',
      'صحاح ستہ مع مستند اردو تراجم و شروحات',
      'ظہر تا عشاء مطالعے کے لیے پرسکون ماحول',
      'نوجوانوں کے لیے اخلاقی و معلوماتی لٹریچر',
    ],
  },
  {
    id: 'fac-6',
    titleEn: '10 KV Solar Power System (16 Solar Plates)',
    titleUr: '10 کے وی خودکار سولر سسٹم (16 پلیٹس)',
    descriptionEn:
      '16 high-efficiency solar plates generating 10 KV clean solar power ensuring uninterrupted fans, lighting, and sound system during outages.',
    descriptionUr:
      'مسجد کی چھت پر نصب 16 سولر پلیٹس اور 10 KV ہائبرڈ سسٹم جس سے بجلی کی لوڈ شیڈنگ کے دوران عبادت میں کوئی خلل نہیں آتا۔',
    icon: 'SunMedium',
    tagEn: '16 Plates | 10 KV',
    tagUr: '16 پلیٹس | 10 KV',
    detailsEn: [
      '16 Tier-1 solar plates installed on rooftop',
      '10 KV heavy-duty hybrid inverter with battery backup',
      'Supplies uninterrupted power to all hall fans and lights',
      'Significant reduction in electricity expenses',
    ],
    detailsUr: [
      'مسجد کی چھت پر نصب 16 عدد معیاری سولر پلیٹس',
      '10 KV جدید ہائبرڈ انورٹر اور بیٹری بیک اپ',
      'تمام ہالز کے پنکھوں، لائٹس اور ساؤنڈ سسٹم کا بلاتعطل چلنا',
      'بجلی کے اخراجات میں کمی اور 100 فیصد ماحول دوست نظام',
    ],
  },
];

export const COMMITTEE_MEMBERS: CommitteePerson[] = [
  {
    nameEn: 'Hazrat Maulana Younus Mansori',
    nameUr: 'حضرت مولانا یونس منصوری صاحب',
    roleEn: 'Khateeb-e-Masjid',
    roleUr: 'خطیب مسجد',
    qualificationEn: 'Senior Scholar & Khateeb, Jamia Masjid Usman-e-Ghani',
    qualificationUr: 'فاضل درس نظامی و خطیب جامع مسجد',
    contact: '+92 300 2489110',
  },
  {
    nameEn: 'Hazrat Maulana Hidayatullah',
    nameUr: 'حضرت مولانا ہدایت اللہ صاحب',
    roleEn: 'Imam-e-Masjid',
    roleUr: 'امام مسجد',
    qualificationEn: 'Imam & Head of Prayers, Jamia Masjid Usman-e-Ghani',
    qualificationUr: 'فاضل درس نظامی، امام جامع مسجد',
    contact: '+92 312 9845120',
  },
  {
    nameEn: 'Qari Kamal ud Din',
    nameUr: 'قاری کمال الدین صاحب',
    roleEn: 'Moazzin & Caretaker',
    roleUr: 'مؤذن و نگران مسجد',
    qualificationEn: 'Moazzin & Tajweed Teacher',
    qualificationUr: 'قاری و مؤذنِ جامع مسجد',
    contact: '+92 333 5124870',
  },
  {
    nameEn: 'Haji Moin ud Din',
    nameUr: 'معین الدین صاحب',
    roleEn: 'President Masjid Committee',
    roleUr: 'صدر انتظامی کمیٹی',
    qualificationEn: 'President & Senior Community Trustee',
    qualificationUr: 'صدر جامع مسجد عثمانِ غنی ٹرسٹ',
    contact: '+92 300 9245118',
  },
  {
    nameEn: 'Ahmer Khan',
    nameUr: 'احمر خان صاحب',
    roleEn: 'Vice President',
    roleUr: 'نائب صدر انتظامی کمیٹی',
    qualificationEn: 'Vice President & Operations Incharge',
    qualificationUr: 'نائب صدر مسجد کمیٹی',
    contact: '+92 321 8294101',
  },
  {
    nameEn: 'Absar',
    nameUr: 'ابصار صاحب',
    roleEn: 'Committee Member',
    roleUr: 'رکن انتظامی کمیٹی',
    qualificationEn: 'Executive Member & Community Relations',
    qualificationUr: 'رکن مسجد کمیٹی، سیکٹر 5-اے/1',
    contact: '+92 302 4412099',
  },
  {
    nameEn: 'Salahudin',
    nameUr: 'صلاح الدین صاحب',
    roleEn: 'Committee Member',
    roleUr: 'رکن انتظامی کمیٹی',
    qualificationEn: 'Executive Member & Services Oversight',
    qualificationUr: 'رکن مسجد کمیٹی، سیکٹر 5-اے/1',
    contact: '+92 345 7812903',
  },
  {
    nameEn: 'Muhammad Hassan Ali',
    nameUr: 'محمد حسن علی صاحب',
    roleEn: 'Committee Member',
    roleUr: 'رکن انتظامی کمیٹی',
    qualificationEn: 'Executive Member & Welfare Coordinator',
    qualificationUr: 'رکن مسجد کمیٹی و ناظم فلاحی امور',
    contact: '+92 313 6529410',
  },
];

export const DAILY_WISDOM = {
  ayah: {
    arabic: 'إِنَّ الصَّلَاةَ كَانَتْ عَلَى الْمُؤْمِنِينَ كِتَابًا مَّوْقُوتًا',
    translationEn: 'Indeed, prayer has been decreed upon the believers a decree of specified times.',
    translationUr: 'بے شک نماز مومنوں پر مقررہ اوقات میں فرض کی گئی ہے۔',
    surahEn: 'Surah An-Nisa (4:103)',
    surahUr: 'سورۃ النساء، آیت 103',
  },
  hadith: {
    arabic: 'مَنْ بَنَى مَسْجِدًا لِلَّهِ بَنَى اللَّهُ لَهُ فِي الْجَنَّةِ مِثْلَهُ',
    translationEn: 'Whoever builds a mosque for the sake of Allah, Allah will build for him a house like it in Paradise.',
    translationUr: 'جس نے اللہ کی رضا کی خاطر مسجد بنائی، اللہ تعالیٰ اس کے لیے جنت میں ویسا ہی گھر بنائے گا۔',
    narratorEn: 'Hazrat Usman ibn Affan (R.A) in Sahih al-Bukhari & Muslim',
    narratorUr: 'روایت: سیدنا عثمان بن عفان رضی اللہ عنہ (صحیح بخاری و مسلم)',
  },
  virtueOfUsman: {
    arabic: 'أَلَا أَسْتَحِي مِنْ رَجُلٍ تَسْتَحِي مِنْهُ الْمَلَائِكَةُ',
    quoteEn: '“Shall I not feel shy of a man from whom even the angels feel shy?” — Prophet Muhammad ﷺ about Hazrat Usman-e-Ghani (R.A) [Sahih Muslim]',
    quoteUr: '“کیا میں اس شخص سے حیا نہ کروں جس سے فرشتے بھی حیا کرتے ہیں؟” — رسول اللہ ﷺ کا ارشادِ مبارک حضرت عثمان غنی رضی اللہ عنہ کی شان میں [صحیح مسلم]',
  },
};

export const ZIKR_ITEMS: ZikrItem[] = [
  {
    id: 'subhanallah',
    arabic: 'سُبْحَانَ اللَّهِ',
    transliteration: 'SubhanAllah',
    translationEn: 'Glory be to Allah',
    translationUr: 'اللہ پاک ہے ہر عیب سے',
    virtueEn: 'Planting a palm tree in Jannah for every recitation.',
    virtueUr: 'ہر مرتبہ پڑھنے پر جنت میں کھجور کا ایک درخت لگایا جاتا ہے۔',
    targetCount: 33,
  },
  {
    id: 'alhamdulillah',
    arabic: 'الْحَمْدُ لِلَّهِ',
    transliteration: 'Alhamdulillah',
    translationEn: 'All praise is due to Allah',
    translationUr: 'تمام تعریفیں اللہ ہی کے لیے ہیں',
    virtueEn: 'Fills the heavenly scales of good deeds.',
    virtueUr: 'میزانِ عمل کو نیکیوں سے بھر دیتا ہے۔',
    targetCount: 33,
  },
  {
    id: 'allahuakbar',
    arabic: 'اللَّهُ أَكْبَرُ',
    transliteration: 'Allahu Akbar',
    translationEn: 'Allah is the Greatest',
    translationUr: 'اللہ سب سے بڑا ہے',
    virtueEn: 'Light on the tongue, heavy on the Scales, beloved to the Most Merciful.',
    virtueUr: 'زبان پر ہلکا، ترازو میں بھاری اور رحمن کو محبوب ترین۔',
    targetCount: 34,
  },
  {
    id: 'astaghfirullah',
    arabic: 'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ',
    transliteration: 'Astaghfirullah wa Atoobu Ilayh',
    translationEn: 'I seek forgiveness from Allah and turn to Him in repentance',
    translationUr: 'میں اللہ سے بخشش مانگتا ہوں اور اسی کی طرف رجوع کرتا ہوں',
    virtueEn: 'Opens doors of sustenance, relief from hardships and peace of heart.',
    virtueUr: 'رزق میں برکت اور پریشانیوں سے نجات کا مجرب ترین نسخہ۔',
    targetCount: 100,
  },
  {
    id: 'durood',
    arabic: 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ وَعَلَى آلِ مُحَمَّدٍ',
    transliteration: 'Allahumma Salli Ala Muhammadin wa Ala Aali Muhammad',
    translationEn: 'O Allah, bestow peace and blessings upon Muhammad and the family of Muhammad',
    translationUr: 'اے اللہ! رحمتیں نازل فرما محمد ﷺ پر اور آلِ محمد پر',
    virtueEn: 'Allah sends 10 blessings, removes 10 sins, and elevates 10 ranks for one Durood.',
    virtueUr: 'ایک بار پڑھنے پر دس رحمتیں، دس گناہ معاف اور دس درجات بلند ہوتے ہیں۔',
    targetCount: 100,
  },
  {
    id: 'la_ilaha_illallah',
    arabic: 'لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
    transliteration: 'La Ilaha Illallah Wahdahu La Shareeka Lah',
    translationEn: 'There is no god but Allah alone, without partner',
    translationUr: 'اللہ کے سوا کوئی معبود نہیں، وہ اکیلا ہے اس کا کوئی شریک نہیں',
    virtueEn: 'The most superior dhikr in the sight of Allah.',
    virtueUr: 'سب سے افضل اور وزنی ذکر۔',
    targetCount: 100,
  },
];

export const DEFAULT_UPCOMING_EVENTS: MosqueEventItem[] = [];

export const DEFAULT_MADRASAH_INFO: MadrasahInfo = {
  titleEn: 'Dar-ul-Quran & Islamic Library',
  titleUr: 'دارالقرآن و اسلامی کتب خانہ',
  subtitleEn: 'Quran Nazra, Tajweed, Daily Tafseer & Authentic Reference Library',
  subtitleUr: 'ناظرہ قرآن، تجوید، روزانہ درسِ تفسیر اور مستند اسلامی کتب خانہ',
  descriptionEn:
    'Dar-ul-Quran at Jamia Masjid Usman-e-Ghani (R.A) provides foundational Quranic recitation (Nazra & Tajweed) for children and youth alongside daily post-Fajr Tafseer gatherings and an accessible Islamic reading library.',
  descriptionUr:
    'جامع مسجد عثمانِ غنی رضی اللہ عنہ کا دارالقرآن بچوں اور نوجوانوں کو ناظرہ قرآن و تجوید کی بنیادی تعلیم، فجر کے بعد روزانہ درسِ تفسیر اور مطالعہ کے لیے مستند دینی کتب خانے کی سہولت فراہم کرتا ہے۔',
  timingsEn: 'Nazra & Tajweed: Morning & Afternoon Shifts · Daily Tafseer: Immediately After Fajr',
  timingsUr: 'ناظرہ و تجوید: صبح و دوپہر کے اوقات · روزانہ درسِ قرآن: نمازِ فجر کے فوراً بعد',
  libraryHoursEn: 'Open Daily from Dhuhr until Isha',
  libraryHoursUr: 'روزانہ نمازِ ظہر تا عشاء کھلا رہتا ہے',
  libraryBooksCount: '2,500+',
  programs: [
    {
      id: 'prog-nazra',
      titleEn: 'Quran Nazra & Basic Qaida',
      titleUr: 'ناظرہ قرآن و نورانی قاعدہ',
      scheduleEn: 'Monday – Saturday (Morning & Afternoon)',
      scheduleUr: 'پیر تا ہفتہ (صبح و شام کے اوقات)',
      instructorEn: 'Qualified Qari & Madrasah Faculty',
      instructorUr: 'مستند قراء و اساتذہ کرام',
      active: true,
    },
    {
      id: 'prog-tajweed',
      titleEn: 'Tajweed & Makharij Improvement',
      titleUr: 'تجوید و مخارج کی درستگی',
      scheduleEn: 'After Asr & Evening Sessions',
      scheduleUr: 'عصر کے بعد و مغرب تا عشاء نشست',
      instructorEn: 'Dar-ul-Quran Teaching Staff',
      instructorUr: 'اساتذہ دارالقرآن',
      active: true,
    },
    {
      id: 'prog-tafseer',
      titleEn: 'Daily Dars-e-Quran & Tafseer',
      titleUr: 'روزانہ درسِ قرآن و تفسیر',
      scheduleEn: 'Daily Immediately After Fajr Jamaat',
      scheduleUr: 'روزانہ نمازِ فجر کے فوراً بعد',
      instructorEn: 'Maulana Younus Mansori (Khateeb-e-Masjid)',
      instructorUr: 'مولانا یونس منصوری صاحب (خطیب جامع مسجد)',
      active: true,
    },
  ],
  admissionNoteEn:
    'Note: Dar-ul-Quran conducts Nazra & Tajweed instruction (no residential Hifz program). Visit the Masjid Office or contact 0323-3469424 for enrollment guidance.',
  admissionNoteUr:
    'نوٹ: دارالقرآن میں ناظرہ و تجوید کی تعلیم دی جاتی ہے (رہائشی حفظ کی کلاسز نہیں ہیں)۔ داخلہ و معلومات کے لیے مسجد آفس یا 0323-3469424 پر رابطہ کریں۔',
  contactPhone: '03233469424',
  imageUrl: '/images/madrasah_darul_quran.jpg',
};

export const DEFAULT_DONATION_OFFICE_INFO: DonationOfficeInfo = {
  officeTitleEn: 'Masjid Administration Office Only',
  officeTitleUr: 'صرف جامع مسجد کے دفتر میں',
  officeHoursEn: 'Open Daily · After Fajr until Isha (ST-11, Sector 5-A/1, North Karachi)',
  officeHoursUr: 'روزانہ نمازِ فجر تا عشاء · ایس ٹی-11، سیکٹر 5-A/1، نارتھ کراچی',
  addressEn: 'Masjid Office, Jamia Masjid Usman-e-Ghani (R.A), ST-11, Sector 5-A/1, North Karachi',
  addressUr: 'مسجد آفس، جامع مسجد عثمانِ غنی رضی اللہ عنہ، ایس ٹی-11، سیکٹر 5-A/1، نارتھ کراچی',
  helplineNumber: '0323 2456480',
  supervisionEn: 'Managed strictly under Masjid Trust & Jamaat-e-Islami Karachi Administration',
  supervisionUr: 'انتظامیہ جامع مسجد و جماعت اسلامی کراچی کی نگرانی میں شفاف نظام',
  policyNoteEn:
    'All Sadqaat, Zakat, Lillah, and Masjid construction contributions are accepted strictly in person at the Masjid Administration Office with an official numbered receipt. No online bank transfers or digital wallet accounts are operated.',
  policyNoteUr:
    'تمام صدقات، زکوٰۃ، للہ اور تعمیراتی عطیات صرف اور صرف جامع مسجد کے دفتر میں بالمشافہ وصول کیے جاتے ہیں اور باقاعدہ مستند رسید دی جاتی ہے۔ آن لائن بینک یا ایزی پیسہ/جاز کیش اکاؤنٹ استعمال نہیں کیا جاتا۔',
  categories: [
    {
      id: 'sound_system',
      titleEn: 'New Sound System',
      titleUr: 'نیا ساؤنڈ سسٹم',
      descriptionEn: 'Upgrading courtyard & prayer hall acoustic amplification for clear Azan & Khutbah.',
      descriptionUr: 'اذان، خطبہ جمعہ اور درسِ قرآن کی واضح آواز کے لیے جدید ساؤنڈ سسٹم کی تنصیب۔',
      active: true,
    },
    {
      id: 'roof_construction',
      titleEn: 'Masjid Roof Construction',
      titleUr: 'مسجد کی چھت کی تعمیر',
      descriptionEn: 'Structural waterproofing, insulation, and upper hall roof completion works.',
      descriptionUr: 'مسجد کی بالائی چھت کی پختگی، واٹر پروفنگ اور تعمیراتی کام۔',
      active: true,
    },
    {
      id: 'misc_expenses',
      titleEn: 'Masjid Miscellaneous Expenses',
      titleUr: 'مسجد کے متفرق اخراجات',
      descriptionEn: 'Solar power maintenance (10 KV system), Imam & Muazzin stipends, and utilities.',
      descriptionUr: 'سولر سسٹم کی دیکھ بھال، ائمہ و مؤذنین کے مشاہرے اور مسجد کے یومیہ اخراجات۔',
      active: true,
    },
    {
      id: 'painting_coloring',
      titleEn: 'Masjid Painting & Coloring',
      titleUr: 'مسجد کی رنگ و روغن',
      descriptionEn: 'Interior & exterior calligraphy restoration, wall painting, and dome maintenance.',
      descriptionUr: 'مسجد کی اندرونی و بیرونی دیواروں، محراب اور گنبد کی رنگ و روغن اور تزئین۔',
      active: true,
    },
    {
      id: 'cleaning_maintenance',
      titleEn: 'Masjid Cleaning & Maintenance',
      titleUr: 'مسجد کی صفائی اور دیکھ بھال',
      descriptionEn: 'Daily carpet care, wudu khana sanitation, and general prayer hall upkeep.',
      descriptionUr: 'مسجد کے قالین، وضو خانہ اور نماز ہال کی روزانہ صفائی اور مرمتی کام۔',
      active: true,
    },
  ],
};
