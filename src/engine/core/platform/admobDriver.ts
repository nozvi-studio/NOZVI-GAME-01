import type { AdMobPlugin } from '@capacitor-community/admob';
import {
  AdmobConsentStatus,
  BannerAdPluginEvents,
  BannerAdPosition,
  BannerAdSize,
  RewardAdPluginEvents,
} from '@capacitor-community/admob';
import type { RewardedOutcome } from './platformPort.ts';
import type { AdsDriver } from './platformServices.ts';

export type AdMobConfig = {
  banner: string;
  rewarded: string;
  /** true: yêu cầu quảng cáo thử của Google (không tính tiền, không rủi ro bị khoá tài khoản). */
  testing: boolean;
  /** Read the player's current choice for each ad request. Defaults to true. */
  personalizedAds?: () => boolean;
};

/** ID thử công khai của Google: https://developers.google.com/admob/android/test-ads */
const TEST_BANNER_ID = 'ca-app-pub-3940256099942544/6300978111';
const TEST_REWARDED_ID = 'ca-app-pub-3940256099942544/5224354917';

type AdsEnv = Readonly<Record<string, unknown>>;

const text = (value: unknown): string | undefined => (typeof value === 'string' ? value.trim() : undefined);

/**
 * Mặc định là quảng cáo thử: chỉ khi `VITE_ADMOB_USE_TEST_ADS=false` và có đủ ID thật mới đổi sang
 * quảng cáo thật. Thiếu ID thật thì trả null (tắt quảng cáo) chứ không lặng lẽ phát quảng cáo thử.
 */
export function resolveAdMobConfig(env: AdsEnv): AdMobConfig | null {
  if (env['VITE_ADMOB_USE_TEST_ADS'] !== 'false') {
    return { banner: TEST_BANNER_ID, rewarded: TEST_REWARDED_ID, testing: true };
  }
  const banner = text(env['VITE_ADMOB_BANNER_ID']);
  const rewarded = text(env['VITE_ADMOB_REWARDED_ID']);
  if (!banner || !rewarded) return null;
  return { banner, rewarded, testing: false };
}

export type AdMobLike = Pick<
  AdMobPlugin,
  | 'initialize'
  | 'requestConsentInfo'
  | 'showConsentForm'
  | 'showPrivacyOptionsForm'
  | 'showBanner'
  | 'hideBanner'
  | 'resumeBanner'
  | 'removeBanner'
  | 'prepareRewardVideoAd'
  | 'showRewardVideoAd'
  | 'addListener'
>;

type BannerState = 'none' | 'shown' | 'hidden';

/**
 * Chiều cao (dp = px CSS) của banner anchored adaptive cho một bề ngang màn hình, theo cách Google Mobile Ads
 * tính: 50 dp cho mỗi 320 dp bề ngang, không dưới 50 dp, không quá 90 dp và không quá 15% chiều cao màn.
 * Dùng để chừa chỗ trước khi banner đầu tiên tải xong; đo trên Redmi 12 (392 dp): 61 dp, khớp.
 */
export function anchoredBannerHeight(widthDp: number, heightDp: number): number {
  if (!(widthDp > 0)) return 0;
  const cap = heightDp > 0 ? Math.min(90, Math.floor(heightDp * 0.15)) : 90;
  return Math.max(50, Math.min(cap, Math.round((widthDp * 50) / 320)));
}

/** Quá hạn này mà quảng cáo chưa bắt đầu chiếu (tải chậm hoặc không phản hồi) thì coi như không có quảng cáo. */
export const REWARDED_START_TIMEOUT_MS = 10_000;

