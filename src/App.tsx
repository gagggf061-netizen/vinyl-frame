import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { FRAME_PRODUCTS } from './data/catalog';
import { DEFAULT_FRAME_BACKGROUND, sanitizeFrameBackground } from './data/frameBackgrounds';
import { FrameMaterialId, FrameVersionId } from './data/frameVersions';
import { AppView, DiscAssignments, FrameBackgroundState, Song, SpotifySession } from './types';
import { getSavedSpotifySession, handleSpotifyCallback } from './utils/spotifyAuth';
import { ambientVinylPlayer } from './utils/ambientAudio';
import { HeroSection } from './components/HeroSection';
import { FrameShowcaseMain } from './components/FrameShowcaseMain';
import { SongPickerWindow } from './components/SongPickerWindow';
import { OrderWindow } from './components/OrderWindow';
import { ProductDetailsSection } from './components/ProductDetailsSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { FloatingAudioControl } from './components/FloatingAudioControl';

const STORAGE_KEY_V3 = 'vinyl_frame_assignments_by_frame_v3';
const LEGACY_ASSIGNMENTS_V2 = 'vinyl_frame_blue6_assignments_v2';
const SELECTED_FRAME_KEY = 'vinyl_frame_selected_id_v1';
const SELECTED_VERSION_KEY = 'vinyl_frame_selected_version_v1';
const SELECTED_MATERIAL_KEY = 'vinyl_frame_selected_material_v1';
const ACTIVE_VIEW_KEY = 'vinyl_frame_active_view_v1';
const COVER_STORAGE_KEY = 'vinyl_frame_cover_url_v1';
const FRAME_BG_STORAGE_KEY = 'vinyl_frame_background_v1';
const LEGACY_KEYS = [
  'vinyl_frame_blue6_assignments_v1',
  'vinyl_frame_assignments_v1',
];

type AssignmentsByFrame = Record<string, DiscAssignments>;

function isValidSong(value: unknown): value is Song {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<Song>;
  return (
    typeof s.id === 'string' &&
    s.id.length > 0 &&
    typeof s.title === 'string' &&
    typeof s.artist === 'string' &&
    typeof s.source === 'string' &&
    Array.isArray(s.waveform) &&
    s.waveform.length > 0
  );
}

function sanitizeSongAfterReload(song: Song): Song {
  if (song.audioUrl && song.audioUrl.startsWith('blob:')) {
    const copy = { ...song };
    delete copy.audioUrl;
    return copy;
  }
  return song;
}

function sanitizeDiscMap(rawObj: unknown, maxCount: number): DiscAssignments {
  const clean: DiscAssignments = {};
  if (!rawObj || typeof rawObj !== 'object' || Array.isArray(rawObj)) return clean;
  Object.entries(rawObj as Record<string, unknown>).forEach(([slot, song]) => {
    const idx = Number(slot);
    if (Number.isInteger(idx) && idx >= 0 && idx < maxCount && isValidSong(song)) {
      clean[idx] = sanitizeSongAfterReload(song);
    }
  });
  return clean;
}

function loadSavedAssignmentsByFrame(): AssignmentsByFrame {
  try {
    LEGACY_KEYS.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore
      }
    });

    const rawV3 = localStorage.getItem(STORAGE_KEY_V3);
    if (rawV3) {
      const parsed = JSON.parse(rawV3) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const result: AssignmentsByFrame = {};
        FRAME_PRODUCTS.forEach((frame) => {
          result[frame.id] = sanitizeDiscMap(
            (parsed as Record<string, unknown>)[frame.id],
            frame.discCount
          );
        });
        return result;
      }
    }

    const rawV2 = localStorage.getItem(LEGACY_ASSIGNMENTS_V2);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as unknown;
      const migrated = sanitizeDiscMap(parsed, 6);
      if (Object.keys(migrated).length > 0) {
        return { 'frame-blue-6': migrated };
      }
    }
    return {};
  } catch {
    return {};
  }
}

