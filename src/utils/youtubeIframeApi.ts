export interface YouTubePlayerInstance {
  loadVideoById: (videoId: string, startSeconds?: number) => void;
  cueVideoById: (videoId: string, startSeconds?: number) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  stopVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState: () => number;
  getVolume?: () => number;
  unMute?: () => void;
  isMuted?: () => boolean;
  destroy?: () => void;
}

export interface YouTubePlayerEvent {
  target: YouTubePlayerInstance;
  data: number;
}

export interface YouTubeIframeApi {
  Player: new (
    element: HTMLElement | string,
    options: {
      width?: number | string;
      height?: number | string;
      videoId?: string;
      playerVars?: Record<string, string | number | undefined>;
      events?: {
        onReady?: (event: YouTubePlayerEvent) => void;
        onStateChange?: (event: YouTubePlayerEvent) => void;
        onError?: (event: YouTubePlayerEvent) => void;
      };
    }
  ) => YouTubePlayerInstance;
  PlayerState: {
    UNSTARTED: number;
    ENDED: number;
    PLAYING: number;
    PAUSED: number;
    BUFFERING: number;
    CUED: number;
  };
}

declare global {
  interface Window {
    YT?: YouTubeIframeApi;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let pendingPromise: Promise<YouTubeIframeApi> | null = null;

/**
 * Loads the official YouTube IFrame API script once across the entire app.
 */
export function loadYouTubeIframeApi(timeoutMs = 10000): Promise<YouTubeIframeApi> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Window unavailable'));
  }

  if (window.YT && typeof window.YT.Player === 'function') {
    return Promise.resolve(window.YT);
  }

  if (pendingPromise) return pendingPromise;

  pendingPromise = new Promise<YouTubeIframeApi>((resolve, reject) => {
    let settled = false;
    const prevReady = window.onYouTubeIframeAPIReady;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      pendingPromise = null;
      reject(new Error('YouTube IFrame API timed out'));
    }, timeoutMs);

    const finish = (api: YouTubeIframeApi) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(api);
    };

    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === 'function') {
        try {
          prevReady();
        } catch {
          // Ignore previous handler error
        }
      }
      if (window.YT && typeof window.YT.Player === 'function') {
        finish(window.YT);
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existingScript) {
      const script = document.createElement('script');
      script.src = 'https://www.youtube.com/iframe_api';
      script.async = true;
      script.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        pendingPromise = null;
        reject(new Error('Failed to load YouTube IFrame API'));
      };
      document.head.appendChild(script);
    } else if (window.YT && typeof window.YT.Player === 'function') {
      finish(window.YT);
    }
  });

  return pendingPromise;
}
