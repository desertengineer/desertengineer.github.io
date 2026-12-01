(() => {
  'use strict';

  const REPO_BASE = 'https://raw.githubusercontent.com/3worksmoulay-lab/TriviaData/main';
  const INITIAL_SCORE = 0;

  /* ============================================================================
   * COLORED DIMENSION / MISSION ICONS (SVG)
   * ========================================================================== */
  const MISSION_DIMENSION_ICONS = {
    m1: {
      dimClass: 'dim-1',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2">
        <polygon points="5 3 19 12 5 21 5 3" fill="rgba(255,255,255,0.28)"></polygon>
      </svg>`
    },
    m2: {
      dimClass: 'dim-2',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fef9c3" stroke-width="2.2">
        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" fill="rgba(254,249,195,0.32)"></polygon>
      </svg>`
    },
    m3: {
      dimClass: 'dim-3',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#f3e8ff" stroke-width="2.2">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path>
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path>
        <path d="M4 22h16"></path>
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path>
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path>
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" fill="rgba(243,232,255,0.25)"></path>
      </svg>`
    },
    m4: {
      dimClass: 'dim-4',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#ecfdf5" stroke-width="2.2">
        <circle cx="12" cy="12" r="10" fill="rgba(236,253,245,0.2)"></circle>
        <line x1="2" y1="12" x2="22" y2="12"></line>
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
      </svg>`
    },
    m5: {
      dimClass: 'dim-5',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fdf2f8" stroke-width="2.2">
        <polygon points="12 2 22 8.5 12 15 2 8.5 12 2" fill="rgba(253,242,248,0.28)"></polygon>
        <polyline points="2 15.5 12 22 22 15.5"></polyline>
      </svg>`
    },
    m6: {
      dimClass: 'dim-6',
      svg: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fefce8" stroke-width="2.2">
        <circle cx="12" cy="12" r="9" fill="rgba(254,252,232,0.22)"></circle>
        <circle cx="12" cy="12" r="4"></circle>
        <line x1="12" y1="1" x2="12" y2="5"></line>
        <line x1="12" y1="19" x2="12" y2="23"></line>
      </svg>`
    }
  };

  /* ============================================================================
   * ADVERTISER PLACEHOLDER CONFIGURATION
   * ========================================================================== */
  const AD_CONFIG = {
    bypassQuestionAd: {
      placementId: 'PLACEHOLDER_TV_BYPASS_PLACEMENT_ID',
      provider: 'PLACEHOLDER_AD_PROVIDER',
      rewarded: true,
      pointDeltaOnBypass: 0
    }
  };

  function triggerAdPlaceholder(adSpec, onComplete) {
    if (typeof onComplete === 'function') {
      onComplete({
        placementId: adSpec.placementId,
        provider: adSpec.provider,
        verified: true
      });
    }
  }

  /* ============================================================================
   * LEVEL PACKS CONFIGURATION (10 PACKS: #1 UNLOCKED, #2=500, +500 PER PACK)
   * ========================================================================== */
  const LEVEL_PACKS = Array.from({ length: 10 }, (_, idx) => {
    const packNum = idx + 1;
    return {
      id: packNum,
      requiredScore: packNum === 1 ? 0 : (packNum - 1) * 500
    };
  });

  function getLevelCompletionBonus(level) {
    const clamped = Math.max(1, Math.min(10, Number(level) || 1));
    return 200 + (clamped - 1) * 75;
  }

  const LANGUAGE_META = {
    En: { name: 'English', flagFile: 'En.png', dir: 'ltr' },
    Es: { name: 'Español', flagFile: 'Es.png', dir: 'ltr' },
    Fr: { name: 'Français', flagFile: 'Fr.png', dir: 'ltr' },
    Ar: { name: 'العربية', flagFile: 'Ar.png', dir: 'rtl' }
  };

  const DEFAULT_APP_JSON = {
    appName: 'Geography Trivia',
    version: '1.0',
    defaultLanguage: 'En',
    supportedLanguages: ['En', 'Es', 'Fr', 'Ar'],
    directories: {
      app: 'Geography_Trivia_App',
      appAssets: 'Geography_Trivia_App/assets',
      bonusGamesIcons: 'Geography_Trivia_App/BonusGamesIcons',
      commons: 'Commons',
      audio: 'Commons/Audio',
      backgrounds: 'Commons/Backgrounds',
      langFlags: 'Commons/LangFlags',
      achievements: 'Commons/Achievements',
      levelPacksIcons: 'Commons/LevelPacksIcons',
      topics: 'Topics'
    },
    assets: {
      appIcon: 'App_icon.png',
      favIcon: 'favicon.png',
      ambientMusic: 'ambient1.mp3'
    },
    selectedTopics: ['landmarks', 'flags', 'capitals']
  };

  const DEFAULT_STRINGS = {
    En: {
      appTitle: 'GEOGRAPHY TRIVIA',
      settingsTitle: 'SETTINGS & INFO',
      sfxMute: 'SFX Audio',
      ambientMute: 'Ambient Music',
      sfxVolume: 'SFX Volume',
      ambientVolume: 'Ambient Volume',
      ourGames: 'Our Games',
      privacyPolicy: 'Privacy Policy',
      selectLanguage: 'Select Language',
      notifications: 'NOTIFICATIONS',
      play: 'PLAY',
      bonusGames: 'BONUS GAMES',
      missions: 'MISSIONS',
      leaderboard: 'LEADERBOARD',
      footer: 'Bekeirat Software - 2026',
      home: 'HOME',
      backToPlay: 'PLAY',
      level: 'LEVEL',
      score: 'SCORE',
      loadingQuiz: 'Loading Trivia Data...',
      defaultPrompt: 'Identify this geography feature:',
      tvBypass: 'SKIP',
      levelPacksTitle: 'LEVEL PACKS',
      packLabel: 'Level Pack',
      unlockedLabel: 'Unlocked • Tap to Open',
      collectToUnlock: 'Collect {score} pts to unlock',
      missionGo: 'GO',
      missionDone: 'DONE',
      statusCompleted: 'Completed',
      statusPending: 'In Progress',
      personalBest: 'YOUR BEST SCORE',
      maxLevel: 'MAX LEVEL REACHED'
    },
    Es: {
      appTitle: 'TRIVIA GEOGRÁFICA',
      settingsTitle: 'AJUSTES E INFO',
      sfxMute: 'Audio SFX',
      ambientMute: 'Música Ambiental',
      sfxVolume: 'Volumen SFX',
      ambientVolume: 'Volumen Ambiental',
      ourGames: 'Nuestros Juegos',
      privacyPolicy: 'Política de Privacidad',
      selectLanguage: 'Seleccionar Idioma',
      notifications: 'NOTIFICACIONES',
      play: 'JUGAR',
      bonusGames: 'JUEGOS EXTRA',
      missions: 'MISIONES',
      leaderboard: 'CLASIFICACIÓN',
      footer: 'Bekeirat Software - 2026',
      home: 'INICIO',
      backToPlay: 'JUGAR',
      level: 'NIVEL',
      score: 'PUNTOS',
      loadingQuiz: 'Cargando preguntas...',
      defaultPrompt: 'Identifica este elemento geográfico:',
      tvBypass: 'OMITIR',
      levelPacksTitle: 'PAQUETES DE NIVEL',
      packLabel: 'Paquete',
      unlockedLabel: 'Desbloqueado • Toca para abrir',
      collectToUnlock: 'Reúne {score} pts para desbloquear',
      missionGo: 'IR',
      missionDone: 'HECHO',
      statusCompleted: 'Completada',
      statusPending: 'En progreso',
      personalBest: 'MEJOR PUNTUACIÓN',
      maxLevel: 'NIVEL MÁXIMO'
    },
    Fr: {
      appTitle: 'TRIVIA GÉOGRAPHIE',
      settingsTitle: 'PARAMÈTRES & INFOS',
      sfxMute: 'Audio SFX',
      ambientMute: 'Musique Ambiante',
      sfxVolume: 'Volume SFX',
      ambientVolume: 'Volume Ambiant',
      ourGames: 'Nos Jeux',
      privacyPolicy: 'Politique de Confidentialité',
      selectLanguage: 'Choisir la Langue',
      notifications: 'NOTIFICATIONS',
      play: 'JOUER',
      bonusGames: 'JEUX BONUS',
      missions: 'MISSIONS',
      leaderboard: 'CLASSEMENT',
      footer: 'Bekeirat Software - 2026',
      home: 'ACCUEIL',
      backToPlay: 'JOUER',
      level: 'NIVEAU',
      score: 'SCORE',
      loadingQuiz: 'Chargement des données...',
      defaultPrompt: 'Identifiez ce lieu géographique :',
      tvBypass: 'PASSER',
      levelPacksTitle: 'PACKS DE NIVEAU',
      packLabel: 'Pack Niveau',
      unlockedLabel: 'Débloqué • Appuyez pour ouvrir',
      collectToUnlock: 'Collectez {score} pts pour débloquer',
      missionGo: 'ALLER',
      missionDone: 'TERMINÉ',
      statusCompleted: 'Terminée',
      statusPending: 'En cours',
      personalBest: 'MEILLEUR SCORE',
      maxLevel: 'NIVEAU MAX'
    },
    Ar: {
      appTitle: 'تريفيا الجغرافيا',
      settingsTitle: 'الإعدادات والمعلومات',
      sfxMute: 'المؤثرات الصوتية',
      ambientMute: 'الموسيقى الخلفية',
      sfxVolume: 'مستوى المؤثرات',
      ambientVolume: 'مستوى الموسيقى',
      ourGames: 'ألعابنا',
      privacyPolicy: 'سياسة الخصوصية',
      selectLanguage: 'اختر اللغة',
      notifications: 'الإشعارات',
      play: 'العب',
      bonusGames: 'ألعاب إضافية',
      missions: 'المهام',
      leaderboard: 'لوحة الصدارة',
      footer: 'Bekeirat Software - 2026',
      home: 'الرئيسية',
      backToPlay: 'العب',
      level: 'المستوى',
      score: 'النقاط',
      loadingQuiz: 'جارٍ تحميل الأسئلة...',
      defaultPrompt: 'حدد هذا المعلم الجغرافي:',
      tvBypass: 'تخطٍ',
      levelPacksTitle: 'حزم المستويات',
      packLabel: 'حزمة المستوى',
      unlockedLabel: 'مفتوحة • اضغط للفتح',
      collectToUnlock: 'اجمع {score} نقطة للفتح',
      missionGo: 'ابدأ',
      missionDone: 'مكتمل',
      statusCompleted: 'مكتملة',
      statusPending: 'قيد التنفيذ',
      personalBest: 'أعلى نقاطك',
      maxLevel: 'أقصى مستوى'
    }
  };

  let appConfig = structuredClone(DEFAULT_APP_JSON);
  let stringsTable = structuredClone(DEFAULT_STRINGS);
  let activeLang = 'En';
  let activePackNumber = 1;

  const STORAGE_KEY = 'DraftbitDeviceVariables_GeoTrivia_v9';

  const DEFAULT_DEVICE_VARS = {
    currentLevel: 1,
    currentScore: INITIAL_SCORE,
    highScore: INITIAL_SCORE,
    maxLevelReached: 1,
    levelBonusPoints: 0,
    completedLevels: [],
    sfxMuted: false,
    sfxVolume: 80,
    ambientMuted: false,
    ambientVolume: 45,
    missions: [
      { id: 'm1', titleKey: 'play', reward: 10, completed: false },
      { id: 'm2', titleKey: 'bonusGames', reward: 15, completed: false },
      { id: 'm3', titleKey: 'leaderboard', reward: 20, completed: false },
      { id: 'm4', titleKey: 'selectLanguage', reward: 25, completed: false },
      { id: 'm5', titleKey: 'level', reward: 40, completed: false },
      { id: 'm6', titleKey: 'score', reward: 50, completed: false }
    ],
    leaderboard: [
      { name: 'AtlasMaster', score: 1200, level: 6, isPlayer: false },
      { name: 'GlobeTrotter', score: 850, level: 4, isPlayer: false },
      { name: 'CompassPro', score: 500, level: 3, isPlayer: false },
      { name: 'You', score: INITIAL_SCORE, level: 1, isPlayer: true }
    ]
  };

  let DeviceVars = loadDeviceVars();

  function loadDeviceVars() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_DEVICE_VARS);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_DEVICE_VARS),
        ...parsed,
        missions: DEFAULT_DEVICE_VARS.missions.map((defM) => {
          const savedM = Array.isArray(parsed.missions)
            ? parsed.missions.find((item) => item.id === defM.id)
            : null;
          return savedM ? { ...defM, completed: Boolean(savedM.completed) } : defM;
        })
      };
    } catch {
      return structuredClone(DEFAULT_DEVICE_VARS);
    }
  }

  function syncPlayerScore(newScore, newLevel) {
    if (typeof newScore === 'number') {
      DeviceVars.currentScore = Math.max(0, newScore);
      if (DeviceVars.currentScore > DeviceVars.highScore) {
        DeviceVars.highScore = DeviceVars.currentScore;
      }
    }
    if (typeof newLevel === 'number') {
      DeviceVars.currentLevel = Math.max(1, Math.min(10, newLevel));
      DeviceVars.maxLevelReached = Math.max(DeviceVars.maxLevelReached, DeviceVars.currentLevel);
    }
    const player = DeviceVars.leaderboard.find((e) => e.isPlayer);
    if (player) {
      player.score = Math.max(DeviceVars.currentScore, DeviceVars.highScore);
      player.level = Math.max(DeviceVars.currentLevel, DeviceVars.maxLevelReached);
    }
    DeviceVars.leaderboard.sort((a, b) => b.score - a.score || b.level - a.level);
  }

  function saveDeviceVars() {
    try {
      syncPlayerScore(DeviceVars.currentScore, DeviceVars.currentLevel);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DeviceVars));
    } catch {
      // Ignore storage errors
    }
  }

  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById('toast-banner');
    if (!el) return;
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  function capitalizeTopic(topic) {
    return topic.charAt(0).toUpperCase() + topic.slice(1).toLowerCase();
  }

  function encodeSeg(seg) {
    return encodeURIComponent(seg);
  }

  function encodePathSegments(pathStr) {
    return String(pathStr || '')
      .split('/')
      .filter(Boolean)
      .map(encodeSeg)
      .join('/');
  }

  function getCommonsAudioUrl(fileName) {
    const audioDir = appConfig.directories?.audio || 'Commons/Audio';
    return `${REPO_BASE}/${encodePathSegments(audioDir)}/${encodeSeg(fileName || 'ambient1.mp3')}`;
  }

  function getLevelPackIconUrl(packNum, ext = 'png') {
    const iconsDir = appConfig.directories?.levelPacksIcons || 'Commons/LevelPacksIcons';
    return `${REPO_BASE}/${encodePathSegments(iconsDir)}/${encodeSeg(`LevelPack_${packNum}.${ext}`)}`;
  }

  function getLangFlagUrl(langCode) {
    const meta = LANGUAGE_META[langCode] || LANGUAGE_META.En;
    return `${REPO_BASE}/${encodePathSegments(appConfig.directories.langFlags)}/${encodeSeg(meta.flagFile)}`;
  }

  function getTopicBgUrl(topic) {
    return `${REPO_BASE}/${encodePathSegments(appConfig.directories.topics)}/${encodeSeg(topic)}/${encodeSeg(`${topic}_bg.png`)}`;
  }

  function getTopicDataUrl(topic, langCode) {
    const fileName = `${langCode}${capitalizeTopic(topic)}Data.json`;
    return `${REPO_BASE}/${encodePathSegments(appConfig.directories.topics)}/${encodeSeg(topic)}/${encodeSeg(fileName)}`;
  }

  function resolveTopicImageUrl(topic, imageField) {
    if (!imageField) return '';
    if (imageField.startsWith('http') || imageField.startsWith('data:')) return imageField;
    return `${REPO_BASE}/${encodePathSegments(appConfig.directories.topics)}/${encodeSeg(topic)}/${encodeSeg(`${topic}_images`)}/${encodeSeg(imageField)}`;
  }

  function resolveLocalizedText(val, lang = activeLang, fallback = '') {
    if (val === undefined || val === null) return fallback;
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    if (typeof val === 'object') {
      return val[lang] || val[lang.toLowerCase()] || val[capitalizeTopic(lang)] || val.En || Object.values(val)[0] || fallback;
    }
    return fallback;
  }

  function resolveMediaAssetUrl(imagePath, defaultSubdir = 'BonusGamesIcons') {
    if (!imagePath) return '';
    const trimmed = String(imagePath).trim();
    if (
      /^https?:\/\//i.test(trimmed) ||
      trimmed.startsWith('./') ||
      trimmed.startsWith('../') ||
      trimmed.startsWith('/') ||
      trimmed.startsWith('data:')
    ) {
      return trimmed;
    }
    const appDir = appConfig.directories?.app || 'Geography_Trivia_App';
    const configuredDir =
      defaultSubdir === 'BonusGamesIcons'
        ? appConfig.directories?.bonusGamesIcons || `${appDir}/BonusGamesIcons`
        : appConfig.directories?.appAssets || `${appDir}/assets`;
    return `${REPO_BASE}/${encodePathSegments(configuredDir)}/${encodePathSegments(trimmed)}`;
  }

  /* ============================================================================
   * PRE-DECODED BITMAP CACHE & INSTANT DOM SWAP
   * ========================================================================== */
  const preloadedImgMap = new Map();

  function acquireDecodedImage(url) {
    if (!url) return Promise.resolve(null);
    if (preloadedImgMap.has(url)) {
      return preloadedImgMap.get(url).ready;
    }

    const img = new Image();
    img.decoding = 'sync';
    img.loading = 'eager';
    img.alt = 'Geography Clue';
    img.width = 600;
    img.height = 600;

    const ready = new Promise((resolve) => {
      const finish = () => {
        if (typeof img.decode === 'function') {
          img.decode().then(() => resolve(img)).catch(() => resolve(img));
        } else {
          resolve(img);
        }
      };
      if (img.complete && img.naturalWidth > 0) {
        finish();
      } else {
        img.onload = finish;
        img.onerror = () => resolve(img);
      }
    });

    img.src = url;
    preloadedImgMap.set(url, { img, ready });
    return ready;
  }

  function warmQueueImages(queue, startIndex) {
    if (!Array.isArray(queue) || !queue.length) return;
    const count = Math.min(queue.length, 5);
    for (let offset = 0; offset < count; offset++) {
      const q = queue[(startIndex + offset) % queue.length];
      if (q?.resolvedImage) {
        acquireDecodedImage(q.resolvedImage);
      }
    }
  }

  async function mountQuestionImage(url) {
    const box = document.getElementById('question-square-box');
    if (!box) return;

    if (!url) {
      const existing = document.getElementById('question-image');
      if (existing) existing.src = '';
      return;
    }

    const cached = preloadedImgMap.get(url);
    const decodedImg = cached ? await cached.ready : await acquireDecodedImage(url);

    let activeImg = document.getElementById('question-image');
    if (decodedImg && decodedImg.naturalWidth > 0) {
      const clone = decodedImg.cloneNode(true);
      clone.id = 'question-image';
      clone.decoding = 'sync';
      if (activeImg && activeImg.parentNode === box) {
        box.replaceChild(clone, activeImg);
      } else {
        box.appendChild(clone);
      }
    } else if (activeImg) {
      activeImg.src = url;
    }
  }

  function normalizeQuestion(rawItem, topic) {
    const rawLevel = Number(rawItem.Level ?? rawItem.level ?? 1);
    const level = Number.isFinite(rawLevel) ? Math.max(1, Math.min(10, Math.round(rawLevel))) : 1;
    const prompt = rawItem.Question ?? rawItem.prompt ?? t('defaultPrompt');
    const rawImg = rawItem['Image File'] ?? rawItem.image ?? '';

    let choices = rawItem.choices;
    if (!Array.isArray(choices) || choices.length === 0) {
      choices = [
        rawItem.Option1,
        rawItem.Option2,
        rawItem.Option3,
        rawItem.Option4
      ].filter((opt) => opt !== undefined && opt !== null);
    }

    let correctIndex = rawItem['Answer Indix'] ?? rawItem.answerIndex ?? rawItem.correctIndex;
    if (typeof correctIndex !== 'number') {
      const parsed = Number(correctIndex);
      if (!Number.isNaN(parsed)) {
        correctIndex = parsed;
      } else if (rawItem.Answer) {
        const foundIdx = choices.findIndex((c) => c === rawItem.Answer);
        correctIndex = foundIdx >= 0 ? foundIdx : 0;
      } else {
        correctIndex = 0;
      }
    }

    return {
      level,
      prompt,
      choices,
      correctIndex,
      topic,
      resolvedImage: resolveTopicImageUrl(topic, rawImg)
    };
  }

  async function safeFetchJson(url, fallback) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal, cache: 'no-cache' });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch {
      return fallback;
    }
  }

  /* ============================================================================
   * AUDIO ENGINE WITH FIRST-GESTURE AUTOPLAY UNLOCK
   * ========================================================================== */
  const ambientAudio = new Audio();
  ambientAudio.loop = true;
  let sfxCtx = null;

  function setupAmbientAutoplayUnlock() {
    const unlock = () => {
      if (!DeviceVars.ambientMuted && ambientAudio.src && ambientAudio.paused) {
        ambientAudio.play().then(() => {
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        }).catch(() => {});
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  function applyAudioSettings() {
    ambientAudio.muted = DeviceVars.ambientMuted;
    ambientAudio.volume = Math.max(0, Math.min(1, DeviceVars.ambientVolume / 100));

    if (!DeviceVars.ambientMuted && ambientAudio.src) {
      ambientAudio.play().catch(() => {});
    } else {
      ambientAudio.pause();
    }

    document.getElementById('sfx-mute-btn').textContent = DeviceVars.sfxMuted ? 'MUTED' : 'ON';
    document.getElementById('sfx-mute-btn').classList.toggle('muted', DeviceVars.sfxMuted);
    document.getElementById('sfx-volume-slider').value = DeviceVars.sfxVolume;
    document.getElementById('sfx-volume-val').textContent = `${DeviceVars.sfxVolume}%`;

    document.getElementById('ambient-mute-btn').textContent = DeviceVars.ambientMuted ? 'MUTED' : 'ON';
    document.getElementById('ambient-mute-btn').classList.toggle('muted', DeviceVars.ambientMuted);
    document.getElementById('ambient-volume-slider').value = DeviceVars.ambientVolume;
    document.getElementById('ambient-volume-val').textContent = `${DeviceVars.ambientVolume}%`;
  }

  function playSfx(freq = 520, type = 'sine', duration = 0.12) {
    if (DeviceVars.sfxMuted || DeviceVars.sfxVolume <= 0) return;
    try {
      if (!sfxCtx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        sfxCtx = new AudioCtx();
      }
      if (sfxCtx.state === 'suspended') sfxCtx.resume();
      const osc = sfxCtx.createOscillator();
      const gain = sfxCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, sfxCtx.currentTime);
      const vol = (DeviceVars.sfxVolume / 100) * 0.22;
      gain.gain.setValueAtTime(vol, sfxCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, sfxCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(sfxCtx.destination);
      osc.start();
      osc.stop(sfxCtx.currentTime + duration);
    } catch {
      // Ignore autoplay errors
    }
  }

  /* ============================================================================
   * LOCALIZATION WITH FALLBACKS
   * ========================================================================== */
  function t(key) {
    const langDict = stringsTable[activeLang] || {};
    const langFallback = DEFAULT_STRINGS[activeLang] || {};
    const enFallback = DEFAULT_STRINGS.En || {};
    return langDict[key] ?? langFallback[key] ?? enFallback[key] ?? key;
  }

  function applyLanguage(langCode) {
    activeLang = LANGUAGE_META[langCode] ? langCode : 'En';
    const meta = LANGUAGE_META[activeLang];
    document.documentElement.lang = activeLang.toLowerCase();
    document.documentElement.dir = meta.dir;

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });

    const flagImg = document.getElementById('active-lang-flag-img');
    flagImg.src = getLangFlagUrl(activeLang);
    document.getElementById('active-lang-code').textContent = activeLang.toUpperCase();

    renderMissionsScreen();
    renderLevelPacksScreen();
    if (!document.getElementById('screen-bonus').classList.contains('hidden')) {
      initBonusScreen();
    }
    if (!document.getElementById('screen-pack-games').classList.contains('hidden')) {
      initPackGamesScreen(activePackNumber);
    }
    if (!document.getElementById('screen-play').classList.contains('hidden')) {
      renderQuestion();
    }
  }

  function openLanguageModal() {
    playSfx(540, 'triangle', 0.09);
    const list = document.getElementById('language-options-list');
    list.innerHTML = '';

    const remaining = (appConfig.supportedLanguages || ['En', 'Es', 'Fr', 'Ar']).filter(
      (code) => code !== activeLang
    );

    remaining.forEach((code) => {
      const meta = LANGUAGE_META[code] || { name: code };
      const btn = document.createElement('button');
      btn.className = 'lang-choice-btn focusable';
      btn.innerHTML = `<img src="${getLangFlagUrl(code)}" alt="${meta.name}" /><span>${meta.name} (${code})</span>`;
      btn.addEventListener('click', () => {
        markMissionComplete('m4');
        applyLanguage(code);
        document.getElementById('language-modal').classList.add('hidden');
        buildLevelPoolsAndStart();
      });
      list.appendChild(btn);
    });

    document.getElementById('language-modal').classList.remove('hidden');
  }

  /* ============================================================================
   * LEVEL-BY-LEVEL MULTI-TOPIC SHUFFLED ENGINE (LEVELS 1..10, NO REPEATS)
   * ========================================================================== */
  let levelPools = {};
  let levelCursor = {};
  let answerLocked = false;

  function applyBackgroundTheme(topicName) {
    const bgLayer = document.getElementById('dynamic-bg-layer');
    if (topicName) {
      bgLayer.style.backgroundImage = `url("${getTopicBgUrl(topicName)}")`;
    } else {
      bgLayer.style.backgroundImage = 'none';
    }
  }

  function shuffleArray(arr) {
    const copy = arr.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  async function buildLevelPoolsAndStart() {
    const topics = Array.isArray(appConfig.selectedTopics) && appConfig.selectedTopics.length
      ? appConfig.selectedTopics
      : ['landmarks', 'flags', 'capitals'];

    const buckets = {};
    for (let lvl = 1; lvl <= 10; lvl++) {
      buckets[lvl] = [];
      levelCursor[lvl] = 0;
    }

    for (const topic of topics) {
      const url = getTopicDataUrl(topic, activeLang);
      const fetched = await safeFetchJson(url, []);
      if (Array.isArray(fetched) && fetched.length > 0) {
        fetched.forEach((rawItem) => {
          const q = normalizeQuestion(rawItem, topic);
          buckets[q.level].push(q);
        });
      }
    }

    for (let lvl = 1; lvl <= 10; lvl++) {
      levelPools[lvl] = shuffleArray(buckets[lvl]);
    }

    while (
      DeviceVars.currentLevel < 10 &&
      (levelPools[DeviceVars.currentLevel] || []).length === 0
    ) {
      DeviceVars.currentLevel += 1;
    }
    saveDeviceVars();

    const activeQueue = getActiveLevelQueue();
    if (activeQueue.length > 0) {
      await acquireDecodedImage(activeQueue[0].resolvedImage);
      warmQueueImages(activeQueue, 1);
    }
  }

  function getActiveLevelQueue() {
    const lvl = DeviceVars.currentLevel;
    return levelPools[lvl] || [];
  }

  async function initPlayScreen() {
    const loader = document.getElementById('quiz-loader');
    const card = document.getElementById('quiz-card');
    loader.classList.remove('hidden');
    card.classList.add('hidden');

    const hasAnyQuestions = Object.values(levelPools).some((arr) => arr && arr.length > 0);
    if (!hasAnyQuestions) {
      await buildLevelPoolsAndStart();
    }

    const queue = getActiveLevelQueue();
    const idx = levelCursor[DeviceVars.currentLevel] || 0;
    if (queue[idx]?.resolvedImage) {
      await acquireDecodedImage(queue[idx].resolvedImage);
      warmQueueImages(queue, idx + 1);
    }

    answerLocked = false;
    loader.classList.add('hidden');
    card.classList.remove('hidden');
    renderQuestion();
  }

  async function renderQuestion() {
    updateHud();
    const lvl = DeviceVars.currentLevel;
    const queue = getActiveLevelQueue();
    const idx = levelCursor[lvl] || 0;

    document.getElementById('level-progress-label').textContent =
      `Level ${lvl}: ${Math.min(idx + 1, queue.length)}/${queue.length}`;

    if (!queue.length) {
      document.getElementById('question-prompt').textContent = t('loadingQuiz');
      return;
    }

    const q = queue[idx];
    warmQueueImages(queue, idx + 1);
    applyBackgroundTheme(q.topic);

    document.getElementById('play-topic-badge').textContent = capitalizeTopic(q.topic);
    document.getElementById('question-prompt').textContent = q.prompt;

    await mountQuestionImage(q.resolvedImage);

    const grid = document.getElementById('choices-grid');
    grid.innerHTML = '';

    q.choices.forEach((choice, cIdx) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn focusable';
      btn.textContent = choice;
      btn.addEventListener('click', () => handleChoice(btn, cIdx, q.correctIndex));
      grid.appendChild(btn);
    });
  }

  function advanceAfterQuestion(deltaPoints) {
    syncPlayerScore(DeviceVars.currentScore + deltaPoints, DeviceVars.currentLevel);
    if (DeviceVars.currentScore >= 200) markMissionComplete('m6');

    const lvl = DeviceVars.currentLevel;
    const queue = getActiveLevelQueue();
    levelCursor[lvl] = (levelCursor[lvl] || 0) + 1;

    if (levelCursor[lvl] >= queue.length) {
      const bonus = getLevelCompletionBonus(lvl);
      if (!DeviceVars.completedLevels.includes(lvl)) {
        DeviceVars.completedLevels.push(lvl);
        DeviceVars.levelBonusPoints += bonus;
        syncPlayerScore(DeviceVars.currentScore + bonus, lvl);
        showToast(`🏆 Level ${lvl} Cleared! +${bonus} bonus pts`);
      } else {
        showToast(`Level ${lvl} completed across all topics!`);
      }

      markMissionComplete('m5');

      if (lvl < 10) {
        const nextLvl = lvl + 1;
        levelCursor[nextLvl] = 0;
        syncPlayerScore(DeviceVars.currentScore, nextLvl);
      } else {
        levelPools[10] = shuffleArray(levelPools[10]);
        levelCursor[10] = 0;
      }
    }

    const nextQueue = getActiveLevelQueue();
    const nextIdx = levelCursor[DeviceVars.currentLevel] || 0;
    if (nextQueue[nextIdx]?.resolvedImage) {
      acquireDecodedImage(nextQueue[nextIdx].resolvedImage);
      warmQueueImages(nextQueue, nextIdx + 1);
    }

    saveDeviceVars();
    updateHud();

    setTimeout(() => {
      answerLocked = false;
      renderQuestion();
    }, 220);
  }

  function handleChoice(btn, idx, correctIdx) {
    if (answerLocked) return;
    answerLocked = true;

    const buttons = document.querySelectorAll('#choices-grid .choice-btn');
    buttons.forEach((b) => (b.disabled = true));

    if (idx === correctIdx) {
      btn.classList.add('correct');
      playSfx(680, 'sine', 0.16);
      advanceAfterQuestion(10);
    } else {
      btn.classList.add('wrong');
      if (buttons[correctIdx]) buttons[correctIdx].classList.add('correct');
      playSfx(210, 'sawtooth', 0.22);
      advanceAfterQuestion(-3);
    }
  }

  function handleTvBypassQuestion() {
    if (answerLocked) return;
    answerLocked = true;
    playSfx(580, 'triangle', 0.12);

    triggerAdPlaceholder(AD_CONFIG.bypassQuestionAd, () => {
      showToast('📺 Video ad complete: Question bypassed.');
      advanceAfterQuestion(AD_CONFIG.bypassQuestionAd.pointDeltaOnBypass);
    });
  }

  function updateHud() {
    document.getElementById('play-level').textContent = DeviceVars.currentLevel;
    document.getElementById('play-score').textContent = DeviceVars.currentScore;
  }

  /* ============================================================================
   * LEVEL PACKS SCREEN (10 PACKS) & LEVEL PACK GAMES SCREEN (8 CARDS)
   * ========================================================================== */
  function isPackUnlocked(pack) {
    return pack.id === 1 || DeviceVars.currentScore >= pack.requiredScore;
  }

  function renderLevelPacksScreen() {
    const grid = document.getElementById('level-packs-grid');
    if (!grid) return;

    const scoreEl = document.getElementById('packs-current-score');
    if (scoreEl) scoreEl.textContent = DeviceVars.currentScore;

    grid.innerHTML = '';
    LEVEL_PACKS.forEach((pack) => {
      const unlocked = isPackUnlocked(pack);
      const card = document.createElement('div');
      card.className = `pack-card focusable ${unlocked ? 'unlocked' : 'locked'}`;
      card.tabIndex = 0;

      const img = document.createElement('img');
      img.className = 'pack-icon-img';
      img.alt = `${t('packLabel')} ${pack.id}`;
      img.loading = 'eager';
      img.decoding = 'async';
      img.dataset.fallbackStage = 'png';
      img.onerror = () => {
        if (img.dataset.fallbackStage === 'png') {
          img.dataset.fallbackStage = 'jpg';
          img.src = getLevelPackIconUrl(pack.id, 'jpg');
        } else if (img.dataset.fallbackStage === 'jpg') {
          img.dataset.fallbackStage = 'webp';
          img.src = getLevelPackIconUrl(pack.id, 'webp');
        } else {
          img.style.display = 'none';
        }
      };
      img.src = getLevelPackIconUrl(pack.id, 'png');

      const title = document.createElement('div');
      title.className = 'pack-title';
      title.textContent = `${t('packLabel')} ${pack.id}`;

      const status = document.createElement('div');
      status.className = 'pack-status-prompt';
      status.textContent = unlocked
        ? t('unlockedLabel')
        : t('collectToUnlock').replace('{score}', pack.requiredScore);

      card.appendChild(img);
      card.appendChild(title);
      card.appendChild(status);

      const handleSelect = () => {
        if (!unlocked) {
          playSfx(240, 'sawtooth', 0.14);
          showToast(t('collectToUnlock').replace('{score}', pack.requiredScore));
          return;
        }
        activePackNumber = pack.id;
        navigateTo('screen-pack-games');
      };

      card.addEventListener('click', handleSelect);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSelect();
        }
      });

      grid.appendChild(card);
    });
  }

  function extractPackGames(fetched, packNum) {
    if (!fetched) return [];
    if (Array.isArray(fetched)) {
      const packEntry = fetched.find(
        (entry) => Number(entry?.pack ?? entry?.level ?? entry?.id) === packNum
      );
      if (packEntry && Array.isArray(packEntry.games)) {
        return packEntry.games;
      }
      const start = (packNum - 1) * 8;
      const slice = fetched.slice(start, start + 8);
      return slice.length > 0 ? slice : fetched.slice(0, 8);
    }
    if (typeof fetched === 'object') {
      const directMatch =
        fetched[`LevelPack_${packNum}`] ||
        fetched[`pack_${packNum}`] ||
        fetched[String(packNum)];
      if (Array.isArray(directMatch)) return directMatch;

      if (Array.isArray(fetched.packs)) {
        const found = fetched.packs.find(
          (entry) => Number(entry?.pack ?? entry?.level ?? entry?.id) === packNum
        );
        if (found && Array.isArray(found.games)) return found.games;
        if (fetched.packs[packNum - 1]?.games) return fetched.packs[packNum - 1].games;
      }

      if (Array.isArray(fetched.games)) {
        const start = (packNum - 1) * 8;
        const slice = fetched.games.slice(start, start + 8);
        return slice.length > 0 ? slice : fetched.games.slice(0, 8);
      }
    }
    return [];
  }

  async function initPackGamesScreen(packNum) {
    const grid = document.getElementById('pack-games-grid');
    if (!grid) return;

    const heading = document.getElementById('pack-games-heading');
    if (heading) heading.textContent = `${t('packLabel').toUpperCase()} ${packNum}`;

    grid.innerHTML = '';

    const appDir = appConfig.directories?.app || 'Geography_Trivia_App';
    const candidates = [
      `${REPO_BASE}/${encodePathSegments(appDir)}/level_packs.json`,
      `${REPO_BASE}/level_packs.json`,
      `./${encodePathSegments(appDir)}/level_packs.json`,
      './level_packs.json'
    ];

    let fetched = null;
    for (const url of candidates) {
      const res = await safeFetchJson(url, null);
      if (res) {
        fetched = res;
        break;
      }
    }

    const gamesList = extractPackGames(fetched, packNum);

    for (let i = 0; i < 8; i++) {
      const game = gamesList[i] || {
        title: `${t('packLabel')} ${packNum} • Game ${i + 1}`,
        image: '',
        url: 'https://bekeiratsoftwares.com/pages/games.html'
      };

      const card = document.createElement('div');
      card.className = 'pack-game-card focusable';
      card.tabIndex = 0;

      const gameTitle = resolveLocalizedText(game.title, activeLang, `Game ${i + 1}`);
      const imgSrc = resolveMediaAssetUrl(game.image, 'appAssets');

      const img = document.createElement('img');
      img.className = 'pack-game-thumb';
      img.alt = gameTitle;
      if (imgSrc) {
        img.onerror = () => {
          img.style.display = 'none';
        };
        img.src = imgSrc;
      } else {
        img.style.display = 'none';
      }

      const title = document.createElement('div');
      title.className = 'pack-game-title';
      title.textContent = gameTitle;

      card.appendChild(img);
      card.appendChild(title);

      const openGame = () => {
        openExternalLink(game.url || 'https://bekeiratsoftwares.com/pages/games.html');
      };
      card.addEventListener('click', openGame);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openGame();
        }
      });

      grid.appendChild(card);
    }
  }

  /* ============================================================================
   * BONUS GAMES, MISSIONS (COLORED DIMENSIONS) & LEADERBOARD
   * ========================================================================== */
  async function fetchBonusGamesList() {
    const appDir = appConfig.directories?.app || 'Geography_Trivia_App';
    const primaryTopic = appConfig.selectedTopics?.[0] || 'landmarks';
    const candidates = [
      `${REPO_BASE}/${encodePathSegments(appDir)}/bonus_games.json`,
      `${REPO_BASE}/bonus_games.json`,
      `${REPO_BASE}/${encodePathSegments(appConfig.directories.topics)}/${encodeSeg(primaryTopic)}/bonus_games.json`,
      `./${encodePathSegments(appDir)}/bonus_games.json`,
      './bonus_games.json'
    ];

    for (const url of candidates) {
      const fetched = await safeFetchJson(url, null);
      if (Array.isArray(fetched) && fetched.length > 0) return fetched;
      if (Array.isArray(fetched?.games) && fetched.games.length > 0) return fetched.games;
    }
    return [];
  }

  async function initBonusScreen() {
    const grid = document.getElementById('bonus-grid');
    if (!grid) return;
    grid.innerHTML = '';

    const rawGames = await fetchBonusGamesList();
    const list = rawGames.slice(0, 12);

    for (let i = 0; i < 12; i++) {
      const game = list[i] || {
        title: `${t('bonusGames')} #${i + 1}`,
        description: '',
        image: '',
        url: 'https://bekeiratsoftwares.com/pages/games.html',
        isPlaceholder: true
      };

      const card = document.createElement('div');
      card.className = 'bonus-card focusable';
      card.tabIndex = 0;

      const gameTitle = resolveLocalizedText(game.title, activeLang, `${t('bonusGames')} #${i + 1}`);
      const gameDesc = resolveLocalizedText(game.description, activeLang, '');
      const imgSrc = resolveMediaAssetUrl(game.image, 'BonusGamesIcons');

      const topRow = document.createElement('div');
      topRow.className = 'bonus-card-top';

      const imgBox = document.createElement('div');
      imgBox.className = 'bonus-card-img-box';

      const img = document.createElement('img');
      img.alt = gameTitle;
      if (imgSrc) {
        img.onerror = () => {
          img.style.display = 'none';
        };
        img.src = imgSrc;
      } else {
        img.style.display = 'none';
      }
      imgBox.appendChild(img);

      const descBox = document.createElement('div');
      descBox.className = 'bonus-card-desc-box';
      descBox.textContent = gameDesc || gameTitle;

      topRow.appendChild(imgBox);
      topRow.appendChild(descBox);

      const titleBar = document.createElement('div');
      titleBar.className = 'bonus-card-title-bar';
      titleBar.textContent = gameTitle;

      card.appendChild(topRow);
      card.appendChild(titleBar);

      const openGame = () => {
        if (game.isPlaceholder) return;
        markMissionComplete('m2');
        openExternalLink(game.url || 'https://bekeiratsoftwares.com/pages/games.html');
      };
      card.addEventListener('click', openGame);
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openGame();
        }
      });

      grid.appendChild(card);
    }
  }

  function markMissionComplete(id) {
    const m = DeviceVars.missions.find((item) => item.id === id);
    if (m && !m.completed) {
      m.completed = true;
      const pts = Number(m.reward) || 10;
      syncPlayerScore(DeviceVars.currentScore + pts, DeviceVars.currentLevel);
      saveDeviceVars();
      updateHud();
      renderMissionsScreen();
      showToast(`🎯 Mission complete! +${pts} ${t('score')}`);
    }
  }

  function renderMissionsScreen() {
    const list = document.getElementById('missions-list');
    if (!list) return;
    list.innerHTML = '';

    const items = DeviceVars.missions.slice(0, 6);
    const doneCount = items.filter((m) => m.completed).length;
    document.getElementById('missions-progress-badge').textContent = `${doneCount} / 6`;

    items.forEach((m) => {
      const strip = document.createElement('div');
      strip.className = 'mission-strip';

      const dimSpec = MISSION_DIMENSION_ICONS[m.id] || MISSION_DIMENSION_ICONS.m1;
      const thumb = document.createElement('div');
      thumb.className = `mission-thumb ${dimSpec.dimClass}`;
      thumb.setAttribute('aria-hidden', 'true');
      thumb.innerHTML = dimSpec.svg;

      const info = document.createElement('div');
      info.className = 'mission-info';
      info.innerHTML = `
        <div class="mission-title">${t(m.titleKey)}</div>
        <div class="mission-status">${m.completed ? t('statusCompleted') : t('statusPending')}</div>
      `;

      const rewardBadge = document.createElement('span');
      rewardBadge.className = 'mission-reward-pill';
      rewardBadge.textContent = `+${m.reward} ${t('score')}`;

      const btn = document.createElement('button');
      btn.className = `mission-action-btn focusable ${m.completed ? 'completed' : ''}`;
      btn.textContent = m.completed ? t('missionDone') : t('missionGo');
      btn.addEventListener('click', () => {
        playSfx(560, 'sine', 0.1);
        if (!m.completed) navigateTo('screen-play');
      });

      strip.appendChild(thumb);
      strip.appendChild(info);
      strip.appendChild(rewardBadge);
      strip.appendChild(btn);
      list.appendChild(strip);
    });
  }

  function renderLeaderboardScreen() {
    saveDeviceVars();
    document.getElementById('lb-personal-best').textContent = DeviceVars.highScore;
    document.getElementById('lb-max-level').textContent = DeviceVars.maxLevelReached;

    const list = document.getElementById('leaderboard-list');
    list.innerHTML = '';

    DeviceVars.leaderboard.forEach((entry, i) => {
      const row = document.createElement('div');
      row.className = `lb-row ${entry.isPlayer ? 'player-row' : ''}`;
      row.innerHTML = `
        <span class="lb-rank">#${i + 1}</span>
        <span class="lb-name">${entry.name}</span>
        <div class="lb-meta">
          <div><strong>${entry.score}</strong></div>
          <small>${t('level')} ${entry.level}</small>
        </div>
      `;
      list.appendChild(row);
    });
  }

  /* ============================================================================
   * NAVIGATION & EVENT BINDINGS
   * ========================================================================== */
  function openExternalLink(url) {
    playSfx(520, 'triangle', 0.09);
    try {
      if (window.Windows?.System?.Launcher) {
        const uri = new window.Windows.Foundation.Uri(url);
        window.Windows.System.Launcher.launchUriAsync(uri);
        return;
      }
    } catch {
      // Fallback
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  function navigateTo(screenId) {
    playSfx(450, 'sine', 0.08);
    document.querySelectorAll('.screen').forEach((sec) => {
      sec.classList.add('hidden');
      sec.classList.remove('active');
    });

    const target = document.getElementById(screenId);
    if (target) {
      target.classList.remove('hidden');
      target.classList.add('active');
    }

    const bannerSlot = document.getElementById('banner-ad-slot');

    if (screenId === 'screen-home') {
      document.body.classList.add('landing-light-mode');
      document.body.classList.remove('subscreen-mode');
      if (bannerSlot) bannerSlot.classList.add('hidden');
      applyBackgroundTheme(null);
    } else {
      document.body.classList.remove('landing-light-mode');
      document.body.classList.add('subscreen-mode');
      if (bannerSlot) bannerSlot.classList.remove('hidden');
    }

    if (screenId === 'screen-play') {
      markMissionComplete('m1');
      initPlayScreen();
    } else if (screenId === 'screen-bonus') {
      initBonusScreen();
    } else if (screenId === 'screen-missions') {
      renderMissionsScreen();
    } else if (screenId === 'screen-leaderboard') {
      markMissionComplete('m3');
      renderLeaderboardScreen();
    } else if (screenId === 'screen-level-packs') {
      renderLevelPacksScreen();
    } else if (screenId === 'screen-pack-games') {
      initPackGamesScreen(activePackNumber);
    }
  }

  function bindEvents() {
    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.getAttribute('data-nav')));
    });

    document.getElementById('open-level-packs-btn').addEventListener('click', () => {
      navigateTo('screen-level-packs');
    });

    document.getElementById('tv-bypass-btn').addEventListener('click', handleTvBypassQuestion);

    const drawer = document.getElementById('side-drawer');
    const backdrop = document.getElementById('drawer-backdrop');
    document.getElementById('open-drawer-btn').addEventListener('click', () => {
      playSfx(420, 'sine', 0.08);
      drawer.classList.add('open');
      backdrop.classList.remove('hidden');
    });
    const closeDrawer = () => {
      drawer.classList.remove('open');
      backdrop.classList.add('hidden');
    };
    document.getElementById('close-drawer-btn').addEventListener('click', closeDrawer);
    backdrop.addEventListener('click', closeDrawer);

    document.querySelectorAll('[data-external-url]').forEach((btn) => {
      btn.addEventListener('click', () => openExternalLink(btn.getAttribute('data-external-url')));
    });

    document.getElementById('lang-flag-btn').addEventListener('click', openLanguageModal);
    document.getElementById('close-lang-btn').addEventListener('click', () => {
      document.getElementById('language-modal').classList.add('hidden');
    });

    document.getElementById('open-notif-btn').addEventListener('click', () => {
      playSfx(500, 'sine', 0.08);
      document.getElementById('notifications-modal').classList.remove('hidden');
    });
    document.getElementById('close-notif-btn').addEventListener('click', () => {
      document.getElementById('notifications-modal').classList.add('hidden');
    });

    document.getElementById('sfx-mute-btn').addEventListener('click', () => {
      DeviceVars.sfxMuted = !DeviceVars.sfxMuted;
      saveDeviceVars();
      applyAudioSettings();
    });
    document.getElementById('sfx-volume-slider').addEventListener('input', (e) => {
      DeviceVars.sfxVolume = Number(e.target.value);
      saveDeviceVars();
      applyAudioSettings();
    });
    document.getElementById('ambient-mute-btn').addEventListener('click', () => {
      DeviceVars.ambientMuted = !DeviceVars.ambientMuted;
      saveDeviceVars();
      applyAudioSettings();
    });
    document.getElementById('ambient-volume-slider').addEventListener('input', (e) => {
      DeviceVars.ambientVolume = Number(e.target.value);
      saveDeviceVars();
      applyAudioSettings();
    });

    document.getElementById('reset-scores-btn').addEventListener('click', () => {
      DeviceVars.currentScore = INITIAL_SCORE;
      DeviceVars.highScore = INITIAL_SCORE;
      DeviceVars.currentLevel = 1;
      DeviceVars.maxLevelReached = 1;
      DeviceVars.levelBonusPoints = 0;
      DeviceVars.completedLevels = [];
      DeviceVars.missions.forEach((m) => {
        m.completed = false;
      });
      const p = DeviceVars.leaderboard.find((e) => e.isPlayer);
      if (p) {
        p.score = INITIAL_SCORE;
        p.level = 1;
      }
      saveDeviceVars();
      renderLeaderboardScreen();
      renderLevelPacksScreen();
      renderMissionsScreen();
      updateHud();
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeDrawer();
        document.getElementById('language-modal').classList.add('hidden');
        document.getElementById('notifications-modal').classList.add('hidden');
      }
    });
  }

  /* ============================================================================
   * 120 FPS CANVAS & XBOX GAMEPAD LOOP
   * ========================================================================== */
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  const GEO_ICONS = ['🌍', '🧭', '🗺️', '🏔️', '🗼', '🚩'];
  let flyingIcons = [];
  let ringOffset = 0;
  let lastGpPoll = 0;
  let gpIdx = 0;

  function resizeBgCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function initFlyingIcons() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    flyingIcons = Array.from({ length: 14 }, (_, idx) => ({
      symbol: GEO_ICONS[idx % GEO_ICONS.length],
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 1.4,
      vy: (Math.random() - 0.5) * 1.4,
      size: 20 + Math.random() * 14,
      alpha: 0.24 + Math.random() * 0.22
    }));
  }

  function pollGamepad(now) {
    if (now - lastGpPoll < 160) return;
    const gp = navigator.getGamepads ? navigator.getGamepads()[0] : null;
    if (!gp) return;

    const focusables = Array.from(document.querySelectorAll('.focusable')).filter(
      (el) => el.offsetParent !== null && !el.disabled
    );
    if (!focusables.length) return;

    const prev = gp.buttons[12]?.pressed || gp.buttons[14]?.pressed || gp.axes[1] < -0.5;
    const next = gp.buttons[13]?.pressed || gp.buttons[15]?.pressed || gp.axes[1] > 0.5;
    const selectBtn = gp.buttons[0]?.pressed;
    const backBtn = gp.buttons[1]?.pressed;

    if (prev || next) {
      focusables.forEach((el) => el.classList.remove('gamepad-focus'));
      gpIdx = (gpIdx + (next ? 1 : -1) + focusables.length) % focusables.length;
      focusables[gpIdx].classList.add('gamepad-focus');
      focusables[gpIdx].focus();
      lastGpPoll = now;
    } else if (selectBtn) {
      focusables[gpIdx]?.click();
      lastGpPoll = now;
    } else if (backBtn) {
      navigateTo('screen-home');
      lastGpPoll = now;
    }
  }

  function loop120Fps(now) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.hypot(cx, cy);
    const isLight = document.body.classList.contains('landing-light-mode');

    ctx.clearRect(0, 0, w, h);

    ringOffset = (ringOffset + 1.15) % 88;
    ctx.lineWidth = 1.6;
    for (let r = maxR - ringOffset; r > 26; r -= 88) {
      const ratio = r / maxR;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = isLight
        ? `rgba(2, 132, 199, ${(1 - ratio) * 0.24})`
        : `rgba(147, 197, 253, ${(1 - ratio) * 0.26})`;
      ctx.stroke();
    }

    for (let i = 0; i < flyingIcons.length; i++) {
      const ic = flyingIcons[i];
      ic.x += ic.vx;
      ic.y += ic.vy;
      if (ic.x < -40) ic.x = w + 40;
      if (ic.x > w + 40) ic.x = -40;
      if (ic.y < -40) ic.y = h + 40;
      if (ic.y > h + 40) ic.y = -40;

      ctx.save();
      ctx.globalAlpha = ic.alpha;
      ctx.font = `${ic.size}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ic.symbol, ic.x, ic.y);
      ctx.restore();
    }

    pollGamepad(now);
    requestAnimationFrame(loop120Fps);
  }

  /* ============================================================================
   * BOOTSTRAP
   * ========================================================================== */
  async function bootstrapApp() {
    resizeBgCanvas();
    initFlyingIcons();
    bindEvents();

    const remoteApp = await safeFetchJson(`${REPO_BASE}/Geography_Trivia_App/app.json`, DEFAULT_APP_JSON);
    appConfig = {
      ...DEFAULT_APP_JSON,
      ...(remoteApp || {}),
      directories: { ...DEFAULT_APP_JSON.directories, ...(remoteApp?.directories || {}) },
      assets: { ...DEFAULT_APP_JSON.assets, ...(remoteApp?.assets || {}) }
    };

    const remoteStrings = await safeFetchJson(
      `${REPO_BASE}/${encodePathSegments(appConfig.directories.app)}/strings.json`,
      DEFAULT_STRINGS
    );
    stringsTable = { ...DEFAULT_STRINGS, ...(remoteStrings || {}) };

    applyLanguage('En');

    const heroImg = document.getElementById('hero-app-icon');
    if (appConfig.assets?.appIcon) {
      heroImg.src = `${REPO_BASE}/${encodePathSegments(appConfig.directories.appAssets)}/${encodeSeg(appConfig.assets.appIcon)}`;
    }

    const favEl = document.getElementById('dynamic-favicon');
    if (favEl && appConfig.assets?.favIcon) {
      favEl.href = `${REPO_BASE}/${encodePathSegments(appConfig.directories.appAssets)}/${encodeSeg(appConfig.assets.favIcon)}`;
    }

    ambientAudio.src = getCommonsAudioUrl(appConfig.assets?.ambientMusic || 'ambient1.mp3');
    setupAmbientAutoplayUnlock();
    applyAudioSettings();
    updateHud();

    buildLevelPoolsAndStart();

    requestAnimationFrame(loop120Fps);

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  window.addEventListener('resize', resizeBgCanvas);
  window.addEventListener('DOMContentLoaded', bootstrapApp);
})();