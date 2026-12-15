import { AppLanguage } from '../types/video';

export interface TranslationStrings {
  appName: string;
  appTagline: string;
  tabs: {
    home: string;
    categories: string;
    search: string;
    settings: string;
  };
  feed: {
    allReels: string;
    loadingTitle: string;
    loadingSubtitle: string;
    errorTitle: string;
    tryAgain: string;
    emptyTitle: string;
    emptySubtitle: string;
    reloadFeed: string;
    loadingMore: string;
  };
  reel: {
    play: string;
    pause: string;
    muted: string;
    sound: string;
    full: string;
    saveMp4: string;
    ytOnly: string;
    share: string;
    youtube: string;
    loadingReel: string;
    embedErrorTitle: string;
    embedErrorSubtitle: string;
    watchOnYoutube: string;
  };
  categories: {
    title: string;
    subtitleCount: (count: number) => string;
    watchReels: string;
    allCategoriesName: string;
    allCategoriesDesc: string;
  };
  search: {
    title: string;
    placeholder: string;
    go: string;
    popularTitle: string;
    searching: string;
    noResults: (q: string) => string;
    playInReels: string;
    voiceListening: string;
    voiceUnsupported: string;
    voiceError: string;
    quickChips: string[];
  };
  share: {
    title: string;
    whatsappOptions: string;
    whatsapp: string;
    waBusiness: string;
    waStatus: string;
    morePlatforms: string;
    nativeShare: string;
    copyLink: string;
    copiedMessage: string;
    copyFailed: string;
    nativeUnsupported: string;
    mp4Ready: string;
    mp4BrowserUnsupported: string;
    youtubeLinkNotice: string;
    noMp4Error: string;
    fileShareUnsupported: string;
    waStatusSuccess: string;
    waStatusDownloaded: string;
    openWhatsappBtn: string;
    downloadingMp4: string;
    validatingMp4: string;
    openingShareSheet: string;
    shareCancelled: string;
    invalidMp4File: string;
    authorizedMp4Badge: string;
    youtubeSourceBadge: string;
    stagePreparing: string;
    stageChecking: string;
    stageDownloading: string;
    stageValidating: string;
    stagePreparingWa: string;
    stageOpened: string;
    stageFailed: string;
    retryBtn: string;
    cancelBtn: string;
  };
  settings: {
    title: string;
    subtitle: string;
    languageTitle: string;
    languageHint: string;
    english: string;
    tamil: string;
    playbackTitle: string;
    playbackHint: string;
    autoplayLabel: string;
    autoplayDesc: string;
    mutedLabel: string;
    mutedDesc: string;
    clearPrefs: string;
    prefsCleared: string;
  };
  categoryMap: Record<string, { name: string; description: string }>;
}

