export type AppLang = 'en' | 'hi' | 'as' | 'bn' | 'ne';

export interface LangOption {
  code: AppLang;
  short: string;
  native: string;
  speechLocale: string;
}

export const LANGUAGES: LangOption[] = [
  { code: 'en', short: 'EN', native: 'English', speechLocale: 'en-IN' },
  { code: 'hi', short: 'हिं', native: 'हिन्दी', speechLocale: 'hi-IN' },
  { code: 'as', short: 'অস', native: 'অসমীয়া', speechLocale: 'as-IN' },
  { code: 'bn', short: 'বা', native: 'বাংলা', speechLocale: 'bn-IN' },
  { code: 'ne', short: 'ने', native: 'नेपाली', speechLocale: 'ne-NP' },
];

export interface UIStrings {
  // Navigation
  navHome: string;
  navMap: string;
  navDriver: string;
  navRegister: string;
  navAdmin: string;
  navFleet: string;
  navReport: string;
  installApp: string;
  appInstalled: string;
  openConsole: string;
  sarathi: string;
  liveStatus: string;

  // Homepage Hero
  heroBadge: string;
  heroTitle1: string;
  heroTitleAccent: string;
  heroSub: string;
  heroOpenMap: string;
  tileDriverSub: string;
  tileKycSub: string;
  tileAdminSub: string;
  tileVoiceTitle: string;
  tileVoiceSub: string;

  // Driver Portal & Manual Trip Planner
  driverBadge: string;
  driverTitle: string;
  planTripTitle: string;
  fromLabel: string;
  toLabel: string;
  routePrefLabel: string;
  prefSafest: string;
  prefBalanced: string;
  prefFastest: string;
  startTripBtn: string;
  listenAloud: string;
  speakingNow: string;
  talkToSarathi: string;
  talkSub: string;
  safeSpeed: string;
  wetMountain: string;
  timeLeft: string;
  nextRest: string;
  nongpohStop: string;
  weatherAhead: string;
  reportHazard: string;
  openFullMap: string;
  sosPolice: string;
  sosHighway: string;
  shareGps: string;
  gpsCopied: string;
  signalClear: string;
  signalRain: string;
  signalBlocked: string;
  signalClearSub: string;
  signalRainSub: string;
  signalBlockedSub: string;

  // Pre-Trip Safety Disclaimer Modal
  disclaimerTitle: string;
  disclaimerBody: string;
  disclaimerCheck1: string;
  disclaimerCheck2: string;
  disclaimerCheck3: string;
  disclaimerConfirm: string;
  disclaimerCancel: string;

  // Console UI
  consolePlannerTitle: string;
  compareMode: string;
  safestMode: string;
  fastestMode: string;
  availableRoutes: string;
  whyRisk: string;
  readRouteAloud: string;
  simRain: string;
  simLandslide: string;
  simSpineCut: string;
  simReset: string;
  tripActiveBanner: string;

  // Weather labels
  wClear: string;
  wCloudy: string;
  wLightRain: string;
  wHeavyRain: string;
  wFog: string;

  // Voice HUD
  voiceTitle: string;
  voiceIdleHint: string;
  voiceListening: string;
  voiceSpeaking: string;
  voiceQuickPrompts: string;
  voiceReplay: string;

  // Register, Report, Admin & Fleet pages
  regBadge: string;
  regTitle: string;
  regSub: string;
  regStep1: string;
  regStep2: string;
  regStep3: string;
  regDoneTitle: string;
  regViewAdmin: string;
  regStartDriver: string;

  repTitle: string;
  repSub: string;
  repCategory: string;
  repSeverity: string;
  repPhoto: string;
  repNotes: string;
  repSubmit: string;
  repDoneTitle: string;
  repAnother: string;

  adminBadge: string;
  adminTitle: string;
  adminLiveGps: string;
  adminDrivers: string;
  adminAddDriver: string;
  adminTabLive: string;
  adminTabDrivers: string;

  fleetTitle: string;
  fleetStep: string;
  fleetColVehicle: string;
  fleetColCorridor: string;
  fleetColStatus: string;
  fleetColRisk: string;
  fleetColProgress: string;
  fleetColCargo: string;
}

