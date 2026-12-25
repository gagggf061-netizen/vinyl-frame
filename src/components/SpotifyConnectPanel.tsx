import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Copy,
  Disc3,
  ExternalLink,
  LogOut,
  Settings2,
  Trash2,
  X,
} from 'lucide-react';
import { SpotifySession } from '../types';
import {
  clearSavedClientId,
  clearSpotifySession,
  getRedirectUri,
  getSavedClientId,
  getSavedSpotifySession,
  PRODUCTION_REDIRECT_URI,
  saveClientId,
  SPOTIFY_SESSION_KEY,
  startSpotifyPkceAuth,
} from '../utils/spotifyAuth';

interface SpotifyConnectPanelProps {
  session: SpotifySession | null;
  onSessionUpdated: (session: SpotifySession) => void;
  onSessionCleared: () => void;
  onClose: () => void;
  authError: string | null;
}

const POLL_DURATION_MS = 3 * 60 * 1000;
const POLL_INTERVAL_MS = 1000;

export function SpotifyConnectPanel({
  session,
  onSessionUpdated,
  onSessionCleared,
  onClose,
  authError,
}: SpotifyConnectPanelProps) {
  const [clientId, setClientId] = useState(getSavedClientId());
  const [savedNotice, setSavedNotice] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [error, setError] = useState<string | null>(authError);
  const [waitingForPopup, setWaitingForPopup] = useState(false);
  const [popupBlocked, setPopupBlocked] = useState(false);
  const [fallbackAuthUrl, setFallbackAuthUrl] = useState<string | null>(null);
  const [copiedUri, setCopiedUri] = useState<string | null>(null);

  const pollTimerRef = useRef<number | null>(null);
  const pollDeadlineRef = useRef<number>(0);

  const currentRedirectUri = getRedirectUri();
  const isProductionHost =
    typeof window !== 'undefined' &&
    window.location.origin === new URL(PRODUCTION_REDIRECT_URI).origin;
  const trimmedClientId = clientId.trim();
  const isClientIdEmpty = trimmedClientId.length === 0;

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    setError(authError);
  }, [authError]);

  useEffect(() => {
    if (session) {
      setWaitingForPopup(false);
      setPopupBlocked(false);
      setFallbackAuthUrl(null);
      stopPolling();
    }
  }, [session]);

  useEffect(() => {
    const checkForSavedSession = () => {
      const saved = getSavedSpotifySession();
      if (saved && saved.accessToken !== session?.accessToken) {
        stopPolling();
        setWaitingForPopup(false);
        setPopupBlocked(false);
        setFallbackAuthUrl(null);
        setError(null);
        onSessionUpdated(saved);
      }
    };

    const handleStorage = (e: StorageEvent) => {
      if (e.key === SPOTIFY_SESSION_KEY && e.newValue) {
        checkForSavedSession();
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
      stopPolling();
    };
  }, [onSessionUpdated, session?.accessToken]);

  const startWaitingForSession = () => {
    stopPolling();
    pollDeadlineRef.current = Date.now() + POLL_DURATION_MS;
    setWaitingForPopup(true);
    pollTimerRef.current = window.setInterval(() => {
      const saved = getSavedSpotifySession();
      if (saved && saved.accessToken !== session?.accessToken) {
        stopPolling();
        setWaitingForPopup(false);
        setPopupBlocked(false);
        setFallbackAuthUrl(null);
        setError(null);
        onSessionUpdated(saved);
        return;
      }
      if (Date.now() >= pollDeadlineRef.current) {
        stopPolling();
        setWaitingForPopup(false);
      }
    }, POLL_INTERVAL_MS);
  };

  const handleCopyUri = async (uri: string) => {
    try {
      await navigator.clipboard.writeText(uri);
      setCopiedUri(uri);
      window.setTimeout(() => setCopiedUri(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSaveClientId = () => {
    saveClientId(trimmedClientId);
    setSavedNotice(true);
    if (error && trimmedClientId) setError(null);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleConnect = async () => {
    setError(null);
    setPopupBlocked(false);
    setFallbackAuthUrl(null);

    if (!trimmedClientId) {
      setSetupOpen(true);
      setError('Эхлээд доорх тохиргооноос Spotify Client ID-гаа оруулна уу.');
      return;
    }

    try {
      const { url, opened } = await startSpotifyPkceAuth(trimmedClientId);
      setFallbackAuthUrl(url);
      startWaitingForSession();
      if (!opened) {
        setPopupBlocked(true);
        setError(
          'Шинэ цонх нээх зөвшөөрөл хэрэгтэй байна. Хөтчийн popup хаалтыг унтраагаад дахин оролдоно уу.'
        );
      }
    } catch (err) {
      setWaitingForPopup(false);
      setError(err instanceof Error ? err.message : 'Холбогдож чадсангүй.');
    }
  };

  const handleDisconnect = () => {
    stopPolling();
    clearSpotifySession();
    setWaitingForPopup(false);
    setPopupBlocked(false);
    setFallbackAuthUrl(null);
    onSessionCleared();
  };

  const handleClearClientId = () => {
    stopPolling();
    clearSavedClientId();
    clearSpotifySession();
    setClientId('');
    setError(null);
    setWaitingForPopup(false);
    setPopupBlocked(false);
    setFallbackAuthUrl(null);
    onSessionCleared();
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: -8, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.99 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="rounded-2xl border border-black/12 bg-white p-4 sm:p-5 text-[#141413] shadow-sm space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h4 className="text-base font-bold leading-tight text-[#141413]">
            Spotify account
          </h4>
          <p className="text-xs sm:text-sm text-[#525250] leading-relaxed">
            {session
              ? 'Бүртгэл холбогдлоо. Сүүлд сонссон, плейлист, хадгалсан дуунууд болон хайлтаас сонгон дискэндээ онооно уу.'
              : 'Өөрийн Spotify бүртгэлээр нэвтэрч сүүлд сонссон, плейлист болон дуртай дуунуудаа шууд авна.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Хаах"
          className="h-9 w-9 rounded-full hover:bg-black/8 flex items-center justify-center text-[#525250] shrink-0 cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {session ? (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-black/10">
          <div className="text-xs sm:text-sm min-w-0">
            <span className="text-[#525250]">Хэрэглэгч: </span>
            <span className="font-bold text-[#141413] break-words">
              {session.displayName || 'Spotify хэрэглэгч'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleClearClientId}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/15 px-3.5 py-2 text-xs font-medium text-[#525250] hover:text-[#912822] hover:border-[#912822] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Client ID арилгах</span>
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="inline-flex items-center gap-1.5 rounded-full border border-black/20 px-4 py-2 text-xs font-semibold text-[#141413] hover:bg-[#912822] hover:text-white hover:border-[#912822] transition-colors cursor-pointer whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Салгах</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {/* Primary Big Button */}
          <motion.button
            type="button"
            onClick={handleConnect}
            disabled={isClientIdEmpty}
            whileHover={isClientIdEmpty ? undefined : { y: -1, scale: 1.01 }}
            whileTap={isClientIdEmpty ? undefined : { scale: 0.98 }}
            className={`w-full rounded-full px-6 py-3.5 text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2.5 transition-colors shadow-sm ${
              isClientIdEmpty
                ? 'bg-[#DCDBD6] text-[#7A7A75] cursor-not-allowed shadow-none'
                : 'bg-[#1DB954] hover:bg-[#19a64a] text-[#111214] cursor-pointer'
            }`}
          >
            <Disc3 className="h-5 w-5 shrink-0" />
            <span>Spotify account-аар холбох</span>
          </motion.button>

          {isClientIdEmpty && (
            <p className="text-xs text-[#525250] text-center leading-relaxed">
              Эхлээд доорх{' '}
              <button
                type="button"
                onClick={() => setSetupOpen(true)}
                className="font-semibold text-[#141413] underline underline-offset-2 hover:text-[#912822] cursor-pointer"
              >
                Client ID тохиргоо
              </button>{' '}
              хэсэгт Spotify Client ID-гаа оруулна уу.
            </p>
          )}

          {waitingForPopup && !popupBlocked && (
            <p className="text-xs font-medium text-[#141413] bg-[#1DB954]/12 border border-[#1DB954]/30 rounded-xl px-3.5 py-2.5 leading-relaxed">
              Шинэ цонхонд Spotify-д нэвтэрч зөвшөөрнө үү. Холбогдмогц дуунууд автоматаар ачаалагдана.
            </p>
          )}

          {error && (
            <div className="text-xs font-semibold text-[#912822] bg-[#912822]/8 rounded-xl px-3.5 py-2.5 space-y-2 leading-relaxed">
              <p>{error}</p>
              {popupBlocked && fallbackAuthUrl && (
                <a
                  href={fallbackAuthUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1DB954] px-4 py-2 text-xs font-bold text-[#111214] hover:bg-[#19a64a] transition-colors"
                >
                  <span>Spotify нэвтрэх хуудсыг нээх</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          )}

          {waitingForPopup && !popupBlocked && fallbackAuthUrl && (
            <a
              href={fallbackAuthUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#525250] hover:text-[#141413] underline underline-offset-2"
            >
              <span>Шинэ цонх нээгдээгүй бол энд дарна уу</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}

          {/* Small collapsed Client ID setup inside panel */}
          <div className="border-t border-black/10 pt-2.5">
            <button
              type="button"
              onClick={() => setSetupOpen((v) => !v)}
              aria-expanded={setupOpen}
              className="w-full flex items-center justify-between gap-2 py-1.5 text-xs font-semibold text-[#525250] hover:text-[#141413] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Settings2 className="h-3.5 w-3.5" />
                <span>Client ID тохиргоо</span>
                {!isClientIdEmpty && (
                  <span className="text-[#168A3E] font-medium">· Хадгалсан</span>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${
                  setupOpen ? 'rotate-180' : ''
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {setupOpen && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="overflow-hidden"
                >
                  <div className="pt-3 space-y-3">
                    <ol className="rounded-xl bg-[#F4F3EF] border border-black/8 px-3.5 py-2.5 space-y-1 text-xs text-[#141413] leading-relaxed">
                      <li>
                        1){' '}
                        <a
                          href="https://developer.spotify.com/dashboard"
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold underline underline-offset-2 hover:text-[#1DB954] inline-flex items-center gap-1"
                        >
                          <span>developer.spotify.com/dashboard</span>
                          <ExternalLink className="h-3 w-3 shrink-0" />
                        </a>{' '}
                        дээр app үүсгэ
                      </li>
                      <li>2) Доорх Redirect URI-г яг хуулж бүртгэ</li>
                      <li>3) Client ID-г энд оруулаад хадгал</li>
                      <li>4) «Spotify account-аар холбох» дар</li>
                    </ol>

                    {/* Redirect URI copy box */}
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-semibold text-[#141413]">
                        Redirect URI (үндсэн сайт)
                      </p>
                      <div className="flex items-center gap-2">
                        <code className="flex-1 min-w-0 break-all rounded-lg bg-[#F4F3EF] border border-black/8 px-2.5 py-2 text-[11px] font-mono text-[#141413]">
                          {PRODUCTION_REDIRECT_URI}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopyUri(PRODUCTION_REDIRECT_URI)}
                          className="inline-flex items-center gap-1 rounded-lg border border-black/18 bg-white px-2.5 py-2 text-xs font-semibold text-[#141413] hover:bg-[#141413] hover:text-white transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                        >
                          {copiedUri === PRODUCTION_REDIRECT_URI ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                          <span>{copiedUri === PRODUCTION_REDIRECT_URI ? 'Хуулав' : 'Хуулах'}</span>
                        </button>
                      </div>

                      {!isProductionHost && (
                        <div className="pt-1 space-y-1">
                          <p className="text-[11px] text-[#525250]">
                            Одоогийн туршилтын хаяг (урьдчилан харах цонхонд):
                          </p>
                          <div className="flex items-center gap-2">
                            <code className="flex-1 min-w-0 break-all rounded-lg bg-[#F4F3EF] border border-black/8 px-2.5 py-1.5 text-[10px] font-mono text-[#525250]">
                              {currentRedirectUri}
                            </code>
                            <button
                              type="button"
                              onClick={() => handleCopyUri(currentRedirectUri)}
                              className="inline-flex items-center gap-1 rounded-lg border border-black/15 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#141413] hover:bg-[#141413] hover:text-white transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                            >
                              {copiedUri === currentRedirectUri ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{copiedUri === currentRedirectUri ? 'Хуулав' : 'Хуулах'}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Small Client ID input + save + clear */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="spotify-client-id"
                          className="text-[11px] font-semibold text-[#141413]"
                        >
                          Spotify Client ID
                        </label>
                        <button
                          type="button"
                          onClick={handleClearClientId}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[#525250] hover:text-[#912822] cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Client ID арилгах</span>
                        </button>
                      </div>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="spotify-client-id"
                          type="text"
                          value={clientId}
                          onChange={(e) => {
                            setClientId(e.target.value);
                            if (savedNotice) setSavedNotice(false);
                          }}
                          placeholder="Client ID энд оруулна уу..."
                          className="flex-1 min-w-0 rounded-xl border border-black/20 bg-white px-3 py-2 text-xs font-mono text-[#141413] placeholder:text-[#7A7A75] focus:outline-none focus:border-[#1DB954]"
                        />
                        <button
                          type="button"
                          onClick={handleSaveClientId}
                          className="rounded-xl bg-[#141413] hover:bg-[#2B2D33] text-white px-4 py-2 text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
                        >
                          {savedNotice ? 'Хадгаллаа' : 'Хадгалах'}
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </motion.div>
  );
}
