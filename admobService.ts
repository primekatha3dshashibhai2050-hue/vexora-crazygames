import { soundEngine } from '../utils/sound';

export type RewardAdReason = 'hints' | 'heart';

interface CrazyGamesAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error: unknown) => void;
}

interface CrazyGamesSDK {
  init: () => Promise<void>;
  ad?: {
    requestAd: (
      adType: 'midgame' | 'rewarded',
      callbacks?: CrazyGamesAdCallbacks
    ) => void;
  };
  game?: {
    gameplayStart: () => void;
    gameplayStop: () => void;
    happytime?: () => void;
  };
}

declare global {
  interface Window {
    CrazyGames?: {
      SDK?: CrazyGamesSDK;
    };
  }
}

function getCrazyGamesSDK(): CrazyGamesSDK | null {
  if (typeof window === 'undefined') return null;
  return window.CrazyGames?.SDK ?? null;
}

class CrazyGamesAdService {
  private initPromise: Promise<void> | null = null;
  private initialized = false;
  private gameplayActive = false;

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    if (this.initPromise) return this.initPromise;

    this.initPromise = (async () => {
      const sdk = getCrazyGamesSDK();
      if (sdk?.init) {
        try {
          await sdk.init();
        } catch {
          // Graceful fallback in local/non-CrazyGames preview environments
        }
      }
      this.initialized = true;
    })();

    return this.initPromise;
  }

  /**
   * Preserves existing startup call signature in App.tsx without rendering any banner overlay.
   */
  public async showBanner(): Promise<void> {
    await this.initialize();
  }

  public async gameplayStart(): Promise<void> {
    await this.initialize();
    if (this.gameplayActive) return;

    const sdk = getCrazyGamesSDK();
    try {
      sdk?.game?.gameplayStart();
      this.gameplayActive = true;
    } catch {
      // Ignore in local preview
    }
  }

  public async gameplayStop(): Promise<void> {
    if (!this.gameplayActive) return;
    this.gameplayActive = false;

    const sdk = getCrazyGamesSDK();
    try {
      sdk?.game?.gameplayStop();
    } catch {
      // Ignore in local preview
    }
  }

  /**
   * Requests a CrazyGames midgame interstitial ad, muting audio during playback.
   */
  public async showInterstitial(): Promise<void> {
    await this.initialize();

    const sdk = getCrazyGamesSDK();
    if (!sdk?.ad?.requestAd) {
      return;
    }

    const wasMuted = soundEngine.isMuted();

    return new Promise<void>((resolve) => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        soundEngine.setMuted(wasMuted);
        resolve();
      };

      try {
        sdk.ad!.requestAd('midgame', {
          adStarted: () => {
            void this.gameplayStop();
            soundEngine.setMuted(true);
          },
          adFinished: () => {
            finish();
          },
          adError: () => {
            finish();
          },
        });
      } catch {
        finish();
      }
    });
  }

  /**
   * Requests a CrazyGames rewarded video ad (+2 Hints or +1 Extra Heart).
   * Resolves true only on adFinished (or in local preview when SDK is unavailable).
   */
  public async showRewardedAd(reason: RewardAdReason): Promise<boolean> {
    void reason;
    await this.initialize();

    const sdk = getCrazyGamesSDK();
    if (!sdk?.ad?.requestAd) {
      return true;
    }

    const wasMuted = soundEngine.isMuted();

    return new Promise<boolean>((resolve) => {
      let settled = false;
      const finish = (granted: boolean) => {
        if (settled) return;
        settled = true;
        soundEngine.setMuted(wasMuted);
        resolve(granted);
      };

      try {
        sdk.ad!.requestAd('rewarded', {
          adStarted: () => {
            void this.gameplayStop();
            soundEngine.setMuted(true);
          },
          adFinished: () => {
            finish(true);
          },
          adError: () => {
            finish(false);
          },
        });
      } catch {
        finish(false);
      }
    });
  }
}

export const admobService = new CrazyGamesAdService();
