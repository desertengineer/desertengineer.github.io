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
   * VAST REWARDED VIDEO CONFIGURATION & GOOGLE IMA CONTROLLER (MYBID.IO)
   * ========================================================================== */
  const AD_CONFIG = {
    vastLoadTimeoutMs: 12000,
    bypassQuestionAd: {
      placementId: '2032962',
      provider: 'mybid.io',
      vastTagUrl: 'https://vast.vstserv.com/vast?spot_id=2032962',
      rewarded: true,
      pointDeltaOnBypass: 0
    }
  };

  function logImaDiagnostic(stage, detail) {
    try {
      console.warn(`[VastAdController:${stage}]`, detail);
    } catch {
      // Ignore console errors
    }
  }

  function extractImaErrorInfo(adErrorEvent) {
    const err = adErrorEvent && typeof adErrorEvent.getError === 'function'
      ? adErrorEvent.getError()
      : adErrorEvent;
    return {
      code: err && typeof err.getErrorCode === 'function' ? err.getErrorCode() : null,
      type: err && typeof err.getType === 'function' ? err.getType() : null,
      vastErrorCode: err && typeof err.getVastErrorCode === 'function' ? err.getVastErrorCode() : null,
      message: err && typeof err.getMessage === 'function' ? err.getMessage() : String(err || 'Unknown IMA error')
    };
  }

  const VastAdController = {
    adDisplayContainer: null,
    adsLoader: null,
    adsManager: null,
    containerInitialized: false,
    isPlaying: false,
    completedAd: false,
    timeoutTimer: null,
    onResultCallback: null,

    bindControls() {
      const closeBtn = document.getElementById('vast-close-btn');
      if (closeBtn && !closeBtn.dataset.vastBound) {
        closeBtn.dataset.vastBound = '1';
        closeBtn.addEventListener('click', () => {
          this.finishAdFlow(false, 'closed_early');
        });
      }
    },

    setStatus(text) {
      const statusEl = document.getElementById('vast-ad-status');
      if (statusEl) statusEl.textContent = text;
    },

    cleanupSession() {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
      this.isPlaying = false;

      if (this.adsManager) {
        try {
          this.adsManager.destroy();
        } catch {
          // Ignore destroy errors
        }
        this.adsManager = null;
      }

      const videoEl = document.getElementById('vast-video-el');
      if (videoEl) {
        try {
          videoEl.pause();
          videoEl.removeAttribute('src');
          videoEl.load();
        } catch {
          // Ignore reset errors
        }
      }

      const modal = document.getElementById('vast-ad-modal');
      if (modal) modal.classList.add('hidden');

      // Resume game audio settings once overlay closes
      applyAudioSettings();
    },

    finishAdFlow(rewardEarned, reason) {
      if (!this.isPlaying) return;

      const cb = this.onResultCallback;
      this.onResultCallback = null;
      this.isPlaying = false;
      const earned = Boolean(rewardEarned && this.completedAd && reason === 'completed');
      logImaDiagnostic('finishAdFlow', { rewardEarned: earned, reason });
      this.cleanupSession();

      if (typeof cb === 'function') {
        cb({
          placementId: AD_CONFIG.bypassQuestionAd.placementId,
          provider: AD_CONFIG.bypassQuestionAd.provider,
          rewardEarned: earned,
          reason
        });
      }
    },

    requestAndPlay(adSpec, onResult) {
      if (this.isPlaying) return;

      this.bindControls();
      this.isPlaying = true;
      this.completedAd = false;
      this.onResultCallback = onResult;

      // Pause game background audio while ad modal is active
      ambientAudio.pause();

      const modal = document.getElementById('vast-ad-modal');
      const adContainer = document.getElementById('vast-ad-container');
      const videoEl = document.getElementById('vast-video-el');
      const stageEl = document.getElementById('vast-player-stage');

      if (!modal || !adContainer || !videoEl || !stageEl) {
        this.finishAdFlow(false, 'missing_dom_container');
        return;
      }

      // Fallback if IMA SDK failed to load or was blocked by an ad blocker
      if (!window.google || !window.google.ima) {
        logImaDiagnostic('sdk_missing', {
          origin: window.location.origin,
          href: window.location.href
        });
        this.finishAdFlow(false, 'ima_sdk_unavailable');
        return;
      }

      modal.classList.remove('hidden');
      this.setStatus(t('vastLoading'));

      // Timeout safeguard so a stalled VAST network call never locks gameplay
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = setTimeout(() => {
        if (this.isPlaying) {
          logImaDiagnostic('timeout', {
            vastTagUrl: adSpec.vastTagUrl,
            origin: window.location.origin
          });
          this.finishAdFlow(false, 'timeout');
        }
      }, AD_CONFIG.vastLoadTimeoutMs);

      try {
        if (!this.adDisplayContainer) {
          this.adDisplayContainer = new window.google.ima.AdDisplayContainer(adContainer, videoEl);
        }
        if (!this.containerInitialized) {
          // Must run synchronously inside user click gesture
          this.adDisplayContainer.initialize();
          this.containerInitialized = true;
        }

        if (!this.adsLoader) {
          this.adsLoader = new window.google.ima.AdsLoader(this.adDisplayContainer);

          this.adsLoader.addEventListener(
            window.google.ima.AdsManagerLoadedEvent.Type.ADS_MANAGER_LOADED,
            (loadedEvent) => this.onAdsManagerLoaded(loadedEvent, stageEl, videoEl),
            false
          );

          this.adsLoader.addEventListener(
            window.google.ima.AdErrorEvent.Type.AD_ERROR,
            (adErrorEvent) => {
              logImaDiagnostic('adsLoader.AD_ERROR', {
                ...extractImaErrorInfo(adErrorEvent),
                vastTagUrl: adSpec.vastTagUrl,
                origin: window.location.origin
              });
              this.finishAdFlow(false, 'ad_load_error');
            },
            false
          );
        } else {
          this.adsLoader.contentComplete();
        }

        const adsRequest = new window.google.ima.AdsRequest();
        adsRequest.adTagUrl = adSpec.vastTagUrl;
        adsRequest.linearAdSlotWidth = stageEl.clientWidth || 640;
        adsRequest.linearAdSlotHeight = stageEl.clientHeight || 360;
        adsRequest.nonLinearAdSlotWidth = stageEl.clientWidth || 640;
        adsRequest.nonLinearAdSlotHeight = stageEl.clientHeight || 150;

        logImaDiagnostic('requestAds', {
          vastTagUrl: adsRequest.adTagUrl,
          origin: window.location.origin,
          width: adsRequest.linearAdSlotWidth,
          height: adsRequest.linearAdSlotHeight
        });

        this.adsLoader.requestAds(adsRequest);
      } catch (err) {
        logImaDiagnostic('requestAndPlay.exception', {
          message: err && err.message ? err.message : String(err)
        });
        this.finishAdFlow(false, 'sdk_exception');
      }
    },

    onAdsManagerLoaded(loadedEvent, stageEl, videoEl) {
      if (!this.isPlaying) return;

      try {
        const renderingSettings = new window.google.ima.AdsRenderingSettings();
        renderingSettings.restoreCustomPlaybackStateOnAdBreakComplete = true;

        this.adsManager = loadedEvent.getAdsManager(videoEl, renderingSettings);
        logImaDiagnostic('ADS_MANAGER_LOADED', { hasAdsManager: Boolean(this.adsManager) });

        this.adsManager.addEventListener(
          window.google.ima.AdErrorEvent.Type.AD_ERROR,
          (adErrorEvent) => {
            logImaDiagnostic('adsManager.AD_ERROR', extractImaErrorInfo(adErrorEvent));
            this.finishAdFlow(false, 'playback_error');
          }
        );

        this.adsManager.addEventListener(
          window.google.ima.AdEvent.Type.STARTED,
          () => {
            clearTimeout(this.timeoutTimer);
            logImaDiagnostic('AdEvent.STARTED', 'Linear/non-linear ad playback started');
            this.setStatus(t('vastPlaying'));
          }
        );

        this.adsManager.addEventListener(
          window.google.ima.AdEvent.Type.SKIPPED,
          () => {
            logImaDiagnostic('AdEvent.SKIPPED', 'Ad skipped by user');
            this.finishAdFlow(false, 'skipped_by_user');
          }
        );

        this.adsManager.addEventListener(
          window.google.ima.AdEvent.Type.COMPLETE,
          () => {
            logImaDiagnostic('AdEvent.COMPLETE', 'Ad completed');
            this.completedAd = true;
          }
        );

        this.adsManager.addEventListener(
          window.google.ima.AdEvent.Type.ALL_ADS_COMPLETED,
          () => {
            logImaDiagnostic('AdEvent.ALL_ADS_COMPLETED', { completedAd: this.completedAd });
            this.finishAdFlow(this.completedAd, this.completedAd ? 'completed' : 'ended_incomplete');
          }
        );

        const width = stageEl.clientWidth || 640;
        const height = stageEl.clientHeight || 360;
        this.adsManager.init(width, height, window.google.ima.ViewMode.NORMAL);
        this.adsManager.start();
      } catch (err) {
        logImaDiagnostic('onAdsManagerLoaded.exception', {
          message: err && err.message ? err.message : String(err)
        });
        this.finishAdFlow(false, 'manager_init_error');
      }
    }
  };

  function triggerVastRewardedAd(adSpec, onComplete) {
    VastAdController.requestAndPlay(adSpec, onComplete);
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
    localDirectories: {
      jsons: 'jsons',
      assets: 'assets'
    },
    directories: {
      commons: 'Commons',
      audio: 'Commons/Audio',
      backgrounds: 'Commons/Backgrounds',
      langFlags: 'Commons/LangFlags',
      levelIcons: 'Commons/LevelIcons',
      levelPacksIcons: 'Commons/LevelPacksIcons',
      bonusGamesIcons: 'Commons/BonusGamesIcons',
      missionsIcons: 'Commons/MissionsIcons',
      rewardIcons: 'Commons/RewardIcons',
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
      aboutUs: 'About Us',
      ourGames: 'Our Games',
      privacyPolicy: 'Privacy Policy',
      selectLanguage: 'Select Language',
      notifications: 'NOTIFICATIONS',
      notif1: '🌍 Multi-topic level progression (Levels 1–10) is active.',
      notif2: '📦 Collect points to unlock all 10 Level Packs!',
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
      maxLevel: 'MAX LEVEL REACHED',
      topics: {
        landmarks: 'Landmarks',
        flags: 'Flags',
        capitals: 'Capitals',
        logos: 'Logos',
        people: 'People',
        players: 'Players'
      },
      levelProgress: 'Level {level}: {current}/{total}',
      levelClearedBonus: '🏆 Level {level} Cleared! +{bonus} bonus {score}',
      levelCompletedAllTopics: 'Level {level} completed across all topics!',
      levelClearedWithBypass: 'Level {level} cleared. Skipped questions do not earn the level bonus.',
      missionCompleteToast: '🎯 Mission complete! +{points} {score}',
      tvBypassToast: '📺 Video ad complete: Question bypassed.',
      vastLoading: 'Loading sponsored video...',
      vastPlaying: 'Watch full video to skip question',
      vastUnavailableToast: '⚠️ Video ad unavailable right now. Please try again.'
    },
    Es: {
      appTitle: 'TRIVIA GEOGRÁFICA',
      settingsTitle: 'AJUSTES E INFO',
      sfxMute: 'Audio SFX',
      ambientMute: 'Música Ambiental',
      sfxVolume: 'Volumen SFX',
      ambientVolume: 'Volumen Ambiental',
      aboutUs: 'Sobre Nosotros',
      ourGames: 'Nuestros Juegos',
      privacyPolicy: 'Política de Privacidad',
      selectLanguage: 'Seleccionar Idioma',
      notifications: 'NOTIFICACIONES',
      notif1: '🌍 La progresión por niveles y temas (1–10) está activa.',
      notif2: '📦 ¡Consigue puntos para desbloquear los 10 paquetes de niveles!',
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
      maxLevel: 'NIVEL MÁXIMO',
      topics: {
        landmarks: 'Monumentos',
        flags: 'Banderas',
        capitals: 'Capitales',
        logos: 'Logotipos',
        people: 'Personas',
        players: 'Jugadores'
      },
      levelProgress: 'Nivel {level}: {current}/{total}',
      levelClearedBonus: '🏆 ¡Nivel {level} completado! +{bonus} {score} extra',
      levelCompletedAllTopics: '¡Nivel {level} completado en todos los temas!',
      levelClearedWithBypass: 'Nivel {level} superado. Las preguntas omitidas no dan el bonus.',
      missionCompleteToast: '🎯 ¡Misión completada! +{points} {score}',
      tvBypassToast: '📺 Anuncio completado: Pregunta omitida.',
      vastLoading: 'Cargando video patrocinado...',
      vastPlaying: 'Mira el video completo para omitir',
      vastUnavailableToast: '⚠️ Anuncio de video no disponible. Inténtalo de nuevo.'
    },
    Fr: {
      appTitle: 'TRIVIA GÉOGRAPHIE',
      settingsTitle: 'PARAMÈTRES & INFOS',
      sfxMute: 'Audio SFX',
      ambientMute: 'Musique Ambiante',
      sfxVolume: 'Volume SFX',
      ambientVolume: 'Volume Ambiant',
      aboutUs: 'À Propos',
      ourGames: 'Nos Jeux',
      privacyPolicy: 'Politique de Confidentialité',
      selectLanguage: 'Choisir la Langue',
      notifications: 'NOTIFICATIONS',
      notif1: '🌍 La progression multi-thèmes (niveaux 1 à 10) est active.',
      notif2: '📦 Gagnez des points pour débloquer les 10 packs de niveaux !',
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
      maxLevel: 'NIVEAU MAX',
      topics: {
        landmarks: 'Monuments',
        flags: 'Drapeaux',
        capitals: 'Capitales',
        logos: 'Logos',
        people: 'Personnalités',
        players: 'Joueurs'
      },
      levelProgress: 'Niveau {level} : {current}/{total}',
      levelClearedBonus: '🏆 Niveau {level} réussi ! +{bonus} {score} bonus',
      levelCompletedAllTopics: 'Niveau {level} terminé sur tous les thèmes !',
      levelClearedWithBypass: 'Niveau {level} terminé. Les questions passées ne donnent pas le bonus.',
      missionCompleteToast: '🎯 Mission terminée ! +{points} {score}',
      tvBypassToast: '📺 Vidéo terminée : Question passée.',
      vastLoading: 'Chargement de la vidéo sponsorisée...',
      vastPlaying: 'Regardez la vidéo complète pour passer',
      vastUnavailableToast: '⚠️ Vidéo indisponible pour le moment. Réessayez.'
    },
    Ar: {
      appTitle: 'تريفيا الجغرافيا',
      settingsTitle: 'الإعدادات والمعلومات',
      sfxMute: 'المؤثرات الصوتية',
      ambientMute: 'الموسيقى الخلفية',
      sfxVolume: 'مستوى المؤثرات',
      ambientVolume: 'مستوى الموسيقى',
      aboutUs: 'من نحن',
      ourGames: 'ألعابنا',
      privacyPolicy: 'سياسة الخصوصية',
      selectLanguage: 'اختر اللغة',
      notifications: 'الإشعارات',
      notif1: '🌍 تقدم المستويات عبر مواضيع متعددة (1–10) نشط.',
      notif2: '📦 اجمع النقاط لفتح حزم المستويات العشر!',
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
      maxLevel: 'أقصى مستوى',
      topics: {
        landmarks: 'المعالم',
        flags: 'الأعلام',
        capitals: 'العواصم',
        logos: 'الشعارات',
        people: 'شخصيات',
        players: 'لاعبون'
      },
      levelProgress: 'المستوى {level}: {current}/{total}',
      levelClearedBonus: '🏆 تم إنهاء المستوى {level}! +{bonus} {score} إضافية',
      levelCompletedAllTopics: 'تم إكمال المستوى {level} في جميع المواضيع!',
      levelClearedWithBypass: 'تم إنهاء المستوى {level}. الأسئلة المتخطاة لا تمنح مكافأة المستوى.',
      missionCompleteToast: '🎯 اكتملت المهمة! +{points} {score}',
      tvBypassToast: '📺 اكتمل الإعلان: تم تخطي السؤال.',
      vastLoading: 'جارٍ تحميل إعلان الفيديو...',
      vastPlaying: 'شاهد الفيديو بالكامل لتخطي السؤال',
      vastUnavailableToast: '⚠️ إعلان الفيديو غير متاح حالياً. حاول مرة أخرى.'
    }
  };

  let appConfig = structuredClone(DEFAULT_APP_JSON);
  let stringsTable = structuredClone(DEFAULT_STRINGS);
  let missionsManifest = null;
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

    const scoreMission = DeviceVars.missions.find((mission) => mission.id === 'm6');
    if (DeviceVars.currentScore >= 200 && scoreMission && !scoreMission.completed) {
      markMissionComplete('m6');
    }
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
    return String(topic || '').charAt(0).toUpperCase() + String(topic || '').slice(1).toLowerCase();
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

  function decodeHtmlEntities(str) {
    if (typeof str !== 'string' || !str.includes('&')) return String(str ?? '');
    const textarea = document.createElement('textarea');
    textarea.innerHTML = str;
    return textarea.value;
  }

  function getLocalJsonUrl(fileName) {
    const jsonsDir = appConfig.localDirectories?.jsons || 'jsons';
    return `./${encodePathSegments(jsonsDir)}/${encodeSeg(fileName)}`;
  }

  function getLocalAssetUrl(fileName) {
    if (!fileName) return '';
    const trimmed = String(fileName).trim();
    if (
      /^https?:\/\//i.test(trimmed) ||
      trimmed.startsWith('./') ||
      trimmed.startsWith('../') ||
      trimmed.startsWith('data:')
    ) {
      return trimmed;
    }
    const assetsDir = appConfig.localDirectories?.assets || 'assets';
    return `./${encodePathSegments(assetsDir)}/${encodePathSegments(trimmed)}`;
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
    if (typeof val === 'string' || typeof val === 'number') return decodeHtmlEntities(String(val));
    if (typeof val === 'object') {
      const picked =
        val[lang] ||
        val[lang.toLowerCase()] ||
        val[capitalizeTopic(lang)] ||
        val.En ||
        Object.values(val)[0] ||
        fallback;
      return decodeHtmlEntities(String(picked));
    }
    return fallback;
  }

  function getTopicLabel(topicSlug, lang = activeLang) {
    const slug = String(topicSlug || '').toLowerCase();
    const fromTable =
      stringsTable?.[lang]?.topics?.[slug] ||
      stringsTable?.[lang]?.[`topic_${slug}`] ||
      DEFAULT_STRINGS?.[lang]?.topics?.[slug] ||
      DEFAULT_STRINGS?.En?.topics?.[slug];
    if (fromTable) return decodeHtmlEntities(String(fromTable));
    return capitalizeTopic(slug);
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
    if (defaultSubdir === 'localAssets') {
      return getLocalAssetUrl(trimmed);
    }
    const repoSubdir =
      defaultSubdir === 'BonusGamesIcons'
        ? appConfig.directories?.bonusGamesIcons || 'Commons/BonusGamesIcons'
        : appConfig.directories?.missionsIcons || 'Commons/MissionsIcons';
    return `${REPO_BASE}/${encodePathSegments(repoSubdir)}/${encodePathSegments(trimmed)}`;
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

  const EMBEDDED_LEVEL_PACK_GAMES = [
    { "Level Pack": 1, "id": "GM88760", "Title": "Skibidi Vent Jumper", "Category": "Arcade", "Image": "https://img.gamemonetize.com/ngvzpif8dvzq12mkj1iqrzsfy519tzu2/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88760" },
    { "Level Pack": 1, "id": "GM88688", "Title": "Ragdoll Survivor", "Category": "Stickman", "Image": "https://img.gamemonetize.com/gu75czzfxkp613uaahbi6irpdwonsst8/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88688" },
    { "Level Pack": 1, "id": "GM88744", "Title": "DADDY MOUSE", "Category": "Arcade", "Image": "https://img.gamemonetize.com/c2iqwzhfgj5bb6kgrqo6voyyzu86io7h/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88744" },
    { "Level Pack": 1, "id": "GM83469", "Title": "Slingshot Shooting Game", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/car6nw2dlaiezpwrsdo0e24j7kdrr75e/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM83469" },
    { "Level Pack": 1, "id": "GM86880", "Title": "Thief Puzzle Long Hand Game", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/rb7724moywmovhl53eikr922l0xtm5ic/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM86880" },
    { "Level Pack": 1, "id": "GM86976", "Title": "Barbee Fashion Influencer", "Category": "Girls", "Image": "https://img.gamemonetize.com/7uigy2z76y5uv7njb5m9whfsgzhw2u0n/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM86976" },
    { "Level Pack": 1, "id": "GM87087", "Title": "Euro Truck Parking", "Category": "Racing", "Image": "https://img.gamemonetize.com/2kqz2682vdq33qp9rpptbolu4auchfig/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87087" },
    { "Level Pack": 1, "id": "GM87202", "Title": "Skyblock 3D", "Category": "Adventure", "Image": "https://img.gamemonetize.com/pcbqefubxabh1tud8445n1nj2cvp8hgd/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87202" },
    { "Level Pack": 2, "id": "GM87503", "Title": "Screw Nuts Snap Puzzle", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/nzdwvo7grlaufccplox9l801kxwwsi0j/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87503" },
    { "Level Pack": 2, "id": "GM87587", "Title": "Left Dead: Last Convoy", "Category": "Shooting", "Image": "https://img.gamemonetize.com/lbj0owzr70z8xjgxiewpnvatbbc8h2lc/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87587" },
    { "Level Pack": 2, "id": "GM85705", "Title": "Cannon Shooter Game", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/b6r0jaghcp3e4zu8rcg8wwgtsv9i4nll/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM85705" },
    { "Level Pack": 2, "id": "GM87019", "Title": "Storm Dash", "Category": "Hypercasual", "Image": "https://img.gamemonetize.com/lpvw2669qu46qr82kwg363sackyftudv/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87019" },
    { "Level Pack": 2, "id": "GM88627", "Title": "Spooky Racing", "Category": "Racing", "Image": "https://img.gamemonetize.com/dy8qllef8ugerjkghfvjnv8fk07priu4/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88627" },
    { "Level Pack": 2, "id": "GM88643", "Title": "Signal Survival Block Arena", "Category": "Arcade", "Image": "https://img.gamemonetize.com/a8luvdbavzqe7w2z53sxim2050b40d92/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88643" },
    { "Level Pack": 2, "id": "GM88749", "Title": "Stickman Bow Clash", "Category": "Stickman", "Image": "https://img.gamemonetize.com/wngibx4vgc8ssxw714drc45wmfjccsis/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88749" },
    { "Level Pack": 2, "id": "GM88231", "Title": "Halloween Dentist For Kids 2", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/4jczt1e19q5etdr3uq7xqt4tqwmtqpbq/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88231" },
    { "Level Pack": 3, "id": "GM87108", "Title": "SKY HOP 3D", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/rybdf71x1az2dxx3f4rq5atbsdqeupcp/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87108" },
    { "Level Pack": 3, "id": "GM87475", "Title": "Tank Push", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/rk80ikwz9g1j8z82vwoui9n9506t3ea6/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87475" },
    { "Level Pack": 3, "id": "GM87435", "Title": "Sniper Shooter 3D", "Category": "Shooting", "Image": "https://img.gamemonetize.com/erhoqcc54m5mzue7tuetqonzzti8e2s5/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87435" },
    { "Level Pack": 3, "id": "GM88026", "Title": "Bug Crunch", "Category": "Arcade", "Image": "https://img.gamemonetize.com/4d7vzurpurh38k1lv89lsvzb22pfmvuu/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88026" },
    { "Level Pack": 3, "id": "GM87730", "Title": "Holdem Royale", "Category": "Hypercasual", "Image": "https://img.gamemonetize.com/nd7u25392lwj5lg0jdz5n7rxk86mdxl7/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87730" },
    { "Level Pack": 3, "id": "GM87119", "Title": "ZARUVANE   THE AMBER OASIS", "Category": "Arcade", "Image": "https://img.gamemonetize.com/s6qs5tqilps9s0d7eahvus3imprgoyzm/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87119" },
    { "Level Pack": 3, "id": "GM87431", "Title": "Bubble Rush", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/tpvwajn0ltqze0wy9iht2z6vmde5v34s/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87431" },
    { "Level Pack": 3, "id": "GM88263", "Title": "Octobeer", "Category": "Shooting", "Image": "https://img.gamemonetize.com/asq3pxjaf2225q28pt8ak06v4ftipphj/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88263" },
    { "Level Pack": 4, "id": "GM88325", "Title": "Cake Sort", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/m0q6x9n1skcwmch38u34lt3irsiru58h/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88325" },
    { "Level Pack": 4, "id": "GM88547", "Title": "Referee Simulator 3D", "Category": "Sports", "Image": "https://img.gamemonetize.com/lrumrmdb3jvavy1l4w3yolxahq87x7wh/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88547" },
    { "Level Pack": 4, "id": "GM88563", "Title": "Shooter: Outbreak Protocol", "Category": "Shooting", "Image": "https://img.gamemonetize.com/xk4x00kobgkeeum7lpl8kaf4tx4fe2p9/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88563" },
    { "Level Pack": 4, "id": "GM88583", "Title": "Midnight Taxi Hustle", "Category": "Arcade", "Image": "https://img.gamemonetize.com/yguyvscbqi3uz3ed24u7dkv3lcqkoqsn/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88583" },
    { "Level Pack": 4, "id": "GM87277", "Title": "CatchFish &mdash; Fishing Master", "Category": "Shooting", "Image": "https://img.gamemonetize.com/t1ptdcnhy464c3bf505hck6hulsmrcd1/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87277" },
    { "Level Pack": 4, "id": "GM88545", "Title": "Halloween Football Championship", "Category": "Sports", "Image": "https://img.gamemonetize.com/vd79gg8lfqhvmmeraa677cbugdip3n9d/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88545" },
    { "Level Pack": 4, "id": "GM88424", "Title": "Mega Noob Sky Obby: 50 Stages", "Category": "Adventure", "Image": "https://img.gamemonetize.com/ms442gjva934142xlu33vu50lwseyryb/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88424" },
    { "Level Pack": 4, "id": "GM88362", "Title": "GOBLOX: Grow Your Empire", "Category": "Adventure", "Image": "https://img.gamemonetize.com/4uy0ezltbjqmyhtpsq5wfup9ay606pl1/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88362" },
    { "Level Pack": 5, "id": "GM74694", "Title": "Noob save the village", "Category": "Adventure", "Image": "https://img.gamemonetize.com/iqte67jtuwol73djk1slm4x59wqrp86y/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM74694" },
    { "Level Pack": 5, "id": "GM88185", "Title": "Wall Rush 3D", "Category": "Racing", "Image": "https://img.gamemonetize.com/gexwkjm7xx0j31mszg9maox0z45822e0/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88185" },
    { "Level Pack": 5, "id": "GM86552", "Title": "Obby Highest Jump Ever", "Category": "Arcade", "Image": "https://img.gamemonetize.com/013okql8w85qvv4ryz32yhm2g7oj523m/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM86552" },
    { "Level Pack": 5, "id": "GM88447", "Title": "Curve Free Kick", "Category": "Sports", "Image": "https://img.gamemonetize.com/cqc4yfi4ntkoiojaw96r7g0zds1v1nwe/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88447" },
    { "Level Pack": 5, "id": "GM88462", "Title": "Lumen Descent", "Category": "Arcade", "Image": "https://img.gamemonetize.com/m9lqrfb4794vvyj8eq23xjm4ha92znfv/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88462" },
    { "Level Pack": 5, "id": "GM88445", "Title": "Swarmfront", "Category": "Arcade", "Image": "https://img.gamemonetize.com/f5y881iv8odmh0fnpx0gau7rzheiqvhn/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88445" },
    { "Level Pack": 5, "id": "GM83675", "Title": "Scary Granny: Horror Maze Escape", "Category": "Arcade", "Image": "https://img.gamemonetize.com/ee7ik5yvf7aie3c1cl7fmxn9pgfknagt/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM83675" },
    { "Level Pack": 5, "id": "GM86465", "Title": "Blockland Oneblock Skyblock", "Category": "Adventure", "Image": "https://img.gamemonetize.com/2c6fkw9q7vfr9nyif0pk5kgaacxvlxve/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM86465" },
    { "Level Pack": 6, "id": "GM88527", "Title": "Boo Brew", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/xd5tjrwwkzmiu5guwpmrsq3ujqecl4k6/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88527" },
    { "Level Pack": 6, "id": "GM88190", "Title": "Category Match Puzzle", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/hdjnpi8fq7ttz5xvpxvqxwqfsp5abknl/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88190" },
    { "Level Pack": 6, "id": "GM88273", "Title": "mahjong master tile sort and match", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/ky6687furpi1wg13qplkwotrf7nryuhb/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88273" },
    { "Level Pack": 6, "id": "GM88335", "Title": "Funny Gummy Characters", "Category": "Boys", "Image": "https://img.gamemonetize.com/szinh5i636m3o3euuz0at9y14w024q94/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88335" },
    { "Level Pack": 6, "id": "GM88409", "Title": "Impostor Dominion", "Category": "Arcade", "Image": "https://img.gamemonetize.com/fkmw3px4aq50owrb1v1ipjkla8413krz/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88409" },
    { "Level Pack": 6, "id": "GM86585", "Title": "Draw to Help", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/qd5p77bvsyubd2b3cu475u6rqkesl1ct/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM86585" },
    { "Level Pack": 6, "id": "GM87621", "Title": "Egg Wars Battle Arena 3D", "Category": "Action", "Image": "https://img.gamemonetize.com/yfufqb69t4i85cnw5azcee4sbpc3p79s/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87621" },
    { "Level Pack": 6, "id": "GM87499", "Title": "Pixel Jam Bus Puzzle", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/abldvggwnz8cml29k77bajnuvahr8qdo/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87499" },
    { "Level Pack": 7, "id": "GM88383", "Title": "RICOPOP", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/r7pvlcw3rl9gtwx19j6n618qqf3rxaxo/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88383" },
    { "Level Pack": 7, "id": "GM88010", "Title": "Try Again", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/4th3ctan31u96moxhnphksvyodbr11dd/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88010" },
    { "Level Pack": 7, "id": "GM87901", "Title": "PushPlush", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/gic9w0nqx79mazjrsiiyqpskw9low912/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87901" },
    { "Level Pack": 7, "id": "GM88405", "Title": "Ramp Rider Mega Bike Racing", "Category": "Sports", "Image": "https://img.gamemonetize.com/arvm2jzw8ylp05axwu6vccfynp239otc/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88405" },
    { "Level Pack": 7, "id": "GM88371", "Title": "Dinos Rush", "Category": "Action", "Image": "https://img.gamemonetize.com/jva1zv58ct2z5pkxw3mvbblacn83nk65/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88371" },
    { "Level Pack": 7, "id": "GM88229", "Title": "Open Rings", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/ji6mqwfgw7bw6ct081n6zcn4gnwqaemc/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88229" },
    { "Level Pack": 7, "id": "GM88347", "Title": "Muscle Rush 3D", "Category": "Hypercasual", "Image": "https://img.gamemonetize.com/tpj7kvupr0rlgkdtbj8lm9ge6cxxrvno/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88347" },
    { "Level Pack": 7, "id": "GM88311", "Title": "Double Boy Jump", "Category": "Arcade", "Image": "https://img.gamemonetize.com/htv574y927omensue8mm49juebyan7z1/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88311" },
    { "Level Pack": 8, "id": "GM87592", "Title": "Pedro: Double Cross", "Category": "Shooting", "Image": "https://img.gamemonetize.com/ktwi7fg2nrapjv2ghfvowmdyb6n84hir/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87592" },
    { "Level Pack": 8, "id": "GM87944", "Title": "Chicken Escape", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/d89z6jl1c9aqyt6ajc0idpf0nsc0mvi7/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87944" },
    { "Level Pack": 8, "id": "GM88195", "Title": "Paint Quest Kiddo", "Category": "Girls", "Image": "https://img.gamemonetize.com/xr2kw4jncl2hdrlmx4iofdy5sp204ezb/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88195" },
    { "Level Pack": 8, "id": "GM88223", "Title": "Spooky Vending Machine 2", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/sqgn5sbdcd658wmtwjy293c7bo7t1jon/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88223" },
    { "Level Pack": 8, "id": "GM88384", "Title": "BEEP OUT", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/0rxkpgbp7onesdfeqpnrus1fmq5eazch/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88384" },
    { "Level Pack": 8, "id": "GM88368", "Title": "MechaSpider: Cyber Strike", "Category": "Arcade", "Image": "https://img.gamemonetize.com/fc8akuyoy8yfcchz5ah68klc0it8jlrw/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88368" },
    { "Level Pack": 8, "id": "GM88390", "Title": "Deadshift Halloween Night", "Category": "Racing", "Image": "https://img.gamemonetize.com/k8uclhrs5v0iabain71nu7etewdqtz7z/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88390" },
    { "Level Pack": 8, "id": "GM88268", "Title": "stickman kombat 2d", "Category": "Boys", "Image": "https://img.gamemonetize.com/tq1a8h39i13lpvk6wm6oeuigljmorjjr/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88268" },
    { "Level Pack": 9, "id": "GM88167", "Title": "FRAGBYTE", "Category": "Shooting", "Image": "https://img.gamemonetize.com/liqjxfwa1u3mu6xz8y3igg8l8eug6yoy/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88167" },
    { "Level Pack": 9, "id": "GM87638", "Title": "IRONWAKE: Tank Combat", "Category": "Adventure", "Image": "https://img.gamemonetize.com/uwucxieotni7lpxfgha1mzigh0xgzc1z/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87638" },
    { "Level Pack": 9, "id": "GM87713", "Title": "Pro Football Eleven 2027", "Category": "Sports", "Image": "https://img.gamemonetize.com/nsvqmdi6fps4dvi4a2n3yvnnvnq73ost/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87713" },
    { "Level Pack": 9, "id": "GM88303", "Title": "Shadow Fist   Kung Fu", "Category": "Action", "Image": "https://img.gamemonetize.com/sedaehnjgi1ocu5sh27z5ue5kbz6b5iv/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88303" },
    { "Level Pack": 9, "id": "GM88241", "Title": "Warehouse Wobble 3D", "Category": "Racing", "Image": "https://img.gamemonetize.com/sk63o0n5p8u6da2hhppi3hhnxu8kcz9s/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88241" },
    { "Level Pack": 9, "id": "GM88138", "Title": "Tactical Response Team", "Category": "Shooting", "Image": "https://img.gamemonetize.com/b9k5ugnz2h9q9e0vhvpu8srtsnuk1g7k/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88138" },
    { "Level Pack": 9, "id": "GM88069", "Title": "People Blaster", "Category": "Boys", "Image": "https://img.gamemonetize.com/ebnq54fc336mgcz8uifwrqdvl85w3yaw/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88069" },
    { "Level Pack": 9, "id": "GM87943", "Title": "Taiga: Expedition", "Category": "Racing", "Image": "https://img.gamemonetize.com/bag65yz4nx78753zj10usnrz143g6ore/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87943" },
    { "Level Pack": 10, "id": "GM87656", "Title": "Terminal Nine", "Category": "Adventure", "Image": "https://img.gamemonetize.com/p4cls1o5i8n3s3nkujt0p9ckkyrril2v/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87656" },
    { "Level Pack": 10, "id": "GM88092", "Title": "Witchy", "Category": "Shooting", "Image": "https://img.gamemonetize.com/n46lz9ttk9nufqljp68pjwxgc6tsvk7p/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88092" },
    { "Level Pack": 10, "id": "GM88237", "Title": "Shooter Tactical Strike", "Category": "Shooting", "Image": "https://img.gamemonetize.com/ydkvtj1zb81jhbsdjibq5mrbnvvxrqf5/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88237" },
    { "Level Pack": 10, "id": "GM88247", "Title": "Bucket Sort 3D", "Category": "Puzzle", "Image": "https://img.gamemonetize.com/8hexdy7qsbrllhisy3qgh4rcg9e4un6h/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88247" },
    { "Level Pack": 10, "id": "GM88233", "Title": "Steal My Egg", "Category": "Hypercasual", "Image": "https://img.gamemonetize.com/435daxjh2ot0g94cxx3oxpqk357eu2wc/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88233" },
    { "Level Pack": 10, "id": "GM88312", "Title": "Cake Stack", "Category": "Hypercasual", "Image": "https://img.gamemonetize.com/as1m0vqqgd469nkymknac70ki6k8icgq/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88312" },
    { "Level Pack": 10, "id": "GM88132", "Title": "Apex Combat", "Category": "Arcade", "Image": "https://img.gamemonetize.com/wsaqumyio6xu2ah2h6rf34nlbiqsceey/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM88132" },
    { "Level Pack": 10, "id": "GM87892", "Title": "Super Chop: Forest Hero", "Category": "Multiplayer", "Image": "https://img.gamemonetize.com/3upalp17wivdlvvxawpjpnjpkz5gcgla/512x384.jpg", "Url": "https://bekeiratsoftwares.com/pages/game.html?id=GM87892" }
  ];

  async function safeFetchJson(url, fallback) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      const bustUrl = url.startsWith('http')
        ? `${url}${url.includes('?') ? '&' : '?'}t=${Math.floor(Date.now() / 60000)}`
        : url;
      const res = await fetch(bustUrl, { signal: controller.signal, cache: 'no-store' });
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
      if (!DeviceVars.ambientMuted && !VastAdController.isPlaying && ambientAudio.src && ambientAudio.paused) {
        ambientAudio.play().then(() => {
          window.removeEventListener('pointerdown', unlock);
          window.removeEventListener('keydown', unlock);
        }).catch(() => { });
      }
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  function applyAudioSettings() {
    ambientAudio.muted = DeviceVars.ambientMuted;
    ambientAudio.volume = Math.max(0, Math.min(1, DeviceVars.ambientVolume / 100));

    if (!DeviceVars.ambientMuted && !VastAdController.isPlaying && ambientAudio.src) {
      ambientAudio.play().catch(() => { });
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
    if (DeviceVars.sfxMuted || DeviceVars.sfxVolume <= 0 || VastAdController.isPlaying) return;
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

  function tf(key, params = {}) {
    let template = t(key);
    Object.entries(params).forEach(([k, v]) => {
      template = template.replaceAll(`{${k}}`, String(v));
    });
    return template;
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
  const bypassedLevels = new Set();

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
    bypassedLevels.clear();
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

    document.getElementById('level-progress-label').textContent = tf('levelProgress', {
      level: lvl,
      current: Math.min(idx + 1, queue.length),
      total: queue.length
    });

    if (!queue.length) {
      document.getElementById('question-prompt').textContent = t('loadingQuiz');
      return;
    }

    const q = queue[idx];
    warmQueueImages(queue, idx + 1);
    applyBackgroundTheme(q.topic);

    document.getElementById('play-topic-badge').textContent = getTopicLabel(q.topic, activeLang);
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

  function advanceAfterQuestion(deltaPoints, wasBypassed = false) {
    syncPlayerScore(DeviceVars.currentScore + deltaPoints, DeviceVars.currentLevel);

    const lvl = DeviceVars.currentLevel;
    if (wasBypassed) bypassedLevels.add(lvl);
    const queue = getActiveLevelQueue();
    levelCursor[lvl] = (levelCursor[lvl] || 0) + 1;

    const levelFinished = levelCursor[lvl] >= queue.length;

    if (levelCursor[lvl] >= queue.length) {
      const bonus = getLevelCompletionBonus(lvl);
      const clearedWithoutBypasses = !bypassedLevels.has(lvl);
      if (!DeviceVars.completedLevels.includes(lvl) && clearedWithoutBypasses) {
        DeviceVars.completedLevels.push(lvl);
        DeviceVars.levelBonusPoints += bonus;
        syncPlayerScore(DeviceVars.currentScore + bonus, lvl);
        showToast(
          tf('levelClearedBonus', {
            level: lvl,
            bonus,
            score: t('score')
          })
        );
        markMissionComplete('m5');
      } else if (clearedWithoutBypasses) {
        showToast(tf('levelCompletedAllTopics', { level: lvl }));
      } else {
        showToast(tf('levelClearedWithBypass', { level: lvl }));
      }
      bypassedLevels.delete(lvl);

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

    const showNext = () => {
      answerLocked = false;
      renderQuestion();
    };

    setTimeout(() => {
      // Natural break between levels. answerLocked stays true until the ad closes.
      if (!levelFinished || !h5AdsReady) return showNext();
      let resumeAudio = false;
      adBreak({
        type: 'next',
        name: 'level-complete',
        beforeAd: () => { resumeAudio = !ambientAudio.paused; ambientAudio.pause(); },
        afterAd: () => { if (resumeAudio) ambientAudio.play().catch(() => {}); },
        adBreakDone: () => showNext()
      });
    }, 220);
  }

  function handleChoice(btn, idx, correctIdx) {
    if (answerLocked || VastAdController.isPlaying) return;
    answerLocked = true;

    const buttons = document.querySelectorAll('#choices-grid .choice-btn');
    buttons.forEach((b) => (b.disabled = true));
    markMissionComplete('m1');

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
    if (answerLocked || VastAdController.isPlaying) return;
    answerLocked = true;
    playSfx(580, 'triangle', 0.12);

    const bypassBtn = document.getElementById('tv-bypass-btn');
    if (bypassBtn) bypassBtn.disabled = true;

    triggerVastRewardedAd(AD_CONFIG.bypassQuestionAd, (result) => {
      if (bypassBtn) bypassBtn.disabled = false;

      if (result && result.rewardEarned) {
        showToast(t('tvBypassToast'));
        advanceAfterQuestion(AD_CONFIG.bypassQuestionAd.pointDeltaOnBypass, true);
      } else {
        // Fallback: unlock gameplay on the current question without granting reward
        answerLocked = false;
        if (result?.reason !== 'skipped_by_user' && result?.reason !== 'closed_early') {
          showToast(t('vastUnavailableToast'));
        }
      }
    });
  }

  function updateHud() {
    document.getElementById('play-level').textContent = DeviceVars.currentLevel;
    document.getElementById('play-score').textContent = DeviceVars.currentScore;
  }

  /* ============================================================================
   * LEVEL PACKS SCREEN (10 PACKS) & LEVEL PACK GAMES SCREEN (LevelPackGames.json)
   * ========================================================================== */
  function isPackUnlocked(pack) {
    return pack.id === 1 || DeviceVars.currentScore >= pack.requiredScore;
  }

  function createClosedLockSvg() {
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'pack-lock-svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '2');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');

    const body = document.createElementNS(svgNS, 'rect');
    body.setAttribute('x', '4');
    body.setAttribute('y', '11');
    body.setAttribute('width', '16');
    body.setAttribute('height', '10');
    body.setAttribute('rx', '2.2');
    body.setAttribute('fill', 'rgba(255, 255, 255, 0.14)');

    const shackle = document.createElementNS(svgNS, 'path');
    shackle.setAttribute('d', 'M8 11V7a4 4 0 0 1 8 0v4');

    const keyhole = document.createElementNS(svgNS, 'circle');
    keyhole.setAttribute('cx', '12');
    keyhole.setAttribute('cy', '16');
    keyhole.setAttribute('r', '1.3');
    keyhole.setAttribute('fill', 'currentColor');

    svg.appendChild(shackle);
    svg.appendChild(body);
    svg.appendChild(keyhole);
    return svg;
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

      const title = document.createElement('div');
      title.className = 'pack-title';
      title.textContent = `${t('packLabel')} ${pack.id}`;

      const status = document.createElement('div');
      status.className = 'pack-status-prompt';
      status.textContent = unlocked
        ? t('unlockedLabel')
        : t('collectToUnlock').replace('{score}', pack.requiredScore);

      card.appendChild(title);

      if (unlocked) {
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
        card.appendChild(img);
      } else {
        const lockSlot = document.createElement('div');
        lockSlot.className = 'pack-lock-slot';
        lockSlot.appendChild(createClosedLockSvg());
        card.appendChild(lockSlot);
      }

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

  function extractPackGamesFromSource(fetched, packNum) {
    if (!fetched) return [];

    if (Array.isArray(fetched)) {
      const flatMatches = fetched.filter((entry) => {
        const rawPack =
          entry?.['Level Pack'] ??
          entry?.levelPack ??
          entry?.pack ??
          entry?.level ??
          entry?.id;
        return Number(rawPack) === packNum;
      });
      if (flatMatches.length > 0) {
        return flatMatches;
      }

      const nestedPack = fetched.find(
        (entry) => Number(entry?.['Level Pack'] ?? entry?.pack ?? entry?.level ?? entry?.id) === packNum
      );
      if (nestedPack && Array.isArray(nestedPack.games)) {
        return nestedPack.games;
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
          (entry) => Number(entry?.['Level Pack'] ?? entry?.pack ?? entry?.level ?? entry?.id) === packNum
        );
        if (found && Array.isArray(found.games)) return found.games;
        if (fetched.packs[packNum - 1]?.games) return fetched.packs[packNum - 1].games;
      }

      if (Array.isArray(fetched.games)) {
        const matching = fetched.games.filter((entry) => {
          const rawPack =
            entry?.['Level Pack'] ??
            entry?.levelPack ??
            entry?.pack ??
            entry?.level;
          return Number(rawPack) === packNum;
        });
        if (matching.length > 0) return matching;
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

    const fetched = await safeFetchJson(getLocalJsonUrl('LevelPackGames.json'), null);
    const gamesList = extractPackGamesFromSource(fetched || EMBEDDED_LEVEL_PACK_GAMES, packNum);
    const totalCards = Math.max(8, gamesList.length);

    for (let i = 0; i < totalCards; i++) {
      const game = gamesList[i] || {
        Title: `${t('packLabel')} ${packNum} • Game ${i + 1}`,
        Category: 'Arcade',
        Image: '',
        Url: 'https://bekeiratsoftwares.com/pages/games.html'
      };

      const gameTitle = resolveLocalizedText(
        game.Title ?? game.title,
        activeLang,
        `Game ${i + 1}`
      );
      const gameCategory = resolveLocalizedText(
        game.Category ?? game.category,
        activeLang,
        'Arcade'
      );
      const rawImg = game.Image ?? game.image ?? '';
      const imgSrc = resolveMediaAssetUrl(rawImg, 'localAssets');
      const gameUrl = game.Url ?? game.url ?? 'https://bekeiratsoftwares.com/pages/games.html';

      const card = document.createElement('div');
      card.className = 'pack-game-card focusable';
      card.tabIndex = 0;
      card.dataset.category = gameCategory.trim().toLowerCase();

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

      const meta = document.createElement('div');
      meta.className = 'pack-game-meta';

      const categoryBadge = document.createElement('span');
      categoryBadge.className = 'pack-game-category';
      categoryBadge.textContent = gameCategory;

      const title = document.createElement('div');
      title.className = 'pack-game-title';
      title.textContent = gameTitle;

      meta.appendChild(categoryBadge);
      meta.appendChild(title);

      card.appendChild(img);
      card.appendChild(meta);

      const openGame = () => {
        openExternalLink(gameUrl);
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
    const fetched = await safeFetchJson(getLocalJsonUrl('bonus_games.json'), null);
    if (Array.isArray(fetched) && fetched.length > 0) return fetched;
    if (Array.isArray(fetched?.games) && fetched.games.length > 0) return fetched.games;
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

      const gameTitle = resolveLocalizedText(
        game.title ?? game.Title,
        activeLang,
        `${t('bonusGames')} #${i + 1}`
      );
      const gameDesc = resolveLocalizedText(game.description ?? game.Description, activeLang, '');
      const imgSrc = resolveMediaAssetUrl(game.image ?? game.Image, 'BonusGamesIcons');
      const gameUrl = game.url ?? game.Url ?? 'https://bekeiratsoftwares.com/pages/games.html';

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
        openExternalLink(gameUrl);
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
      showToast(
        tf('missionCompleteToast', {
          points: pts,
          score: t('score')
        })
      );
    }
  }

  function renderMissionsScreen() {
    const list = document.getElementById('missions-list');
    if (!list) return;
    list.innerHTML = '';

    const items = DeviceVars.missions.slice(0, 6);
    const doneCount = items.filter((m) => m.completed).length;
    document.getElementById('missions-progress-badge').textContent = `${doneCount} / 6`;

    const manifestItems = Array.isArray(missionsManifest?.missions) ? missionsManifest.missions : [];

    items.forEach((m) => {
      const metaMission = manifestItems.find((entry) => entry.id === m.id);
      const missionTitle = metaMission?.title
        ? resolveLocalizedText(metaMission.title, activeLang, t(m.titleKey))
        : t(m.titleKey);
      const missionDesc = metaMission?.description
        ? resolveLocalizedText(metaMission.description, activeLang, '')
        : '';
      const targetScreen = metaMission?.targetScreen || 'screen-play';

      const strip = document.createElement('div');
      strip.className = 'mission-strip';

      const dimSpec = MISSION_DIMENSION_ICONS[m.id] || MISSION_DIMENSION_ICONS.m1;
      const thumb = document.createElement('div');
      thumb.className = `mission-thumb ${dimSpec.dimClass}`;
      thumb.setAttribute('aria-hidden', 'true');
      thumb.innerHTML = dimSpec.svg;

      const info = document.createElement('div');
      info.className = 'mission-info';
      const statusText = m.completed ? t('statusCompleted') : t('statusPending');
      const subtitleText = missionDesc ? `${missionDesc} • ${statusText}` : statusText;
      info.innerHTML = `
        <div class="mission-title">${missionTitle}</div>
        <div class="mission-status">${subtitleText}</div>
      `;

      const rewardBadge = document.createElement('span');
      rewardBadge.className = 'mission-reward-pill';
      rewardBadge.textContent = `+${m.reward} ${t('score')}`;

      const btn = document.createElement('button');
      btn.className = `mission-action-btn focusable ${m.completed ? 'completed' : ''}`;
      btn.textContent = m.completed ? t('missionDone') : t('missionGo');
      btn.addEventListener('click', () => {
        playSfx(560, 'sine', 0.1);
        if (!m.completed) navigateTo(targetScreen);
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

  function loadBannerAd() {
    const slot = document.getElementById('banner-ad-slot');
    if (!slot || slot.dataset.adScriptState === 'loading' || slot.dataset.adScriptState === 'loaded') return;

    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://basekolprad.com/serve/integration/banner.js?token=798a0405a4599e3dd14f077a34f4bb0c&size=728x90';
    script.onload = () => {
      slot.dataset.adScriptState = 'loaded';
    };
    script.onerror = () => {
      slot.dataset.adScriptState = '';
      console.error('GTaro banner script failed to load.');
    };

    slot.dataset.adScriptState = 'loading';
    slot.appendChild(script);
  }

  function navigateTo(screenId) {
    if (VastAdController.isPlaying) return;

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
      if (bannerSlot) {
        bannerSlot.classList.remove('hidden');
        loadBannerAd();
      }
    }

    if (screenId === 'screen-play') {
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
        if (VastAdController.isPlaying) {
          VastAdController.finishAdFlow(false, 'closed_early');
          return;
        }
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
    if (VastAdController.isPlaying) return;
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
    if (!VastAdController.isPlaying) {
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

    const localApp = await safeFetchJson('./jsons/app.json', DEFAULT_APP_JSON);
    appConfig = {
      ...DEFAULT_APP_JSON,
      ...(localApp || {}),
      localDirectories: {
        ...DEFAULT_APP_JSON.localDirectories,
        ...(localApp?.localDirectories || {})
      },
      directories: {
        ...DEFAULT_APP_JSON.directories,
        ...(localApp?.directories || {})
      },
      assets: {
        ...DEFAULT_APP_JSON.assets,
        ...(localApp?.assets || {})
      }
    };

    const [localStrings, localMissions] = await Promise.all([
      safeFetchJson(getLocalJsonUrl('strings.json'), DEFAULT_STRINGS),
      safeFetchJson(getLocalJsonUrl('missions.json'), null)
    ]);

    stringsTable = { ...DEFAULT_STRINGS, ...(localStrings || {}) };
    missionsManifest = localMissions;

    applyLanguage(appConfig.defaultLanguage || 'En');

    const heroImg = document.getElementById('hero-app-icon');
    if (heroImg && appConfig.assets?.appIcon) {
      heroImg.src = getLocalAssetUrl(appConfig.assets.appIcon);
    }

    const favEl = document.getElementById('dynamic-favicon');
    if (favEl && appConfig.assets?.favIcon) {
      favEl.href = getLocalAssetUrl(appConfig.assets.favIcon);
    }

    ambientAudio.src = getCommonsAudioUrl(appConfig.assets?.ambientMusic || 'ambient1.mp3');
    setupAmbientAutoplayUnlock();
    applyAudioSettings();
    updateHud();

    buildLevelPoolsAndStart();

    requestAnimationFrame(loop120Fps);

    if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => { });
    }
  }

  window.addEventListener('resize', resizeBgCanvas);
  window.addEventListener('DOMContentLoaded', bootstrapApp);
})();