const EN: TranslationStrings = {
  appName: 'BhaktiReels',
  appTagline: 'Hindu Devotional Shorts',
  tabs: {
    home: 'Home',
    categories: 'Categories',
    search: 'Search',
    settings: 'Settings',
  },
  feed: {
    allReels: 'All Reels',
    loadingTitle: 'Fetching Sacred Reels...',
    loadingSubtitle: 'Loading Hindu devotional videos',
    errorTitle: 'Unable to Load Videos',
    tryAgain: 'Try Again',
    emptyTitle: 'No Devotional Reels Found',
    emptySubtitle: 'Try selecting another deity category or searching for a devotional song.',
    reloadFeed: 'Reload Feed',
    loadingMore: 'Loading more reels...',
  },
  reel: {
    play: 'Play',
    pause: 'Pause',
    muted: 'Muted',
    sound: 'Sound',
    full: 'Full',
    saveMp4: 'Save MP4',
    ytOnly: 'YT Only',
    share: 'Share',
    youtube: 'YouTube',
    loadingReel: 'Loading devotional reel...',
    embedErrorTitle: 'Unable to embed this video',
    embedErrorSubtitle: 'The uploader may restrict embedded playback.',
    watchOnYoutube: 'Watch on YouTube',
  },
  categories: {
    title: 'Sacred Categories',
    subtitleCount: (count) => `Explore ${count} Hindu devotional collections`,
    watchReels: 'Watch Reels',
    allCategoriesName: 'All Hindu Devotional',
    allCategoriesDesc: 'Watch devotional reels across all Hindu Gods, Goddesses & Temples',
  },
  search: {
    title: 'Search Devotional Reels',
    placeholder: 'Deity, song, temple, festival, aarti...',
    go: 'Go',
    popularTitle: 'Popular Devotional Searches',
    searching: 'Searching devotional videos...',
    noResults: (q) => `No Hindu devotional videos matched "${q}". Try another search term.`,
    playInReels: 'Play in Reels',
    voiceListening: 'Listening... Speak deity or temple name',
    voiceUnsupported: 'Voice search is not supported in this browser.',
    voiceError: 'Could not capture voice. Please try again.',
    quickChips: [
      'Lord Shiva',
      'Lord Murugan',
      'Vinayagar Songs',
      'Hanuman Chalisa',
      'Krishna Flute',
      'Tirupati Balaji',
      'Morning Suprabhatam',
      'Evening Aarti',
      'Navratri Durga',
      'Meenakshi Temple',
    ],
  },
  share: {
    title: 'Share Devotional Reel',
    whatsappOptions: 'WhatsApp Options',
    whatsapp: 'WhatsApp',
    waBusiness: 'WA Business',
    waStatus: 'WA Status (MP4)',
    morePlatforms: 'More Platforms',
    nativeShare: 'Native Share',
    copyLink: 'Copy Link',
    copiedMessage: 'YouTube link copied to clipboard.',
    copyFailed: 'Failed to copy link.',
    nativeUnsupported: 'Native Web Share is not supported on this browser. Use Copy Link.',
    mp4Ready:
      'Authorized MP4 ready. Tap WA Status (MP4) to share the actual video file via your device share sheet.',
    mp4BrowserUnsupported:
      'Authorized MP4 available, but this browser does not support Web Share file attachments. Use Save MP4 and post manually.',
    youtubeLinkNotice:
      'YouTube-sourced videos are shared via YouTube link. Actual MP4 file sharing to WhatsApp Status requires a separately authorized MP4 source.',
    noMp4Error:
      'YouTube videos cannot be converted into MP4 files. Only separately authorized MP4 sources can be shared as an MP4 video file to WhatsApp Status.',
    fileShareUnsupported:
      'Your current browser does not support direct MP4 file sharing. Save the MP4 and upload it to WhatsApp Status manually.',
    waStatusSuccess:
      'Select WhatsApp → My Status in your device share sheet to post the MP4 video.',
    waStatusDownloaded:
      'MP4 downloaded to your device! Open WhatsApp → Status and select the saved video from your Gallery.',
    openWhatsappBtn: 'Open WhatsApp',
    downloadingMp4: 'Downloading authorized MP4...',
    validatingMp4: 'Validating MP4 video file...',
    openingShareSheet: 'Opening share sheet...',
    shareCancelled: 'Sharing was cancelled.',
    invalidMp4File: 'The downloaded file is not a valid MP4 video.',
    authorizedMp4Badge: 'Authorized MP4',
    youtubeSourceBadge: 'YouTube Video',
    stagePreparing: '1. Preparing video...',
    stageChecking: '2. Checking download eligibility...',
    stageDownloading: '3. Downloading video...',
    stageValidating: '4. Validating MP4...',
    stagePreparingWa: '5. Preparing WhatsApp sharing...',
    stageOpened: '6. Sharing interface opened',
    stageFailed: '7. Download failed',
    retryBtn: 'Retry',
    cancelBtn: 'Cancel',
  },
  settings: {
    title: 'Settings',
    subtitle: 'Personal Hindu Devotional Reels preferences',
    languageTitle: 'Language',
    languageHint: 'Choose your preferred app language (English or Tamil)',
    english: 'English',
    tamil: 'தமிழ் (Tamil)',
    playbackTitle: 'Playback Preferences',
    playbackHint: 'Saved only in browser localStorage (no account or database).',
    autoplayLabel: 'Autoplay Active Reel',
    autoplayDesc: 'Automatically start playback when swiping to a reel',
    mutedLabel: 'Start Muted by Default',
    mutedDesc: 'Recommended for smooth browser autoplay policies',
    clearPrefs: 'Clear Local Preferences',
    prefsCleared: 'Local preferences cleared.',
  },
  categoryMap: {},
};