function loadSelectedFrameId(): string {
  try {
    const raw = localStorage.getItem(SELECTED_FRAME_KEY);
    if (raw && FRAME_PRODUCTS.some((f) => f.id === raw)) return raw;
    return FRAME_PRODUCTS[0].id;
  } catch {
    return FRAME_PRODUCTS[0].id;
  }
}

function loadSelectedVersion(): FrameVersionId {
  try {
    const raw = localStorage.getItem(SELECTED_VERSION_KEY);
    if (raw === 'bluetooth' || raw === 'rechargeable' || raw === 'standard') return raw;
    return 'standard';
  } catch {
    return 'standard';
  }
}

function loadSelectedMaterial(): FrameMaterialId {
  try {
    const raw = localStorage.getItem(SELECTED_MATERIAL_KEY);
    if (raw === 'vinyl' || raw === 'gradient-acrylic') return raw;
    return 'vinyl';
  } catch {
    return 'vinyl';
  }
}

function loadActiveView(): AppView {
  try {
    const raw = localStorage.getItem(ACTIVE_VIEW_KEY);
    if (raw === 'songs' || raw === 'order') return raw;
    return 'main';
  } catch {
    return 'main';
  }
}

function loadSavedCover(): string | null {
  try {
    const raw = localStorage.getItem(COVER_STORAGE_KEY);
    if (!raw || raw.startsWith('blob:')) return null;
    return raw;
  } catch {
    return null;
  }
}