export const TRANSLATIONS: Record<AppLang, UIStrings> = {
  en: {
    navHome: 'Home',
    navMap: 'Map',
    navDriver: 'Driver',
    navRegister: 'Register',
    navAdmin: 'Admin',
    navFleet: 'Fleet',
    navReport: 'Report',
    installApp: 'Install App',
    appInstalled: 'App Installed',
    openConsole: 'Live Map',
    sarathi: 'Sarathi',
    liveStatus: 'Live',

    heroBadge: 'NH-06 Live · North-East India',
    heroTitle1: 'Know the road,',
    heroTitleAccent: 'before it fails.',
    heroSub: 'AI hill routing, Sarathi voice co-pilot, DigiLocker KYC, and live fleet MDVR in one app.',
    heroOpenMap: 'Open Live Map',
    tileDriverSub: 'Trip plan, SOS & weather',
    tileKycSub: 'DigiLocker & DL photo',
    tileAdminSub: 'Live GPS & dashcam',
    tileVoiceTitle: 'Sarathi Voice',
    tileVoiceSub: 'Speak in 5 languages',

    driverBadge: 'DRIVER COMPANION · NH-6',
    driverTitle: 'Plan Your Safe Trip',
    planTripTitle: 'Enter Trip Details',
    fromLabel: 'Start From',
    toLabel: 'Going To',
    routePrefLabel: 'Route Choice',
    prefSafest: 'Safest',
    prefBalanced: 'Balanced',
    prefFastest: 'Fastest',
    startTripBtn: 'Plan Trip & Open Live Console',
    listenAloud: 'Listen to Road Advisory',
    speakingNow: 'Speaking…',
    talkToSarathi: 'Tap & Speak to Sarathi',
    talkSub: 'Hands-free voice help · No typing needed',
    safeSpeed: 'Safe Speed',
    wetMountain: 'Hill caution',
    timeLeft: 'Est. Time',
    nextRest: 'Next Fuel / Rest',
    nongpohStop: 'Nongpoh Layby',
    weatherAhead: 'Weather Ahead on Your Route',
    reportHazard: 'Report Blockage',
    openFullMap: 'Live Console Map',
    sosPolice: 'Emergency 112',
    sosHighway: 'NHAI Helpline 1033',
    shareGps: 'Share Live GPS',
    gpsCopied: 'GPS Location Copied',
    signalClear: 'Road Ahead Is Clear',
    signalRain: 'Rain Ahead — Drive Slowly',
    signalBlocked: 'Road Blocked — Take Safe Bypass',
    signalClearSub: 'Safe passage confirmed on your NH-6 route.',
    signalRainSub: 'Monsoon rain & mist on Shillong hills. Keep fog lamps on.',
    signalBlockedSub: 'Active landslide disruption ahead. Verified safe bypass active.',

    disclaimerTitle: 'Pre-Trip Safety Notice & Voice Briefing',
    disclaimerBody: 'Before starting your journey, please confirm these North-East hill safety advisories:',
    disclaimerCheck1: 'Weather & landslide risk can change rapidly in Meghalaya / Assam hills.',
    disclaimerCheck2: 'Hold recommended hill speed (35–40 km/h) in rain or low visibility.',
    disclaimerCheck3: 'Use Sarathi Voice hands-free — never type while steering on curves.',
    disclaimerConfirm: 'I Understand — Start Guided Map',
    disclaimerCancel: 'Back',

    consolePlannerTitle: 'Trip & Route Planner',
    compareMode: 'Compare',
    safestMode: 'Safest',
    fastestMode: 'Fastest',
    availableRoutes: 'Route Options',
    whyRisk: 'Why Risk?',
    readRouteAloud: 'Voice Guide',
    simRain: 'Rain',
    simLandslide: 'Landslide',
    simSpineCut: 'Spine Cut',
    simReset: 'Reset',
    tripActiveBanner: 'Driver Trip Active · Voice & Hazard Alerts On',

    wClear: 'Clear Sky',
    wCloudy: 'Cloudy',
    wLightRain: 'Light Rain',
    wHeavyRain: 'Heavy Rain',
    wFog: 'Dense Fog',

    voiceTitle: 'SARATHI VOICE CO-PILOT',
    voiceIdleHint: 'Tap mic or choose a quick driver question below',
    voiceListening: 'Listening to you…',
    voiceSpeaking: 'Sarathi speaking…',
    voiceQuickPrompts: 'Tap to ask Sarathi',
    voiceReplay: 'Speak Again',

    regBadge: 'DIGILOCKER KYC · FLEET ONBOARDING',
    regTitle: 'Truck Driver Registration',
    regSub: 'Register once with DigiLocker license verification. Your company receives your verified profile immediately.',
    regStep1: 'Driver & Truck',
    regStep2: 'License & KYC',
    regStep3: 'Confirm',
    regDoneTitle: 'Driver Registered & Synced',
    regViewAdmin: 'View in Admin Portal',
    regStartDriver: 'Start Driver Mode',

    repTitle: 'Field Hazard Report',
    repSub: 'Mobile-first submission for drivers & highway patrols. Processed within 30 seconds.',
    repCategory: 'Hazard category',
    repSeverity: 'Passage severity',
    repPhoto: 'Attach road condition photo',
    repNotes: 'Field notes (optional)',
    repSubmit: 'Submit Field Report',
    repDoneTitle: 'Field Report Verified',
    repAnother: 'Submit another report',

    adminBadge: 'LOGISTICS ADMIN PORTAL',
    adminTitle: 'Fleet GPS, AI MDVR & Driver KYC',
    adminLiveGps: 'Live GPS',
    adminDrivers: 'Registered Drivers',
    adminAddDriver: 'Add Driver',
    adminTabLive: 'Live Fleet GPS & AI MDVR',
    adminTabDrivers: 'Driver Registry & DigiLocker KYC',

    fleetTitle: 'Fleet & Alerts',
    fleetStep: 'Step Fleet (+5 segs)',
    fleetColVehicle: 'Vehicle',
    fleetColCorridor: 'Corridor Route',
    fleetColStatus: 'Status',
    fleetColRisk: 'Risk Zone',
    fleetColProgress: 'Progress & ETA',
    fleetColCargo: 'Route / Cargo',
  },

  hi: {
    navHome: 'होम',
    navMap: 'नक्शा',
    navDriver: 'ड्राइवर',
    navRegister: 'पंजीकरण',
    navAdmin: 'एडमिन',
    navFleet: 'फ्लीट',
    navReport: 'रिपोर्ट',
    installApp: 'ऐप इंस्टॉल करें',
    appInstalled: 'ऐप इंस्टॉल है',
    openConsole: 'लाइव नक्शा',
    sarathi: 'सारथी',
    liveStatus: 'लाइव',

    heroBadge: 'NH-06 लाइव · पूर्वोत्तर भारत',
    heroTitle1: 'रास्ते का हाल जानें,',
    heroTitleAccent: 'खतरे से पहले।',
    heroSub: 'पहाड़ी सुरक्षित मार्ग, सारथी आवाज़ साथी, डिजिलॉकर KYC और लाइव फ्लीट डैशकैम एक ही ऐप में।',
    heroOpenMap: 'लाइव नक्शा खोलें',
    tileDriverSub: 'यात्रा, SOS और मौसम',
    tileKycSub: 'डिजिलॉकर व लाइसेंस फोटो',
    tileAdminSub: 'लाइव GPS व डैशकैम',
    tileVoiceTitle: 'सारथी आवाज़',
    tileVoiceSub: '5 भाषाओं में बोलें',

    driverBadge: 'ड्राइवर साथी · NH-6',
    driverTitle: 'अपनी सुरक्षित यात्रा शुरू करें',
    planTripTitle: 'यात्रा का विवरण भरें',
    fromLabel: 'कहाँ से चलेंगे',
    toLabel: 'कहाँ जाना है',
    routePrefLabel: 'रास्ता चुनें',
    prefSafest: 'सबसे सुरक्षित',
    prefBalanced: 'संतुलित',
    prefFastest: 'सबसे तेज़',
    startTripBtn: 'यात्रा शुरू करें व लाइव नक्शा खोलें',
    listenAloud: 'आवाज़ में रास्ता सुनें',
    speakingNow: 'बोल रहा है…',
    talkToSarathi: 'दबाएं और सारथी से बोलें',
    talkSub: 'टाइप की ज़रूरत नहीं · सीधे बोलकर पूछें',
    safeSpeed: 'सही स्पीड',
    wetMountain: 'पहाड़ पर धीरे चलें',
    timeLeft: 'अनुमानित समय',
    nextRest: 'अगला ढाबा / पेट्रोल',
    nongpohStop: 'नोंगपोह पड़ाव',
    weatherAhead: 'आगे रास्ते का मौसम',
    reportHazard: 'रास्ता बंद बताएं',
    openFullMap: 'पूरा नक्शा देखें',
    sosPolice: 'इमरजेंसी 112',
    sosHighway: 'हाईवे मदद 1033',
    shareGps: 'अपना GPS भेजें',
    gpsCopied: 'GPS लोकेशन कॉपी हो गई',
    signalClear: 'आगे रास्ता बिल्कुल साफ़ है',
    signalRain: 'आगे बारिश है — धीरे चलें',
    signalBlocked: 'आगे रास्ता बंद — सुरक्षित बाईपास लें',
    signalClearSub: 'NH-6 पर आपकी यात्रा सुरक्षित है।',
    signalRainSub: 'शिलॉन्ग पहाड़ी पर बारिश व कोहरा है। फॉग लाइट जलाएं।',
    signalBlockedSub: 'आगे भूस्खलन का खतरा है। सुरक्षित बाईपास चालू है।',

    disclaimerTitle: 'यात्रा से पहले सुरक्षा सूचना व चेतावनी',
    disclaimerBody: 'गाड़ी चलाने से पहले इन ज़रूरी पहाड़ी सुरक्षा निर्देशों को ध्यान से पढ़ें व सुनें:',
    disclaimerCheck1: 'मेघालय और असम की पहाड़ियों में बारिश व भूस्खलन का खतरा अचानक बढ़ सकता है।',
    disclaimerCheck2: 'बारिश या कोहरे में स्पीड 35–40 किमी/घंटा से कम रखें।',
    disclaimerCheck3: 'गाड़ी चलाते समय टाइप न करें — सारथी आवाज़ साथी का उपयोग करें।',
    disclaimerConfirm: 'मैं समझ गया — सुरक्षित नक्शा खोलें',
    disclaimerCancel: 'वापस जाएं',

    consolePlannerTitle: 'यात्रा व मार्ग योजना',
    compareMode: 'तुलना',
    safestMode: 'सुरक्षित',
    fastestMode: 'तेज़',
    availableRoutes: 'उपलब्ध मार्ग',
    whyRisk: 'खतरा क्यों?',
    readRouteAloud: 'आवाज़ गाइड',
    simRain: 'बारिश',
    simLandslide: 'भूस्खलन',
    simSpineCut: 'मुख्य कट',
    simReset: 'रीसेट',
    tripActiveBanner: 'ड्राइवर यात्रा चालू · आवाज़ और खतरा अलर्ट सक्रिय',

    wClear: 'मौसम साफ़',
    wCloudy: 'बादल छाए हैं',
    wLightRain: 'हल्की बारिश',
    wHeavyRain: 'तेज़ बारिश',
    wFog: 'घना कोहरा',

    voiceTitle: 'सारथी आवाज़ मार्गदर्शक',
    voiceIdleHint: 'माइक दबाएं या नीचे कोई सवाल चुनें',
    voiceListening: 'आपकी आवाज़ सुन रहा हूँ…',
    voiceSpeaking: 'सारथी बोल रहा है…',
    voiceQuickPrompts: 'दबाएं और पूछें',
    voiceReplay: 'दोबारा सुनें',

    regBadge: 'डिजिलॉकर केवाईसी · ड्राइवर पंजीकरण',
    regTitle: 'ट्रक ड्राइवर पंजीकरण',
    regSub: 'डिजिलॉकर लाइसेंस सत्यापन के साथ एक बार पंजीकरण करें। आपकी कंपनी को तुरंत सत्यापित प्रोफ़ाइल मिल जाएगी।',
    regStep1: 'ड्राइवर और ट्रक',
    regStep2: 'लाइसेंस और KYC',
    regStep3: 'पुष्टि करें',
    regDoneTitle: 'ड्राइवर पंजीकृत हो गया',
    regViewAdmin: 'एडमिन पोर्टल में देखें',
    regStartDriver: 'ड्राइवर मोड शुरू करें',

    repTitle: 'सड़क खतरा रिपोर्ट',
    repSub: 'ड्राइवरों और पेट्रोल टीम के लिए तुरंत रिपोर्ट। 30 सेकंड में नक्शा अपडेट।',
    repCategory: 'खतरे का प्रकार',
    repSeverity: 'सड़क की स्थिति',
    repPhoto: 'सड़क की फोटो जोड़ें',
    repNotes: 'अतिरिक्त जानकारी (वैकल्पिक)',
    repSubmit: 'खतरा रिपोर्ट भेजें',
    repDoneTitle: 'रिपोर्ट दर्ज हो गई',
    repAnother: 'नई रिपोर्ट भेजें',

    adminBadge: 'लॉजिस्टिक्स एडमिन पोर्टल',
    adminTitle: 'फ्लीट GPS, AI MDVR और ड्राइवर KYC',
    adminLiveGps: 'लाइव GPS',
    adminDrivers: 'पंजीकृत ड्राइवर',
    adminAddDriver: 'ड्राइवर जोड़ें',
    adminTabLive: 'लाइव फ्लीट GPS और AI डैशकैम',
    adminTabDrivers: 'ड्राइवर सूची और डिजिलॉकर KYC',

    fleetTitle: 'फ्लीट और अलर्ट',
    fleetStep: 'फ्लीट आगे बढ़ाएं (+5)',
    fleetColVehicle: 'वाहन',
    fleetColCorridor: 'मार्ग',
    fleetColStatus: 'स्थिति',
    fleetColRisk: 'खतरा स्तर',
    fleetColProgress: 'प्रगति व समय',
    fleetColCargo: 'माल / रूट',
  },

  as: {
    navHome: 'ঘৰ',
    navMap: 'মেপ',
    navDriver: 'ড্ৰাইভাৰ',
    navRegister: 'পঞ্জীয়ন',
    navAdmin: 'এডমিন',
    navFleet: 'ফ্লীট',
    navReport: 'ৰিপোৰ্ট',
    installApp: 'এপ ইনষ্টল কৰক',
    appInstalled: 'এপ ইনষ্টল আছে',
    openConsole: 'লাইভ মেপ',
    sarathi: 'সাৰথি',
    liveStatus: 'লাইভ',

    heroBadge: 'NH-06 লাইভ · উত্তৰ-পূব ভাৰত',
    heroTitle1: 'ৰাস্তাৰ অৱস্থা জানক,',
    heroTitleAccent: 'বিপদ অহাৰ আগতেই।',
    heroSub: 'পাহাৰীয়া নিৰাপদ পথ, সাৰথি ভইচ সহায়ক, ডিজিলকাৰ KYC আৰু লাইভ ডেশ্বকেম এটা এপত।',
    heroOpenMap: 'লাইভ মেপ খোলক',
    tileDriverSub: 'যাত্ৰা, SOS আৰু বতৰ',
    tileKycSub: 'ডিজিলকাৰ আৰু লাইচেন্স',
    tileAdminSub: 'লাইভ GPS আৰু ডেশ্বকেম',
    tileVoiceTitle: 'সাৰথি ভইচ',
    tileVoiceSub: '৫টা ভাষাত কথা পাতক',

    driverBadge: 'ড্ৰাইভাৰ সংগী · NH-6',
    driverTitle: 'নিৰাপদ যাত্ৰা পৰিকল্পনা কৰক',
    planTripTitle: 'যাত্ৰাৰ বিৱৰণ লিখক',
    fromLabel: 'ক’ৰ পৰা যাব',
    toLabel: 'ক’লৈ যাব',
    routePrefLabel: 'পথ বাছনি কৰক',
    prefSafest: 'সৰ্বাধিক নিৰাপদ',
    prefBalanced: 'ভাৰসাম্যপূৰ্ণ',
    prefFastest: 'দ্ৰুততম',
    startTripBtn: 'যাত্ৰা আৰম্ভ কৰক আৰু মেপ খোলক',
    listenAloud: 'কণ্ঠত নিৰ্দেশনা শুনক',
    speakingNow: 'কৈ আছে…',
    talkToSarathi: 'টিপক আৰু সাৰথিক সোধক',
    talkSub: 'টাইপ কৰিব নালাগে · কথা পাতি সহায় লওক',
    safeSpeed: 'নিৰাপদ গতি',
    wetMountain: 'পাহাৰত লাহে চলাওক',
    timeLeft: 'আনুমানিক সময়',
    nextRest: 'পৰৱৰ্তী পেট্ৰল / ধাবা',
    nongpohStop: 'নংপো বিৰতি স্থল',
    weatherAhead: 'আগৰ ৰাস্তাৰ বতৰ',
    reportHazard: 'বিপদ জনাওক',
    openFullMap: 'সম্পূৰ্ণ মেপ',
    sosPolice: 'জৰুৰীকালীন ১১২',
    sosHighway: 'হাইৱে সহায় ১০৩৩',
    shareGps: 'GPS পঠিয়াওক',
    gpsCopied: 'GPS কপি কৰা হ’ল',
    signalClear: 'আগৰ ৰাস্তা সম্পূৰ্ণ মুকলি',
    signalRain: 'আগত বৰষুণ আছে — লাহে চলাওক',
    signalBlocked: 'ৰাস্তা বন্ধ — নিৰাপদ বাইপাছ লওক',
    signalClearSub: 'NH-6 পথত আপোনাৰ যাত্ৰা নিৰাপদ।',
    signalRainSub: 'শ্বিলং পাহাৰত বৰষুণ আৰু কুঁৱলী আছে। লাইট জ্বলাওক।',
    signalBlockedSub: 'আগত ভূমিস্খলন হৈছে। নিৰাপদ বিকল্প পথ সক্ৰিয়।',

    disclaimerTitle: 'যাত্ৰাৰ পূৰ্বৰ নিৰাপত্তা সতৰ্কবাণী',
    disclaimerBody: 'যাত্ৰা আৰম্ভ কৰাৰ আগতে এই পাহাৰীয়া নিৰাপত্তা নিৰ্দেশনাসমূহ নিশ্চিত কৰক:',
    disclaimerCheck1: 'মেঘালয় আৰু অসমৰ পাহাৰত বৰষুণ আৰু ভূমিস্খলন হঠাৎ হ’ব পাৰে।',
    disclaimerCheck2: 'বৰষুণ বা কুঁৱলীত গতি ৩৫–৪০ কিমি/ঘণ্টাত সীমাবদ্ধ ৰাখক।',
    disclaimerCheck3: 'গাড়ী চলাই থাকোঁতে টাইপ নকৰিব — সাৰথি ভইচ ব্যৱহাৰ কৰক।',
    disclaimerConfirm: 'বুজিলোঁ — লাইভ মেপ খোলক',
    disclaimerCancel: 'পাছলৈ',

    consolePlannerTitle: 'যাত্ৰা আৰু পথ পৰিকল্পনা',
    compareMode: 'তুলনা',
    safestMode: 'নিৰাপদ',
    fastestMode: 'দ্ৰুত',
    availableRoutes: 'উপলব্ধ পথ',
    whyRisk: 'বিপদ কিয়?',
    readRouteAloud: 'ভইচ গাইড',
    simRain: 'বৰষুণ',
    simLandslide: 'ভূমিস্খলন',
    simSpineCut: 'মূল বন্ধ',
    simReset: 'ৰিছেট',
    tripActiveBanner: 'ড্ৰাইভাৰ যাত্ৰা সক্ৰিয় · ভইচ আৰু সতৰ্কতা চালু',

    wClear: 'বতৰ মুকলি',
    wCloudy: 'ডাৱৰীয়া',
    wLightRain: 'পাতল বৰষুণ',
    wHeavyRain: 'প্ৰবল বৰষুণ',
    wFog: 'ঘন কুঁৱলী',

    voiceTitle: 'সাৰথি ভইচ সহায়ক',
    voiceIdleHint: 'মাইক টিপক বা তলৰ প্ৰশ্ন বাছনি কৰক',
    voiceListening: 'শুনি আছোঁ…',
    voiceSpeaking: 'সাৰথিয়ে কৈ আছে…',
    voiceQuickPrompts: 'টিপি সোধক',
    voiceReplay: 'আকৌ শুনক',

    regBadge: 'ডিজিলকাৰ কেৱাইচি · ড্ৰাইভাৰ পঞ্জীয়ন',
    regTitle: 'ট্ৰাক ড্ৰাইভাৰ পঞ্জীয়ন',
    regSub: 'ডিজিলকাৰ অনুজ্ঞাপত্ৰ পৰীক্ষণৰ সৈতে এবাৰ পঞ্জীয়ন কৰক। আপোনাৰ কোম্পানীয়ে লগে লগে প্ৰ’ফাইল পাব।',
    regStep1: 'ড্ৰাইভাৰ আৰু ট্ৰাক',
    regStep2: 'লাইচেঞ্চ আৰু KYC',
    regStep3: 'নিশ্চিত কৰক',
    regDoneTitle: 'ড্ৰাইভাৰ পঞ্জীয়ন সম্পূৰ্ণ',
    regViewAdmin: 'এডমিন প’ৰ্টেলত চাওক',
    regStartDriver: 'ড্ৰাইভাৰ মোড আৰম্ভ কৰক',

    repTitle: 'পথৰ বিপদ ৰিপোৰ্ট',
    repSub: 'ড্ৰাইভাৰসকলৰ বাবে তাৎক্ষণিক বিপদ ৰিপোৰ্ট। ৩০ ছেকেণ্ডত মেপ আপডেট হয়।',
    repCategory: 'বিপদৰ প্ৰকাৰ',
    repSeverity: 'পথৰ অৱস্থা',
    repPhoto: 'পথৰ ফটো যোগ কৰক',
    repNotes: 'অতিৰিক্ত তথ্য (ঐচ্ছিক)',
    repSubmit: 'ৰিপোৰ্ট পঠিয়াওক',
    repDoneTitle: 'ৰিপোৰ্ট নথিভুক্ত হ’ল',
    repAnother: 'আন এটা ৰিপোৰ্ট দিয়ক',

    adminBadge: 'লজিষ্টিকছ এডমিন প’ৰ্টেল',
    adminTitle: 'ফ্লীট GPS, AI MDVR আৰু ড্ৰাইভাৰ KYC',
    adminLiveGps: 'লাইভ GPS',
    adminDrivers: 'পঞ্জীভুক্ত ড্ৰাইভাৰ',
    adminAddDriver: 'ড্ৰাইভাৰ যোগ কৰক',
    adminTabLive: 'লাইভ ফ্লীট GPS আৰু AI ডেশ্বকেম',
    adminTabDrivers: 'ড্ৰাইভাৰ তালিকা আৰু ডিজিলকাৰ KYC',

    fleetTitle: 'ফ্লীট আৰু সতৰ্কবাণী',
    fleetStep: 'ফ্লীট আগবঢ়াওক (+৫)',
    fleetColVehicle: 'বাহন',
    fleetColCorridor: 'পথ',
    fleetColStatus: 'অৱস্থা',
    fleetColRisk: 'বিপদৰ স্তৰ',
    fleetColProgress: 'অগ্ৰগতি আৰু সময়',
    fleetColCargo: 'সামগ্ৰী / পথ',
  },

  bn: {
    navHome: 'হোম',
    navMap: 'ম্যাপ',
    navDriver: 'ড্রাইভার',
    navRegister: 'নিবন্ধন',
    navAdmin: 'অ্যাডমিন',
    navFleet: 'ফ্লিট',
    navReport: 'রিপোর্ট',
    installApp: 'অ্যাপ ইনস্টল',
    appInstalled: 'ইনস্টল হয়েছে',
    openConsole: 'লাইভ ম্যাপ',
    sarathi: 'সারথি',
    liveStatus: 'লাইভ',

    heroBadge: 'NH-06 লাইভ · উত্তর-পূর্ব ভারত',
    heroTitle1: 'রাস্তার অবস্থা জানুন,',
    heroTitleAccent: 'বিপদের আগেই।',
    heroSub: 'নিরাপদ পাহাড়ি পথ, সারথি ভয়েস সহায়ক, ডিজিলকার KYC এবং লাইভ ফ্লিট ড্যাশক্যাম এক অ্যাপে।',
    heroOpenMap: 'লাইভ ম্যাপ খুলুন',
    tileDriverSub: 'যাত্রা, SOS ও আবহাওয়া',
    tileKycSub: 'ডিজিলকার ও লাইসেন্স',
    tileAdminSub: 'লাইভ GPS ও ড্যাশক্যাম',
    tileVoiceTitle: 'সারথি ভয়েস',
    tileVoiceSub: '৫টি ভাষায় কথা বলুন',

    driverBadge: 'ড্রাইভার সঙ্গী · NH-6',
    driverTitle: 'নিরাপদ যাত্রা পরিকল্পনা করুন',
    planTripTitle: 'যাত্রার তথ্য দিন',
    fromLabel: 'কোথা থেকে শুরু',
    toLabel: 'কোথায় যাবেন',
    routePrefLabel: 'রাস্তা বাছুন',
    prefSafest: 'সবচেয়ে নিরাপদ',
    prefBalanced: 'ভারসাম্যপূর্ণ',
    prefFastest: 'সবচেয়ে দ্রুত',
    startTripBtn: 'যাত্রা শুরু ও লাইভ ম্যাপ খুলুন',
    listenAloud: 'কণ্ঠে নির্দেশনা শুনুন',
    speakingNow: 'বলছে…',
    talkToSarathi: 'ট্যাপ করুন ও সারথিকে বলুন',
    talkSub: 'টাইপ করতে হবে না · সরাসরি কথা বলুন',
    safeSpeed: 'নিরাপদ গতি',
    wetMountain: 'পাহাড়ে ধীরে চালান',
    timeLeft: 'আনুমানিক সময়',
    nextRest: 'পরবর্তী পেট্রল / ধাবা',
    nongpohStop: 'নংপো বিশ্রামস্থল',
    weatherAhead: 'সামনের রাস্তার আবহাওয়া',
    reportHazard: 'রাস্তা বন্ধ জানান',
    openFullMap: 'সম্পূর্ণ ম্যাপ',
    sosPolice: 'জরুরি ১১২',
    sosHighway: 'হাইওয়ে সাহায্য ১০৩৩',
    shareGps: 'GPS শেয়ার করুন',
    gpsCopied: 'GPS লোকেশন কপি হয়েছে',
    signalClear: 'সামনের রাস্তা পরিষ্কার আছে',
    signalRain: 'সামনে বৃষ্টি — ধীরে চালান',
    signalBlocked: 'রাস্তা বন্ধ — নিরাপদ বাইপাস নিন',
    signalClearSub: 'NH-6 পথে আপনার যাত্রা নিরাপদ।',
    signalRainSub: 'শিলং পাহাড়ে বৃষ্টি ও কুয়াশা আছে। ফগ লাইট জ্বালান।',
    signalBlockedSub: 'সামনে ভূমিধস হয়েছে। নিরাপদ বিকল্প পথ সক্রিয়।',

    disclaimerTitle: 'যাত্রার আগের নিরাপত্তা সতর্কতা',
    disclaimerBody: 'গাড়ি চালানোর আগে এই পাহাড়ি নিরাপত্তা নির্দেশগুলো নিশ্চিত করুন:',
    disclaimerCheck1: 'মেঘালয় ও আসামের পাহাড়ে বৃষ্টি ও ভূমিধস হঠাৎ হতে পারে।',
    disclaimerCheck2: 'বৃষ্টি বা কুয়াশায় গতি ৩৫–৪০ কিমি/ঘণ্টায় রাখুন।',
    disclaimerCheck3: 'গাড়ি চালানোর সময় টাইপ করবেন না — সারথি ভয়েস ব্যবহার করুন।',
    disclaimerConfirm: 'বুঝেছি — লাইভ ম্যাপ খুলুন',
    disclaimerCancel: 'ফিরে যান',

    consolePlannerTitle: 'যাত্রা ও পথ পরিকল্পনা',
    compareMode: 'তুলনা',
    safestMode: 'নিরাপদ',
    fastestMode: 'দ্রুত',
    availableRoutes: 'উপলব্ধ পথ',
    whyRisk: 'বিপদ কেন?',
    readRouteAloud: 'ভয়েস গাইড',
    simRain: 'বৃষ্টি',
    simLandslide: 'ভূমিধস',
    simSpineCut: 'মূল বন্ধ',
    simReset: 'রিসেট',
    tripActiveBanner: 'ড্রাইভার যাত্রা চালু · ভয়েস ও সতর্কতা সক্রিয়',

    wClear: 'আকাশ পরিষ্কার',
    wCloudy: 'মেঘলা',
    wLightRain: 'হালকা বৃষ্টি',
    wHeavyRain: 'ভারী বৃষ্টি',
    wFog: 'ঘন কুয়াশা',

    voiceTitle: 'সারথি ভয়েস সহায়ক',
    voiceIdleHint: 'মাইক চাপুন বা নিচের প্রশ্ন বেছে নিন',
    voiceListening: 'শুনছি…',
    voiceSpeaking: 'সারথি বলছে…',
    voiceQuickPrompts: 'ট্যাপ করে জিজ্ঞাসা করুন',
    voiceReplay: 'আবার শুনুন',

    regBadge: 'ডিজিলকার কেওয়াইসি · ড্রাইভার নিবন্ধন',
    regTitle: 'ট্রাক ড্রাইভার নিবন্ধন',
    regSub: 'ডিজিলকার লাইসেন্স যাচাইয়ের মাধ্যমে একবার নিবন্ধন করুন। আপনার কোম্পানি সাথে সাথে যাচাইকৃত প্রোফাইল পাবে।',
    regStep1: 'ড্রাইভার ও ট্রাক',
    regStep2: 'লাইসেন্স ও KYC',
    regStep3: 'নিশ্চিত করুন',
    regDoneTitle: 'ড্রাইভার নিবন্ধিত হয়েছে',
    regViewAdmin: 'অ্যাডমিন পোর্টালে দেখুন',
    regStartDriver: 'ড্রাইভার মোড শুরু করুন',

    repTitle: 'রাস্তার বিপদ রিপোর্ট',
    repSub: 'ড্রাইভার ও হাইওয়ে প্যাট্রোলের জন্য দ্রুত রিপোর্ট। ৩০ সেকেন্ডে ম্যাপ আপডেট।',
    repCategory: 'বিপদের ধরন',
    repSeverity: 'রাস্তার অবস্থা',
    repPhoto: 'রাস্তার ছবি যুক্ত করুন',
    repNotes: 'অতিরিক্ত নোট (ঐচ্ছিক)',
    repSubmit: 'রিপোর্ট জমা দিন',
    repDoneTitle: 'রিপোর্ট যাচাই হয়েছে',
    repAnother: 'আরেকটি রিপোর্ট দিন',

    adminBadge: 'লজিস্টিকস অ্যাডমিন পোর্টাল',
    adminTitle: 'ফ্লিট GPS, AI MDVR ও ড্রাইভার KYC',
    adminLiveGps: 'লাইভ GPS',
    adminDrivers: 'নিবন্ধিত ড্রাইভার',
    adminAddDriver: 'ড্রাইভার যোগ করুন',
    adminTabLive: 'লাইভ ফ্লিট GPS ও AI ড্যাশক্যাম',
    adminTabDrivers: 'ড্রাইভার তালিকা ও ডিজিলকার KYC',

    fleetTitle: 'ফ্লিট ও সতর্কতা',
    fleetStep: 'ফ্লিট এগোন (+৫)',
    fleetColVehicle: 'গাড়ি',
    fleetColCorridor: 'রুট',
    fleetColStatus: 'অবস্থা',
    fleetColRisk: 'ঝুঁকির স্তর',
    fleetColProgress: 'অগ্রগতি ও সময়',
    fleetColCargo: 'পণ্য / রুট',
  },

  ne: {
    navHome: 'गृह',
    navMap: 'नक्सा',
    navDriver: 'चालक',
    navRegister: 'दर्ता',
    navAdmin: 'एडमिन',
    navFleet: 'फ्लीट',
    navReport: 'रिपोर्ट',
    installApp: 'एप इन्स्टल',
    appInstalled: 'एप इन्स्टल छ',
    openConsole: 'लाइभ नक्सा',
    sarathi: 'सारथी',
    liveStatus: 'लाइभ',

    heroBadge: 'NH-06 लाइभ · उत्तर-पूर्व भारत',
    heroTitle1: 'सडकको अवस्था जान्नुहोस्,',
    heroTitleAccent: 'खतरा आउनुअघि।',
    heroSub: 'सुरक्षित पहाडी मार्ग, सारथी आवाज सहायक, डिजिलकर KYC र लाइभ फ्लीट ड्यासक्याम एउटै एपमा।',
    heroOpenMap: 'लाइभ नक्सा खोल्नुहोस्',
    tileDriverSub: 'यात्रा, SOS र मौसम',
    tileKycSub: 'डिजिलकर र लाइसेन्स',
    tileAdminSub: 'लाइभ GPS र ड्यासक्याम',
    tileVoiceTitle: 'सारथी आवाज',
    tileVoiceSub: '५ भाषामा बोल्नुहोस्',

    driverBadge: 'चालक साथी · NH-6',
    driverTitle: 'सुरक्षित यात्रा योजना बनाउनुहोस्',
    planTripTitle: 'यात्रा विवरण भर्नुहोस्',
    fromLabel: 'कहाँबाट सुरु',
    toLabel: 'कहाँ जाने',
    routePrefLabel: 'मार्ग छान्नुहोस्',
    prefSafest: 'सबैभन्दा सुरक्षित',
    prefBalanced: 'सन्तुलित',
    prefFastest: 'सबैभन्दा छिटो',
    startTripBtn: 'यात्रा सुरु र लाइभ नक्सा खोल्नुहोस्',
    listenAloud: 'आवाजमा सूचना सुन्नुहोस्',
    speakingNow: 'बोल्दैछ…',
    talkToSarathi: 'थिच्नुहोस् र सारथीसँग बोल्नुहोस्',
    talkSub: 'टाइप गर्नु पर्दैन · सिधै बोल्नुहोस्',
    safeSpeed: 'सुरक्षित गति',
    wetMountain: 'पहाडमा बिस्तारै चलाउनुहोस्',
    timeLeft: 'अनुमानित समय',
    nextRest: 'अर्को पेट्रोल / विश्राम',
    nongpohStop: 'नोंगपोह विश्रामस्थल',
    weatherAhead: 'अगाडिको सडकको मौसम',
    reportHazard: 'सडक अवरोध बताउनुहोस्',
    openFullMap: 'पूरा नक्सा',
    sosPolice: 'आपतकालीन ११२',
    sosHighway: 'हाईवे मद्दत १०३३',
    shareGps: 'GPS पठाउनुहोस्',
    gpsCopied: 'GPS लोकेसन कपी भयो',
    signalClear: 'अगाडि सडक सफा छ',
    signalRain: 'अगाडि वर्षा छ — बिस्तारै चलाउनुहोस्',
    signalBlocked: 'सडक बन्द छ — सुरक्षित बाइपास लिनुहोस्',
    signalClearSub: 'NH-6 मा तपाईंको यात्रा सुरक्षित छ।',
    signalRainSub: 'शिलङ पहाडमा वर्षा र कुहिरो छ। फग लाइट बाल्नुहोस्।',
    signalBlockedSub: 'अगाडि पहिरो गएको छ। सुरक्षित वैकल्पिक मार्ग सक्रिय छ।',

    disclaimerTitle: 'यात्रा अघिको सुरक्षा चेतावनी',
    disclaimerBody: 'गाडी चलाउनुअघि यी पहाडी सुरक्षा नियमहरू ध्यान दिनुहोस्:',
    disclaimerCheck1: 'मेघालय र असमका पहाडमा वर्षा र पहिरो अचानक आउन सक्छ।',
    disclaimerCheck2: 'वर्षा वा कुहिरोमा गति ३५–४० किमी/घण्टा राख्नुहोस्।',
    disclaimerCheck3: 'गाडी चलाउँदा टाइप नगर्नुहोस् — सारथी आवाज प्रयोग गर्नुहोस्।',
    disclaimerConfirm: 'बुझें — लाइभ नक्सा खोल्नुहोस्',
    disclaimerCancel: 'पछाडि',

    consolePlannerTitle: 'यात्रा र मार्ग योजना',
    compareMode: 'तुलना',
    safestMode: 'सुरक्षित',
    fastestMode: 'छिटो',
    availableRoutes: 'उपलब्ध मार्गहरू',
    whyRisk: 'खतरा किन?',
    readRouteAloud: 'आवाज गाइड',
    simRain: 'वर्षा',
    simLandslide: 'पहिरो',
    simSpineCut: 'मुख्य बन्द',
    simReset: 'रिसेट',
    tripActiveBanner: 'चालक यात्रा सक्रिय · आवाज र खतरा अलर्ट चालू',

    wClear: 'मौसम सफा',
    wCloudy: 'बादल लागेको',
    wLightRain: 'हल्का वर्षा',
    wHeavyRain: 'भारी वर्षा',
    wFog: 'बाक्लो कुहिरो',

    voiceTitle: 'सारथी आवाज सहायक',
    voiceIdleHint: 'माइक थिच्नुहोस् वा तलको प्रश्न छान्नुहोस्',
    voiceListening: 'सुन्दैछु…',
    voiceSpeaking: 'सारथी बोल्दैछ…',
    voiceQuickPrompts: 'थिचेर सोध्नुहोस्',
    voiceReplay: 'फेरि सुन्नुहोस्',

    regBadge: 'डिजिलकर केवाईसी · चालक दर्ता',
    regTitle: 'ट्रक चालक दर्ता',
    regSub: 'डिजिलकर लाइसेन्स प्रमाणीकरणसहित एकपटक दर्ता गर्नुहोस्। तपाईंको कम्पनीले तुरुन्त प्रमाणित प्रोफाइल पाउनेछ।',
    regStep1: 'चालक र ट्रक',
    regStep2: 'लाइसेन्स र KYC',
    regStep3: 'पुष्टि गर्नुहोस्',
    regDoneTitle: 'चालक दर्ता पूरा भयो',
    regViewAdmin: 'एडमिन पोर्टलमा हेर्नुहोस्',
    regStartDriver: 'चालक मोड सुरु गर्नुहोस्',

    repTitle: 'सडक खतरा रिपोर्ट',
    repSub: 'चालक र राजमार्ग टोलीका लागि छिटो रिपोर्ट। ३० सेकेन्डमा नक्सा अपडेट।',
    repCategory: 'खतराको प्रकार',
    repSeverity: 'सडकको अवस्था',
    repPhoto: 'सडकको फोटो जोड्नुहोस्',
    repNotes: 'थप विवरण (वैकल्पिक)',
    repSubmit: 'रिपोर्ट पठाउनुहोस्',
    repDoneTitle: 'रिपोर्ट दर्ता भयो',
    repAnother: 'अर्को रिपोर्ट पठाउनुहोस्',

    adminBadge: 'लजिस्टिक्स एडमिन पोर्टल',
    adminTitle: 'फ्लीट GPS, AI MDVR र चालक KYC',
    adminLiveGps: 'लाइभ GPS',
    adminDrivers: 'दर्ता भएका चालक',
    adminAddDriver: 'चालक थप्नुहोस्',
    adminTabLive: 'लाइभ फ्लीट GPS र AI ड्यासक्याम',
    adminTabDrivers: 'चालक सूची र डिजिलकर KYC',

    fleetTitle: 'फ्लीट र अलर्टहरू',
    fleetStep: 'फ्लीट अगाडि बढाउनुहोस् (+५)',
    fleetColVehicle: 'गाडी',
    fleetColCorridor: 'मार्ग',
    fleetColStatus: 'अवस्था',
    fleetColRisk: 'खतरा स्तर',
    fleetColProgress: 'प्रगति र समय',
    fleetColCargo: 'सामान / मार्ग',
  },
};

export function formatWeatherLocalized(raw: string, t: UIStrings): string {
  const key = raw.toLowerCase().replace(/_/g, ' ');
  if (key.includes('heavy') || key.includes('storm') || key.includes('thunder')) return t.wHeavyRain;
  if (key.includes('rain') || key.includes('shower') || key.includes('drizzle')) return t.wLightRain;
  if (key.includes('fog') || key.includes('mist')) return t.wFog;
  if (key.includes('cloud')) return t.wCloudy;
  return t.wClear;
}