const TA: TranslationStrings = {
  appName: 'பக்தி ரீல்ஸ்',
  appTagline: 'இந்து பக்தி குறும்படங்கள்',
  tabs: {
    home: 'முகப்பு',
    categories: 'வகைகள்',
    search: 'தேடல்',
    settings: 'அமைப்புகள்',
  },
  feed: {
    allReels: 'அனைத்து ரீல்ஸ்',
    loadingTitle: 'பக்தி ரீல்ஸ் ஏற்றப்படுகிறது...',
    loadingSubtitle: 'இந்து பக்தி வீடியோக்கள் பெறப்படுகின்றன',
    errorTitle: 'வீடியோக்களை ஏற்ற முடியவில்லை',
    tryAgain: 'மீண்டும் முயற்சிக்கவும்',
    emptyTitle: 'பக்தி வீடியோக்கள் கிடைக்கவில்லை',
    emptySubtitle: 'வேறு தெய்வ வகையைத் தேர்ந்தெடுக்கவும் அல்லது பக்தி பாடலைத் தேடவும்.',
    reloadFeed: 'மீண்டும் ஏற்று',
    loadingMore: 'மேலும் ரீல்ஸ் ஏற்றப்படுகிறது...',
  },
  reel: {
    play: 'இயக்கு',
    pause: 'நிறுத்து',
    muted: 'ஒலியடக்கு',
    sound: 'ஒலி',
    full: 'முழுத்திரை',
    saveMp4: 'சேமி MP4',
    ytOnly: 'YT மட்டும்',
    share: 'பகிர்',
    youtube: 'யூடியூப்',
    loadingReel: 'பக்தி ரீல் ஏற்றப்படுகிறது...',
    embedErrorTitle: 'இந்த வீடியோவை இயக்க முடியவில்லை',
    embedErrorSubtitle: 'பதிவேற்றியவர் உட்பொதிந்த இயக்கத்தைத் தடுத்திருக்கலாம்.',
    watchOnYoutube: 'யூடியூபில் பார்க்கவும்',
  },
  categories: {
    title: 'புனித வகைகள்',
    subtitleCount: (count) => `${count} இந்து பக்தி தொகுப்புகளைப் பாருங்கள்`,
    watchReels: 'ரீல்ஸ் பார்க்க',
    allCategoriesName: 'அனைத்து இந்து பக்தி ரீல்ஸ்',
    allCategoriesDesc: 'அனைத்து இந்து தெய்வங்கள் மற்றும் கோவில்களின் பக்தி ரீல்ஸ்களைப் பாருங்கள்',
  },
  search: {
    title: 'பக்தி ரீல்ஸ் தேடல்',
    placeholder: 'தெய்வம், பாடல், கோவில், திருவிழா, ஆரத்தி...',
    go: 'தேடு',
    popularTitle: 'பிரபல பக்தி தேடல்கள்',
    searching: 'பக்தி வீடியோக்கள் தேடப்படுகின்றன...',
    noResults: (q) => `"${q}" என்பதற்கு பொருந்தும் பக்தி வீடியோக்கள் இல்லை.`,
    playInReels: 'ரீல்ஸில் இயக்கு',
    voiceListening: 'கேட்கிறது... தெய்வம் அல்லது கோவில் பெயரைச் சொல்லுங்கள்',
    voiceUnsupported: 'இந்த உலாவியில் குரல் தேடல் ஆதரிக்கப்படவில்லை.',
    voiceError: 'குரலைப் பெற முடியவில்லை. மீண்டும் முயற்சிக்கவும்.',
    quickChips: [
      'சிவபெருமான்',
      'முருகப்பெருமான்',
      'விநாயகர் பாடல்கள்',
      'ஹனுமான் சாலிசா',
      'கிருஷ்ணர் புல்லாங்குழல்',
      'திருப்பதி பாலாஜி',
      'காலை சுப்ரபாதம்',
      'மாலை ஆரத்தி',
      'நவராத்திரி துர்க்கை',
      'மதுரை மீனாட்சி கோவில்',
    ],
  },
  share: {
    title: 'பக்தி ரீலைப் பகிரவும்',
    whatsappOptions: 'வாட்ஸ்அப் விருப்பங்கள்',
    whatsapp: 'வாட்ஸ்அப்',
    waBusiness: 'WA பிசினஸ்',
    waStatus: 'WA ஸ்டேட்டஸ் (MP4)',
    morePlatforms: 'மேலும் தளங்கள்',
    nativeShare: 'சாதனப் பகிர்வு',
    copyLink: 'இணைப்பை நகலெடு',
    copiedMessage: 'யூடியூப் இணைப்பு நகலெடுக்கப்பட்டது.',
    copyFailed: 'இணைப்பை நகலெடுக்க முடியவில்லை.',
    nativeUnsupported: 'இந்த உலாவியில் நேரடி பகிர்வு ஆதரிக்கப்படவில்லை. இணைப்பை நகலெடுக்கவும்.',
    mp4Ready:
      'அங்கீகரிக்கப்பட்ட MP4 தயாராக உள்ளது. நேரடியாக வீடியோ கோப்பைப் பகிர WA ஸ்டேட்டஸ் (MP4) ஐத் தட்டவும்.',
    mp4BrowserUnsupported:
      'அங்கீகரிக்கப்பட்ட MP4 உள்ளது, ஆனால் இந்த உலாவி கோப்புப் பகிர்வை ஆதரிக்கவில்லை. MP4 பதிவிறக்கம் செய்து கைமுறையாகப் பதிவிடவும்.',
    youtubeLinkNotice:
      'யூடியூப் வீடியோக்கள் யூடியூப் இணைப்பாகப் பகிரப்படுகின்றன. வாட்ஸ்அப் ஸ்டேட்டஸில் MP4 கோப்பாகப் பகிர அங்கீகரிக்கப்பட்ட MP4 மூலம் தேவை.',
    noMp4Error:
      'யூடியூப் வீடியோக்களை MP4 கோப்புகளாக மாற்ற முடியாது. அங்கீகரிக்கப்பட்ட MP4 வீடியோ மூலங்கள் மட்டுமே வாட்ஸ்அப் ஸ்டேட்டஸில் MP4 வீடியோவாகப் பகிரப்படும்.',
    fileShareUnsupported:
      'இந்த உலாவி நேரடி MP4 கோப்புப் பகிர்வை ஆதரிக்கவில்லை. MP4 கோப்பைச் சேமித்து வாட்ஸ்அப் ஸ்டேட்டஸில் பதிவிடவும்.',
    waStatusSuccess:
      'உங்கள் சாதனப் பகிர்வுத் திரையில் WhatsApp → My Status என்பதைத் தேர்ந்தெடுத்துப் பதிவிடவும்.',
    waStatusDownloaded:
      'MP4 வீடியோ உங்கள் சாதனத்தில் பதிவிறக்கம் செய்யப்பட்டது! WhatsApp → Status சென்று கேலரியில் இருந்து அந்த வீடியோவைத் தேர்ந்தெடுக்கவும்.',
    openWhatsappBtn: 'வாட்ஸ்அப்பைத் திற',
    downloadingMp4: 'அங்கீகரிக்கப்பட்ட MP4 பதிவிறக்கப்படுகிறது...',
    validatingMp4: 'MP4 வீடியோ கோப்பு சரிபார்க்கப்படுகிறது...',
    openingShareSheet: 'பகிர்வுத் திரை திறக்கப்படுகிறது...',
    shareCancelled: 'பகிர்வு ரத்து செய்யப்பட்டது.',
    invalidMp4File: 'பதிவிறக்கம் செய்யப்பட்ட கோப்பு சரியான MP4 வீடியோ அல்ல.',
    authorizedMp4Badge: 'அங்கீகரிக்கப்பட்ட MP4',
    youtubeSourceBadge: 'யூடியூப் வீடியோ',
    stagePreparing: '1. வீடியோ தயாராகிறது...',
    stageChecking: '2. பதிவிறக்க தகுதி சரிபார்க்கப்படுகிறது...',
    stageDownloading: '3. வீடியோ பதிவிறக்கப்படுகிறது...',
    stageValidating: '4. MP4 சரிபார்க்கப்படுகிறது...',
    stagePreparingWa: '5. வாட்ஸ்அப் பகிர்வு தயாராகிறது...',
    stageOpened: '6. பகிர்வுத் திரை திறக்கப்பட்டது',
    stageFailed: '7. பதிவிறக்கம் தோல்வியடைந்தது',
    retryBtn: 'மீண்டும் முயற்சி',
    cancelBtn: 'ரத்து செய்',
  },
  settings: {
    title: 'அமைப்புகள்',
    subtitle: 'இந்து பக்தி ரீல்ஸ் தனிப்பட்ட விருப்பங்கள்',
    languageTitle: 'மொழி (Language)',
    languageHint: 'உங்கள் விருப்ப மொழியைத் தேர்ந்தெடுக்கவும் (English அல்லது தமிழ்)',
    english: 'English',
    tamil: 'தமிழ் (Tamil)',
    playbackTitle: 'இயக்க விருப்பங்கள்',
    playbackHint: 'உலாவி localStorage-ல் மட்டுமே சேமிக்கப்படும் (கணக்கு அல்லது தரவுத்தளம் இல்லை).',
    autoplayLabel: 'தானியங்கி இயக்கம்',
    autoplayDesc: 'புதிய ரீலுக்குச் செல்லும்போது தானாக இயக்கவும்',
    mutedLabel: 'தொடக்கத்தில் ஒலியடக்கம்',
    mutedDesc: 'உலாவியில் சீரான தானியங்கி இயக்கத்திற்குப் பரிந்துரைக்கப்படுகிறது',
    clearPrefs: 'உள்ளூர் விருப்பங்களை அழிக்கவும்',
    prefsCleared: 'உள்ளூர் விருப்பங்கள் அழிக்கப்பட்டன.',
  },
  categoryMap: {
    'lord-shiva': {
      name: 'சிவபெருமான் (Shiva)',
      description: 'புனித சிவன் கோவில்கள், ஓம் நமசிவாய மற்றும் மகாதேவ் தரிசனம்',
    },
    'lord-murugan': {
      name: 'முருகப்பெருமான்',
      description: 'பழனி, திருச்செந்தூர், சுவாமிமலை மற்றும் அறுபடை வீடு முருகன் தரிசனம்',
    },
    'lord-ganesha': {
      name: 'விநாயகர்',
      description: 'பிள்ளையார்பட்டி, திருச்சி மலைக்கோட்டை மற்றும் விநாயகர் கோவில்கள்',
    },
    'lord-parvati': {
      name: 'பார்வதி அம்மன்',
      description: 'மதுரை மீனாட்சி, காஞ்சி காமாட்சி மற்றும் பார்வதி அம்மன் கோவில்கள்',
    },
    'lord-shivan': {
      name: 'சிவன் கோவில்',
      description: 'திருவண்ணாமலை, சிதம்பரம், ராமேஸ்வரம் தமிழ் சிவன் கோவில் தரிசனம்',
    },
    'lord-karuppasamy': {
      name: 'கருப்பசாமி',
      description: 'அழகர் கோவில் பதினெட்டாம்படி கருப்பசாமி மற்றும் காவல் தெய்வ கோவில்கள்',
    },
    'lord-ayyappan': {
      name: 'ஐயப்பன்',
      description: 'சபரிமலை ஐயப்பன் தரிசனம், ஹரிவராசனம் மற்றும் கோவில் ரீல்ஸ்',
    },
    'lord-perumal': {
      name: 'பெருமாள்',
      description: 'ஸ்ரீரங்கம் ரங்கநாதர், திருப்பதி பாலாஜி மற்றும் பெருமாள் கோவில்கள்',
    },
    'lord-anjaneyar': {
      name: 'ஆஞ்சநேயர்',
      description: 'நாமக்கல் ஆஞ்சநேயர், சுசீந்திரம் மற்றும் அனுமன் கோவில் தரிசனம்',
    },
    'goddess-amman': {
      name: 'அம்மன் கோவில்',
      description: 'சமயபுரம் மாரியம்மன், பண்ணாரி அம்மன் மற்றும் காளியம்மன் கோவில்கள்',
    },
    'lord-ayyanar': {
      name: 'அய்யனார் & முனியாண்டி',
      description: 'தமிழ் கிராம காவல் தெய்வ கோவில்கள் — அய்யனார், முனீஸ்வரன், முனியாண்டி',
    },
    'temple-videos': {
      name: 'தமிழ் இந்து கோவில்கள்',
      description: 'பழமையான தமிழ்நாடு இந்து கோவில்கள், கோபுர தரிசனம் மற்றும் ஆரத்தி',
    },
  },
};

export function getTranslations(language: AppLanguage): TranslationStrings {
  return language === 'ta' ? TA : EN;
}