function loadSavedFrameBackground(): FrameBackgroundState {
  try {
    const raw = localStorage.getItem(FRAME_BG_STORAGE_KEY);
    if (!raw) return DEFAULT_FRAME_BACKGROUND;
    return sanitizeFrameBackground(JSON.parse(raw));
  } catch {
    return DEFAULT_FRAME_BACKGROUND;
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>(() => loadActiveView());
  const [selectedFrameId, setSelectedFrameId] = useState<string>(() => loadSelectedFrameId());
  const [selectedVersion, setSelectedVersion] = useState<FrameVersionId>(() => {
    const initialFrameId = loadSelectedFrameId();
    const initialVersion = loadSelectedVersion();
    const initialFrame =
      FRAME_PRODUCTS.find((f) => f.id === initialFrameId) || FRAME_PRODUCTS[0];
    if (initialFrame.discCount === 6 && initialVersion === 'bluetooth') return 'standard';
    return initialVersion;
  });
  const [selectedMaterial, setSelectedMaterial] = useState<FrameMaterialId>(() =>
    loadSelectedMaterial()
  );
  const [assignmentsByFrame, setAssignmentsByFrame] = useState<AssignmentsByFrame>(() =>
    loadSavedAssignmentsByFrame()
  );
  const [uploadedCoverUrl, setUploadedCoverUrl] = useState<string | null>(() => loadSavedCover());
  const [frameBackground, setFrameBackground] = useState<FrameBackgroundState>(() =>
    loadSavedFrameBackground()
  );
  const [spotifySession, setSpotifySession] = useState<SpotifySession | null>(() =>
    getSavedSpotifySession()
  );
  const [spotifyAuthError, setSpotifyAuthError] = useState<string | null>(null);
  const [spotifyCallbackState, setSpotifyCallbackState] = useState<
    'idle' | 'exchanging' | 'success' | 'error'
  >(() => {
    if (typeof window === 'undefined') return 'idle';
    const params = new URLSearchParams(window.location.search);
    return params.get('code') || params.get('error') ? 'exchanging' : 'idle';
  });

  const [isSitePlaying, setIsSitePlaying] = useState(false);
  const userPausedAmbientRef = useRef(false);
  const ambientStartedOnceRef = useRef(false);
  const activeViewRef = useRef<AppView>(activeView);

  useEffect(() => {
    activeViewRef.current = activeView;
  }, [activeView]);

  const selectedFrame = useMemo(
    () => FRAME_PRODUCTS.find((f) => f.id === selectedFrameId) || FRAME_PRODUCTS[0],
    [selectedFrameId]
  );

  const currentAssignments = useMemo(
    () => assignmentsByFrame[selectedFrame.id] || {},
    [assignmentsByFrame, selectedFrame.id]
  );

  const navigateTo = useCallback((view: AppView) => {
    if (view === 'songs') {
      ambientVinylPlayer.pause();
      setIsSitePlaying(false);
    }
    setActiveView(view);
    try {
      localStorage.setItem(ACTIVE_VIEW_KEY, view);
    } catch {
      // Ignore
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleToggleSiteAudio = useCallback(() => {
    if (ambientVinylPlayer.isPlaying()) {
      userPausedAmbientRef.current = true;
      ambientVinylPlayer.pause();
      setIsSitePlaying(false);
      return;
    }
    userPausedAmbientRef.current = false;
    void ambientVinylPlayer.play().then((started) => {
      if (started) {
        ambientStartedOnceRef.current = true;
        setIsSitePlaying(true);
      }
    });
  }, []);

  // Autoplay gentle ambient demo vinyl music on site enter; fall back to one-time first tap
  useEffect(() => {
    if (spotifyCallbackState !== 'idle') return;
    let disposed = false;
    let listenersAttached = false;

    const detachGestureListeners = () => {
      if (!listenersAttached) return;
      listenersAttached = false;
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('click', handleFirstGesture);
    };

    const handleFirstGesture = (event: Event) => {
      const target = event.target;
      if (target instanceof Element && target.closest('[data-ambient-toggle]')) {
        detachGestureListeners();
        return;
      }
      if (
        disposed ||
        userPausedAmbientRef.current ||
        ambientStartedOnceRef.current ||
        activeViewRef.current !== 'main'
      ) {
        if (userPausedAmbientRef.current || ambientStartedOnceRef.current) {
          detachGestureListeners();
        }
        return;
      }
      void ambientVinylPlayer.play().then((started) => {
        if (disposed) return;
        if (started) {
          ambientStartedOnceRef.current = true;
          setIsSitePlaying(true);
          detachGestureListeners();
        }
      });
    };

    const attachGestureListeners = () => {
      if (listenersAttached) return;
      listenersAttached = true;
      window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
      window.addEventListener('touchstart', handleFirstGesture, { passive: true });
      window.addEventListener('click', handleFirstGesture, { passive: true });
    };

    if (activeViewRef.current === 'main' && !userPausedAmbientRef.current) {
      void ambientVinylPlayer
        .play()
        .then((started) => {
          if (disposed) return;
          if (started) {
            ambientStartedOnceRef.current = true;
            setIsSitePlaying(true);
          } else {
            attachGestureListeners();
          }
        })
        .catch(() => {
          if (!disposed) attachGestureListeners();
        });
    } else {
      attachGestureListeners();
    }

    return () => {
      disposed = true;
      detachGestureListeners();
    };
  }, [spotifyCallbackState]);

  useEffect(() => {
    return () => {
      ambientVinylPlayer.destroy();
    };
  }, []);

  const scrollToProduct = useCallback(() => {
    document.getElementById('product')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleSelectFrame = useCallback((frameId: string) => {
    if (!FRAME_PRODUCTS.some((f) => f.id === frameId)) return;
    setSelectedFrameId(frameId);
    try {
      localStorage.setItem(SELECTED_FRAME_KEY, frameId);
    } catch {
      // Ignore
    }
  }, []);

  const handleSelectVersion = useCallback((versionId: FrameVersionId) => {
    setSelectedVersion(versionId);
    try {
      localStorage.setItem(SELECTED_VERSION_KEY, versionId);
    } catch {
      // Ignore
    }
  }, []);

  const handleSelectMaterial = useCallback((materialId: FrameMaterialId) => {
    setSelectedMaterial(materialId);
    try {
      localStorage.setItem(SELECTED_MATERIAL_KEY, materialId);
    } catch {
      // Ignore
    }
  }, []);

  const handleUpdateCurrentAssignments = useCallback(
    (next: DiscAssignments) => {
      setAssignmentsByFrame((prev) => ({
        ...prev,
        [selectedFrame.id]: next,
      }));
    },
    [selectedFrame.id]
  );

  const handleSpotifySessionCleared = useCallback(() => {
    setSpotifySession(null);
  }, []);

  const handleSpotifySessionUpdated = useCallback((session: SpotifySession) => {
    setSpotifySession(session);
    setSpotifyAuthError(null);
  }, []);

  const handleUploadCoverUrl = useCallback((url: string | null) => {
    setUploadedCoverUrl(url);
    try {
      if (!url) {
        localStorage.removeItem(COVER_STORAGE_KEY);
      } else if (!url.startsWith('blob:')) {
        localStorage.setItem(COVER_STORAGE_KEY, url);
      }
    } catch {
      // Ignore quota errors
    }
  }, []);

  const handleChangeFrameBackground = useCallback((next: FrameBackgroundState) => {
    const clean = sanitizeFrameBackground(next);
    setFrameBackground(clean);
    try {
      if (clean.presetId === 'white' && !clean.customImageUrl) {
        localStorage.removeItem(FRAME_BG_STORAGE_KEY);
      } else {
        localStorage.setItem(FRAME_BG_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch {
      // Ignore quota errors
    }
  }, []);

  // Process Spotify PKCE callback in the redirected tab/popup
  useEffect(() => {
    if (spotifyCallbackState !== 'exchanging') return;

    handleSpotifyCallback()
      .then((session) => {
        if (session) {
          setSpotifySession(session);
          setSpotifyAuthError(null);
          setSpotifyCallbackState('success');
          window.setTimeout(() => {
            try {
              window.close();
            } catch {
              // Browser may block closing tabs not opened by script
            }
          }, 600);
        } else {
          setSpotifyCallbackState('idle');
        }
      })
      .catch((err) => {
        setSpotifyAuthError(err instanceof Error ? err.message : 'Spotify холболт амжилтгүй.');
        setSpotifyCallbackState('error');
      });
  }, [spotifyCallbackState]);

  // Persist per-frame disc assignments to localStorage
  useEffect(() => {
    try {
      const cleanMap: AssignmentsByFrame = {};
      let hasAny = false;
      FRAME_PRODUCTS.forEach((frame) => {
        const clean = sanitizeDiscMap(assignmentsByFrame[frame.id], frame.discCount);
        if (Object.keys(clean).length > 0) {
          cleanMap[frame.id] = clean;
          hasAny = true;
        }
      });
      if (!hasAny) {
        localStorage.removeItem(STORAGE_KEY_V3);
      } else {
        localStorage.setItem(STORAGE_KEY_V3, JSON.stringify(cleanMap));
      }
    } catch {
      // Ignore quota errors
    }
  }, [assignmentsByFrame]);

  if (spotifyCallbackState !== 'idle') {
    return (
      <div className="min-h-[100svh] w-full bg-[#F2EFE9] text-[#141413] flex items-center justify-center p-6">
        <div className="w-full max-w-[420px] rounded-2xl border border-black/12 bg-white p-6 text-center shadow-sm space-y-4">
          {spotifyCallbackState === 'exchanging' && (
            <>
              <h1 className="text-lg font-bold text-[#141413]">Spotify холбож байна...</h1>
              <p className="text-sm text-[#525250]">Түр хүлээнэ үү.</p>
            </>
          )}
          {spotifyCallbackState === 'success' && (
            <>
              <h1 className="text-lg font-bold text-[#141413]">
                Spotify холбогдлоо. Энэ цонхыг хааж болно.
              </h1>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    try {
                      window.close();
                    } catch {
                      // Ignore
                    }
                  }}
                  className="rounded-full bg-[#1DB954] hover:bg-[#19a64a] text-[#111214] px-5 py-2.5 text-sm font-bold cursor-pointer"
                >
                  Цонх хаах
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSpotifyCallbackState('idle');
                    navigateTo('songs');
                  }}
                  className="rounded-full border border-black/20 bg-white hover:border-[#141413] text-[#141413] px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  Энд үргэлжлүүлэх
                </button>
              </div>
            </>
          )}
          {spotifyCallbackState === 'error' && (
            <>
              <h1 className="text-lg font-bold text-[#912822]">Spotify холболт амжилтгүй</h1>
              <p className="text-sm text-[#525250] leading-relaxed">
                {spotifyAuthError || 'Дахин оролдоно уу.'}
              </p>
              <button
                type="button"
                onClick={() => {
                  setSpotifyCallbackState('idle');
                  navigateTo('songs');
                }}
                className="rounded-full bg-[#141413] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Буцах
              </button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence mode="wait">
        {activeView === 'songs' ? (
          <motion.div
            key="songs"
            initial={{ opacity: 0, y: 14, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
          >
            <SongPickerWindow
              selectedFrame={selectedFrame}
              assignments={currentAssignments}
              onUpdateAssignments={handleUpdateCurrentAssignments}
              uploadedCoverUrl={uploadedCoverUrl}
              onUploadCoverUrl={handleUploadCoverUrl}
              frameBackground={frameBackground}
              onChangeFrameBackground={handleChangeFrameBackground}
              spotifySession={spotifySession}
              onSpotifySessionUpdated={handleSpotifySessionUpdated}
              onSpotifySessionCleared={handleSpotifySessionCleared}
              spotifyAuthError={spotifyAuthError}
              onBack={() => navigateTo('main')}
            />
          </motion.div>
        ) : activeView === 'order' ? (
          <motion.div
            key="order"
            initial={{ opacity: 0, y: 14, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="w-full"
          >
            <OrderWindow
              selectedFrame={selectedFrame}
              selectedVersion={selectedVersion}
              selectedMaterial={selectedMaterial}
              assignments={currentAssignments}
              uploadedCoverUrl={uploadedCoverUrl}
              frameBackground={frameBackground}
              onBack={() => navigateTo('main')}
              onOpenSongs={() => navigateTo('songs')}
            />
          </motion.div>
        ) : (
          <motion.div
            key="main"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10, scale: 0.99 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className="min-h-screen w-full bg-[#F2EFE9] text-[#141413] overflow-x-clip flex flex-col"
          >
            <main className="flex-1 w-full">
              <HeroSection
                isSitePlaying={isSitePlaying}
                onScrollToProduct={scrollToProduct}
                onOpenCustomizer={() => navigateTo('songs')}
              />

              <FrameShowcaseMain
                isSitePlaying={isSitePlaying}
                selectedFrame={selectedFrame}
                onSelectFrame={handleSelectFrame}
                selectedVersion={selectedVersion}
                onSelectVersion={handleSelectVersion}
                selectedMaterial={selectedMaterial}
                onSelectMaterial={handleSelectMaterial}
                assignments={currentAssignments}
                uploadedCoverUrl={uploadedCoverUrl}
                frameBackground={frameBackground}
                onChangeFrameBackground={handleChangeFrameBackground}
                onOpenSongsWindow={() => navigateTo('songs')}
                onOpenOrderWindow={() => navigateTo('order')}
              />

              <ProductDetailsSection />

              <HowItWorksSection />
            </main>

            {/* Quiet Footer */}
            <footer className="w-full bg-[#121316] text-[#C8C3BA] py-10 sm:py-12 border-t border-white/8">
              <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                <div>
                  <p className="font-display text-xl font-bold tracking-[0.04em] text-[#F2EFE9]">
                    VINYL FRAME
                  </p>
                  <p className="text-xs text-[#9C978E] mt-1">
                    6 · 9 · 12 · 16 дисктэй NFC винил дууны жааз
                  </p>
                </div>

                <nav className="flex flex-wrap items-center gap-6 text-xs font-medium">
                  <a href="#product" className="hover:text-[#F2EFE9] transition-colors">
                    Жаазны төрлүүд
                  </a>
                  <a href="#details" className="hover:text-[#F2EFE9] transition-colors">
                    Дэлгэрэнгүй мэдээлэл
                  </a>
                  <a href="#how-it-works" className="hover:text-[#F2EFE9] transition-colors">
                    Хэрхэн ажилладаг
                  </a>
                </nav>
              </div>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>

      {activeView !== 'songs' && (
        <FloatingAudioControl isPlaying={isSitePlaying} onToggle={handleToggleSiteAudio} />
      )}
    </MotionConfig>
  );
}