export function createAdMobDriver(
  admob: AdMobLike,
  config: AdMobConfig,
  options: { startTimeoutMs?: number } = {}
): AdsDriver {
  const startTimeoutMs = options.startTimeoutMs ?? REWARDED_START_TIMEOUT_MS;
  const personalizedAds = config.personalizedAds ?? (() => true);
  let ready: Promise<boolean> | null = null;
  let sdkReady = false;
  /** True once consent + SDK start has finished, whatever its outcome. */
  let initDone = false;
  let privacyRequired = false;
  /**
   * Số scene đang muốn có banner. Đếm chứ không dùng cờ: khi chuyển scene, scene mới bật banner trước rồi
   * scene cũ mới tắt (SceneDirector dừng scene cũ sau màn chuyển), nên một cờ sẽ bị lệnh tắt muộn ghi đè.
   */
  let bannerRequests = 0;
  let banner: BannerState = 'none';
  let rewardedBusy = false;
  let bannerHeight = 0;
  /** Chiều cao lần cuối banner thật sự hiện; giữ lại cả khi banner ẩn để scene sau biết chừa chỗ. */
  let lastShownHeight = 0;
  const heightListeners = new Set<(cssPx: number) => void>();
  const setBannerHeight = (cssPx: number): void => {
    const next = Number.isFinite(cssPx) && cssPx > 0 ? cssPx : 0;
    if (next === bannerHeight) return;
    bannerHeight = next;
    if (next > 0) lastShownHeight = next;
    for (const listener of heightListeners) listener(next);
  };

  /** UMP trước, rồi mới khởi tạo SDK; chỉ yêu cầu quảng cáo khi UMP cho phép. */
  const init = (): Promise<boolean> => {
    ready ??= (async (): Promise<boolean> => {
      // Plugin native sống lâu hơn trang web: WebView tải lại (Android thu hồi tiến trình render khi
      // thiếu RAM) thì banner cũ vẫn nằm đó trong khi driver mới tưởng chưa có gì, và che cả màn chơi.
      // Gỡ nó trước khi làm gì khác; chưa từng có banner thì plugin bỏ qua.
      try {
        await admob.removeBanner();
      } catch {
        // không có banner để gỡ
      }
      try {
        // Chiều cao (dp = px CSS) đến khi banner tải xong, và về 0 khi ẩn hoặc gỡ.
        await admob.addListener(BannerAdPluginEvents.SizeChanged, (size) => setBannerHeight(size.height));
      } catch {
        // không theo dõi được: coi như banner không chiếm chỗ
      }
      try {
        let info = await admob.requestConsentInfo();
        if (info.status === AdmobConsentStatus.REQUIRED && info.isConsentFormAvailable) {
          info = await admob.showConsentForm();
        }
        privacyRequired = String(info.privacyOptionsRequirementStatus) === 'REQUIRED';
        if (!info.canRequestAds) return false;
        await admob.initialize({ initializeForTesting: config.testing });
        sdkReady = true;
        return true;
      } catch {
        return false;
      }
    })().then((ok) => {
      initDone = true;
      return ok;
    });
    return ready;
  };

  /** Banner được bật/tắt theo số yêu cầu mới nhất, kể cả khi SDK còn đang khởi tạo. */
    const wantBanner = (): boolean => bannerRequests > 0;
  const syncBanner = async (): Promise<void> => {
    if (!(await init())) return;
    if (wantBanner() && banner === 'none') {
      banner = 'shown';
      await admob.showBanner({
        adId: config.banner,
        adSize: BannerAdSize.ADAPTIVE_BANNER,
        position: BannerAdPosition.BOTTOM_CENTER,
        isTesting: config.testing,
        npa: !personalizedAds(),
      });
    } else if (wantBanner() && banner === 'hidden') {
      banner = 'shown';
      await admob.resumeBanner();
    } else if (!wantBanner() && banner === 'shown') {
      banner = 'hidden';
      await admob.hideBanner();
    }
  };

  return {
    async init() {
      await init();
    },
    showBanner() {
      bannerRequests += 1;
      return syncBanner();
    },
    hideBanner() {
      bannerRequests = Math.max(0, bannerRequests - 1);
      return syncBanner();
    },
    bannerHeight: () => bannerHeight,
    bannerSlotHeight() {
      // Same slot on every screen from the first frame (owner: the banner runs through the whole game and the
      // layout must not change between levels): reserved while the SDK is still starting, dropped only once
      // it is known that ads may not be requested.
      if (initDone && !sdkReady) return 0;
      const view = globalThis as { innerWidth?: number; innerHeight?: number };
      return Math.max(anchoredBannerHeight(view.innerWidth ?? 0, view.innerHeight ?? 0), lastShownHeight);
    },
    onBannerHeightChange(listener) {
      heightListeners.add(listener);
      return () => heightListeners.delete(listener);
    },
    async showRewarded(): Promise<RewardedOutcome> {
      if (rewardedBusy || !(await init())) return 'unavailable';
      rewardedBusy = true;
      let rewarded = false;
      let settled = false;
      let finish: (outcome: RewardedOutcome) => void = () => {};
      const done = new Promise<RewardedOutcome>((resolve) => {
        finish = (outcome) => {
          settled = true;
          resolve(outcome);
        };
      });
      const handles: { remove(): Promise<void> }[] = [];
      // Đồng hồ chạy từ lúc bắt đầu tải đến lúc quảng cáo thật sự chiếu; xem quảng cáo lâu không bị tính.
      const startTimer = setTimeout(() => finish('unavailable'), startTimeoutMs);
      try {
        handles.push(
          await admob.addListener(RewardAdPluginEvents.Rewarded, () => {
            rewarded = true;
          }),
          // Thưởng đến trước lúc đóng; đợi đóng rồi mới trả kết quả để người chơi về lại game.
          await admob.addListener(RewardAdPluginEvents.Dismissed, () => finish(rewarded ? 'rewarded' : 'dismissed')),
          await admob.addListener(RewardAdPluginEvents.FailedToShow, () => finish('unavailable')),
          await admob.addListener(RewardAdPluginEvents.Showed, () => clearTimeout(startTimer))
        );
        // Không await: tải treo thì để đồng hồ ở trên cắt, và quảng cáo đến muộn sau đó không được bật lên nữa.
        admob
          .prepareRewardVideoAd({ adId: config.rewarded, isTesting: config.testing, npa: !personalizedAds() })
          .then(() => {
            if (settled) return;
            // Plugin chỉ resolve lời gọi này khi có thưởng; đóng sớm thì nó treo, nên không await.
            admob.showRewardVideoAd().catch(() => finish(rewarded ? 'rewarded' : 'unavailable'));
          })
          .catch(() => finish('unavailable'));
        return await done;
      } catch {
        return 'unavailable';
      } finally {
        clearTimeout(startTimer);
        rewardedBusy = false;
        for (const handle of handles) void handle.remove();
      }
    },
    rewardedReady: () => sdkReady,
    privacyOptionsRequired: () => privacyRequired,
    showPrivacyOptions: () => admob.showPrivacyOptionsForm(),
  };
}
