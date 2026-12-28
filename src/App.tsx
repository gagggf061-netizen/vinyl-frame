import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { FRAME_PRODUCTS } from './data/catalog';
import { DEFAULT_FRAME_BACKGROUND, sanitizeFrameBackground } from './data/frameBackgrounds';
import { FrameMaterialId, FrameVersionId } from './data/frameVersions';
import { AppView, DiscAssignments, FrameBackgroundState, Song } from './types';
import { GlobalPlayerProvider } from './context/GlobalPlayerContext';
import { ArtworkThemeProvider, useArtworkTheme } from './context/ArtworkThemeContext';
import { ContinuousSongBackdrop } from './components/ContinuousSongBackdrop';
import { HeroSection } from './components/HeroSection';
import { FrameShowcaseMain } from './components/FrameShowcaseMain';
import { SongPickerWindow } from './components/SongPickerWindow';
import { OrderWindow } from './components/OrderWindow';
import { ProductDetailsSection } from './components/ProductDetailsSection';
import { ProductSpecsSection } from './components/ProductSpecsSection';
import { ReviewsSection } from './components/ReviewsSection';
import { HowItWorksSection } from './components/HowItWorksSection';
import { BottomMiniPlayer } from './components/BottomMiniPlayer';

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

function AppShell() {
  const { theme } = useArtworkTheme();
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
  const [cleanView, setCleanView] = useState<boolean>(false);

  const selectedFrame = useMemo(
    () => FRAME_PRODUCTS.find((f) => f.id === selectedFrameId) || FRAME_PRODUCTS[0],
    [selectedFrameId]
  );

  const currentAssignments = useMemo(
    () => assignmentsByFrame[selectedFrame.id] || {},
    [assignmentsByFrame, selectedFrame.id]
  );

  const navigateTo = useCallback((view: AppView) => {
    setActiveView(view);
    try {
      localStorage.setItem(ACTIVE_VIEW_KEY, view);
    } catch {
      // Ignore
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const scrollToProduct = useCallback(() => {
    document.getElementById('product')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleSelectFrame = useCallback(
    (frameId: string) => {
      const nextFrame = FRAME_PRODUCTS.find((f) => f.id === frameId);
      if (!nextFrame || nextFrame.id === selectedFrameId) return;

      // Gracefully carry over the first N assigned songs when switching to an empty frame count
      setAssignmentsByFrame((prev) => {
        const targetExisting = prev[nextFrame.id] || {};
        const targetHasAny = Object.values(targetExisting).some(Boolean);
        if (targetHasAny) return prev;

        const sourceMap = prev[selectedFrameId] || {};
        const sortedEntries = Object.entries(sourceMap)
          .filter(([, song]) => Boolean(song))
          .map(([k, song]) => [Number(k), song!] as const)
          .sort((a, b) => a[0] - b[0]);

        if (sortedEntries.length === 0) return prev;
        const trimmed: DiscAssignments = {};
        sortedEntries.slice(0, nextFrame.discCount).forEach(([, song], i) => {
          trimmed[i] = song;
        });
        return {
          ...prev,
          [nextFrame.id]: trimmed,
        };
      });

      setSelectedFrameId(frameId);
      if (nextFrame.discCount === 6 && selectedVersion === 'bluetooth') {
        setSelectedVersion('standard');
        try {
          localStorage.setItem(SELECTED_VERSION_KEY, 'standard');
        } catch {
          // Ignore
        }
      }
      try {
        localStorage.setItem(SELECTED_FRAME_KEY, frameId);
      } catch {
        // Ignore
      }
    },
    [selectedFrameId, selectedVersion]
  );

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

  const isMainView = activeView === 'main';
  const usesArtworkTheme = activeView === 'main' || activeView === 'songs';

  return (
    <MotionConfig reducedMotion="user">
      {/* Viewport-fixed continuous artwork background (outside any transformed motion wrapper) */}
      <ContinuousSongBackdrop active={usesArtworkTheme} />

      <div
        style={usesArtworkTheme ? theme.cssVars : undefined}
        className="relative z-10 min-h-screen w-full"
      >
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
                onSelectFrame={handleSelectFrame}
                assignments={currentAssignments}
                onUpdateAssignments={handleUpdateCurrentAssignments}
                uploadedCoverUrl={uploadedCoverUrl}
                onUploadCoverUrl={handleUploadCoverUrl}
                frameBackground={frameBackground}
                onChangeFrameBackground={handleChangeFrameBackground}
                cleanView={cleanView}
                onToggleCleanView={() => setCleanView((v) => !v)}
                onSetCleanView={setCleanView}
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
              className="min-h-screen w-full bg-transparent text-[var(--ink)] overflow-x-clip flex flex-col transition-colors duration-700"
            >
              <main className="flex-1 w-full bg-transparent">
                <HeroSection
                  onScrollToProduct={scrollToProduct}
                  onOpenCustomizer={() => navigateTo('songs')}
                />

                <FrameShowcaseMain
                  selectedFrame={selectedFrame}
                  selectedVersion={selectedVersion}
                  onSelectVersion={handleSelectVersion}
                  selectedMaterial={selectedMaterial}
                  onSelectMaterial={handleSelectMaterial}
                  assignments={currentAssignments}
                  uploadedCoverUrl={uploadedCoverUrl}
                  frameBackground={frameBackground}
                  onOpenSongsWindow={() => navigateTo('songs')}
                  onOpenOrderWindow={() => navigateTo('order')}
                />

                <ReviewsSection />

                <ProductDetailsSection />

                <ProductSpecsSection />

                <HowItWorksSection />
              </main>

              {/* Quiet Footer flowing on the same continuous artwork surface */}
              <footer className="w-full bg-transparent text-[var(--ink-soft)] pt-10 pb-28 sm:pt-12 sm:pb-28 border-t border-[var(--divider)] transition-colors duration-700">
                <div className="max-w-[960px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
                  <div>
                    <p className="font-display text-xl font-bold tracking-[0.04em] text-[var(--ink)]">
                      VINYL FRAME
                    </p>
                    <p className="text-xs text-[var(--ink-muted)] mt-1">
                      6 · 9 · 12 · 16 дисктэй NFC винил дууны жааз
                    </p>
                  </div>

                  <nav className="flex flex-wrap items-center gap-6 text-xs font-medium">
                    <a href="#product" className="hover:text-[var(--ink)] transition-colors">
                      Жаазны төрлүүд
                    </a>
                    <a href="#reviews" className="hover:text-[var(--ink)] transition-colors">
                      Сэтгэгдэл
                    </a>
                    <a href="#details" className="hover:text-[var(--ink)] transition-colors">
                      Дэлгэрэнгүй мэдээлэл
                    </a>
                    <a href="#specs" className="hover:text-[var(--ink)] transition-colors">
                      Техникийн үзүүлэлт
                    </a>
                    <a href="#how-it-works" className="hover:text-[var(--ink)] transition-colors">
                      Хэрхэн ажилладаг
                    </a>
                  </nav>
                </div>
              </footer>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Fixed Bottom Sticky Mini Player shared across Main & Song Window */}
        {(isMainView || activeView === 'songs') && (
          <BottomMiniPlayer adaptiveTheme={usesArtworkTheme} />
        )}
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <GlobalPlayerProvider>
      <ArtworkThemeProvider>
        <AppShell />
      </ArtworkThemeProvider>
    </GlobalPlayerProvider>
  );
}
