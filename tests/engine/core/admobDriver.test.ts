import { describe, expect, test, vi } from 'vitest';
import { anchoredBannerHeight, createAdMobDriver, resolveAdMobConfig } from '../../../src/engine/core/platform/admobDriver.ts';
import type { AdMobConfig, AdMobLike } from '../../../src/engine/core/platform/admobDriver.ts';
import { createAds } from '../../../src/engine/core/platform/platformServices.ts';

const CONFIG: AdMobConfig = { banner: 'banner-id', rewarded: 'rewarded-id', testing: true };

type Listener = (data?: unknown) => void;

/** Plugin giả: ghi lại lời gọi, cho phép bắn sự kiện thưởng/đóng như plugin thật. */
function fakePlugin(overrides: Partial<Record<string, unknown>> = {}) {
  const listeners = new Map<string, Listener>();
  const calls: string[] = [];
  const plugin = {
    initialize: vi.fn(async () => void calls.push('initialize')),
    requestConsentInfo: vi.fn(async () => ({
      status: 'NOT_REQUIRED',
      isConsentFormAvailable: false,
      canRequestAds: true,
      privacyOptionsRequirementStatus: 'NOT_REQUIRED',
    })),
    showConsentForm: vi.fn(async () => ({
      status: 'OBTAINED',
      canRequestAds: true,
      privacyOptionsRequirementStatus: 'REQUIRED',
    })),
    showPrivacyOptionsForm: vi.fn(async () => {}),
    showBanner: vi.fn(async () => void calls.push('showBanner')),
    hideBanner: vi.fn(async () => void calls.push('hideBanner')),
    resumeBanner: vi.fn(async () => void calls.push('resumeBanner')),
    removeBanner: vi.fn(async () => void calls.push('removeBanner')),
    prepareRewardVideoAd: vi.fn(async () => ({ adUnitId: 'x' })),
    showRewardVideoAd: vi.fn(() => new Promise(() => {})),
    addListener: vi.fn(async (name: string, fn: Listener) => {
      listeners.set(name, fn);
      return { remove: async () => void listeners.delete(name) };
    }),
    ...overrides,
  };
  return { plugin: plugin as unknown as AdMobLike, raw: plugin, calls, listeners };
}

/** Listeners of the rewarded flow only; the driver also keeps a banner-size listener for its whole life. */
function rewardListeners(listeners: Map<string, Listener>): number {
  return [...listeners.keys()].filter((name) => name !== 'bannerAdSizeChanged').length;
}

describe('resolveAdMobConfig', () => {
  test('mặc định dùng quảng cáo thử của Google', () => {
    const config = resolveAdMobConfig({});
    expect(config).toMatchObject({ testing: true });
    expect(config?.banner).toContain('ca-app-pub-3940256099942544');
    expect(config?.rewarded).toContain('ca-app-pub-3940256099942544');
  });

  test('USE_TEST_ADS=false và đủ ID thì dùng ID thật', () => {
    expect(
      resolveAdMobConfig({ VITE_ADMOB_USE_TEST_ADS: 'false', VITE_ADMOB_BANNER_ID: ' b ', VITE_ADMOB_REWARDED_ID: 'r' })
    ).toEqual({ banner: 'b', rewarded: 'r', testing: false });
  });

  test('USE_TEST_ADS=false mà thiếu ID thì tắt quảng cáo, không rơi về quảng cáo thử', () => {
    expect(resolveAdMobConfig({ VITE_ADMOB_USE_TEST_ADS: 'false', VITE_ADMOB_BANNER_ID: 'b' })).toBeNull();
  });
});

describe('AdMob driver: consent và khởi tạo', () => {
  test('canRequestAds=false thì không khởi tạo SDK, không hiện banner, rewarded là unavailable', async () => {
    const { plugin, raw } = fakePlugin({
      requestConsentInfo: vi.fn(async () => ({ status: 'REQUIRED', canRequestAds: false, privacyOptionsRequirementStatus: 'UNKNOWN' })),
    });
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.showBanner();
    expect(raw.initialize).not.toHaveBeenCalled();
    expect(raw.showBanner).not.toHaveBeenCalled();
    expect(await driver.showRewarded()).toBe('unavailable');
  });

  test('REQUIRED và có form thì hiện form consent rồi mới khởi tạo', async () => {
    const { plugin, raw, calls } = fakePlugin({
      requestConsentInfo: vi.fn(async () => ({ status: 'REQUIRED', isConsentFormAvailable: true, canRequestAds: false, privacyOptionsRequirementStatus: 'REQUIRED' })),
    });
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.init();
    expect(raw.showConsentForm).toHaveBeenCalledOnce();
    expect(calls).toContain('initialize');
    expect(driver.privacyOptionsRequired()).toBe(true);
  });

  test('rewardedReady chỉ đúng sau khi SDK khởi tạo xong, sai khi consent không cho phép', async () => {
    const ok = createAdMobDriver(fakePlugin().plugin, CONFIG);
    expect(ok.rewardedReady()).toBe(false);
    await ok.init();
    expect(ok.rewardedReady()).toBe(true);
    const denied = createAdMobDriver(
      fakePlugin({ requestConsentInfo: vi.fn(async () => ({ status: 'REQUIRED', canRequestAds: false, privacyOptionsRequirementStatus: 'UNKNOWN' })) }).plugin,
      CONFIG
    );
    await denied.init();
    expect(denied.rewardedReady()).toBe(false);
  });

  test('init gọi nhiều lần chỉ chạy UMP và SDK một lần', async () => {
    const { plugin, raw } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    await Promise.all([driver.init(), driver.init()]);
    expect(raw.requestConsentInfo).toHaveBeenCalledOnce();
    expect(raw.initialize).toHaveBeenCalledOnce();
  });

  test('UMP ném lỗi thì coi như không được phép yêu cầu quảng cáo', async () => {
    const { plugin, raw } = fakePlugin({ requestConsentInfo: vi.fn(async () => { throw new Error('network'); }) });
    const driver = createAdMobDriver(plugin, CONFIG);
    await expect(driver.init()).resolves.toBeUndefined();
    expect(raw.initialize).not.toHaveBeenCalled();
  });
});

describe('AdMob driver: banner', () => {
  test('show rồi hide rồi show: tạo một lần, sau đó ẩn/hiện lại', async () => {
    const { plugin, calls } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.showBanner();
    await driver.hideBanner();
    await driver.showBanner();
    expect(calls.filter((c) => c.endsWith('Banner'))).toEqual(['removeBanner', 'showBanner', 'hideBanner', 'resumeBanner']);
  });

  test('hide gọi trước khi SDK khởi tạo xong thì banner không hiện', async () => {
    const { plugin, raw } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    const shown = driver.showBanner();
    const hidden = driver.hideBanner();
    await Promise.all([shown, hidden]);
    expect(raw.showBanner).not.toHaveBeenCalled();
  });

  test('init gỡ banner còn sót từ lần tải trang trước, trước khi hiện banner mới', async () => {
    const { plugin, calls } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.showBanner();
    expect(calls.indexOf('removeBanner')).toBeGreaterThanOrEqual(0);
    expect(calls.indexOf('removeBanner')).toBeLessThan(calls.indexOf('showBanner'));
  });

  test('gỡ banner lỗi (chưa từng có banner) không chặn khởi tạo', async () => {
    const { plugin, raw } = fakePlugin({ removeBanner: vi.fn(async () => { throw new Error('none'); }) });
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.showBanner();
    expect(raw.showBanner).toHaveBeenCalled();
  });

  test('chiều cao banner theo sự kiện bannerAdSizeChanged và báo cho người nghe', async () => {
    const { plugin, listeners } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    const seen: number[] = [];
    const stop = driver.onBannerHeightChange!((h) => seen.push(h));
    expect(driver.bannerHeight!()).toBe(0);
    await driver.showBanner();
    listeners.get('bannerAdSizeChanged')!({ width: 392, height: 61 });
    expect(driver.bannerHeight!()).toBe(61);
    listeners.get('bannerAdSizeChanged')!({ width: 392, height: 61 });
    listeners.get('bannerAdSizeChanged')!({ width: 0, height: 0 });
    expect(driver.bannerHeight!()).toBe(0);
    expect(seen).toEqual([61, 0]);
    stop();
    listeners.get('bannerAdSizeChanged')!({ width: 392, height: 50 });
    expect(seen).toEqual([61, 0]);
  });
});

describe('AdMob driver: banner requests and slot', () => {
  test('map -> play: the new scene asks first, the old one releases after; the banner stays', async () => {
    const { plugin, raw } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.showBanner(); // map
    await driver.showBanner(); // play starts before the map is stopped
    await driver.hideBanner(); // map shutdown
    expect(raw.hideBanner).not.toHaveBeenCalled();
    await driver.hideBanner(); // play shutdown
    expect(raw.hideBanner).toHaveBeenCalledTimes(1);
  });

  test('an extra hide never drives the count below zero', async () => {
    const { plugin, raw } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.hideBanner();
    await driver.showBanner();
    expect(raw.showBanner).toHaveBeenCalledTimes(1);
  });

  test('slot: reserved from the first frame (screen estimate), widened by a taller real banner, kept after hiding', async () => {
    vi.stubGlobal('innerWidth', 392);
    vi.stubGlobal('innerHeight', 894);
    try {
      const { plugin, listeners } = fakePlugin();
      const driver = createAdMobDriver(plugin, CONFIG);
      expect(driver.bannerSlotHeight!()).toBe(61); // before init: same slot as later
      await driver.showBanner();
      listeners.get('bannerAdSizeChanged')!({ width: 392, height: 66 });
      listeners.get('bannerAdSizeChanged')!({ width: 0, height: 0 });
      expect(driver.bannerHeight!()).toBe(0);
      expect(driver.bannerSlotHeight!()).toBe(66);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  test('slot without consent to request ads is 0', async () => {
    const { plugin } = fakePlugin({
      requestConsentInfo: vi.fn(async () => ({ status: 'REQUIRED', isConsentFormAvailable: false, canRequestAds: false, privacyOptionsRequirementStatus: 'NOT_REQUIRED' })),
    });
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.init();
    expect(driver.bannerSlotHeight!()).toBe(0);
  });
});

describe('anchoredBannerHeight', () => {
  test('Google anchored adaptive sizing: 50 dp per 320 dp of width, clamped to 50..90 and 15% of the height', () => {
    expect(anchoredBannerHeight(392, 894)).toBe(61); // measured on a Redmi 12
    expect(anchoredBannerHeight(320, 640)).toBe(50);
    expect(anchoredBannerHeight(300, 640)).toBe(50);
    expect(anchoredBannerHeight(800, 1280)).toBe(90);
    expect(anchoredBannerHeight(800, 400)).toBe(60);
    expect(anchoredBannerHeight(0, 800)).toBe(0);
  });
});

describe('AdMob driver: rewarded', () => {
  async function run(events: string[]) {
    const { plugin, listeners } = fakePlugin();
    const driver = createAdMobDriver(plugin, CONFIG);
    const outcome = driver.showRewarded();
    await vi.waitFor(() => expect(rewardListeners(listeners)).toBe(4));
    await vi.waitFor(() => expect((plugin.showRewardVideoAd as ReturnType<typeof vi.fn>).mock.calls.length).toBe(1));
    for (const name of events) listeners.get(name)?.();
    return { outcome: await outcome, listeners };
  }

  test('nhận thưởng rồi đóng: rewarded', async () => {
    const { outcome } = await run(['onRewardedVideoAdReward', 'onRewardedVideoAdDismissed']);
    expect(outcome).toBe('rewarded');
  });

  test('đóng sớm không thưởng: dismissed, không treo dù plugin không resolve', async () => {
    const { outcome } = await run(['onRewardedVideoAdDismissed']);
    expect(outcome).toBe('dismissed');
  });

  test('không hiện được: unavailable', async () => {
    const { outcome } = await run(['onRewardedVideoAdFailedToShow']);
    expect(outcome).toBe('unavailable');
  });

  test('gỡ listener sau khi xong, không dồn lại sang lần sau', async () => {
    const { listeners } = await run(['onRewardedVideoAdDismissed']);
    await vi.waitFor(() => expect(rewardListeners(listeners)).toBe(0));
  });

  test('tải quảng cáo treo quá hạn: unavailable, không bật quảng cáo đến muộn', async () => {
    vi.useFakeTimers();
    try {
      let load: () => void = () => {};
      const { plugin, raw } = fakePlugin({
        prepareRewardVideoAd: vi.fn(() => new Promise<void>((resolve) => { load = resolve; })),
      });
      const driver = createAdMobDriver(plugin, CONFIG, { startTimeoutMs: 5000 });
      const outcome = driver.showRewarded();
      await vi.advanceTimersByTimeAsync(5000);
      expect(await outcome).toBe('unavailable');
      load();
      await vi.advanceTimersByTimeAsync(0);
      expect(raw.showRewardVideoAd).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });

  test('quảng cáo đã chiếu thì không bị cắt theo đồng hồ chờ', async () => {
    vi.useFakeTimers();
    try {
      const { plugin, listeners } = fakePlugin();
      const driver = createAdMobDriver(plugin, CONFIG, { startTimeoutMs: 5000 });
      const outcome = driver.showRewarded();
      await vi.advanceTimersByTimeAsync(0);
      listeners.get('onRewardedVideoAdShowed')?.();
      await vi.advanceTimersByTimeAsync(60_000);
      listeners.get('onRewardedVideoAdReward')?.();
      listeners.get('onRewardedVideoAdDismissed')?.();
      expect(await outcome).toBe('rewarded');
    } finally {
      vi.useRealTimers();
    }
  });

  test('tải quảng cáo thất bại: unavailable', async () => {
    const { plugin } = fakePlugin({ prepareRewardVideoAd: vi.fn(async () => { throw new Error('no fill'); }) });
    expect(await createAdMobDriver(plugin, CONFIG).showRewarded()).toBe('unavailable');
  });
});

describe('AdMob personalised ads consent', () => {
  test.each([true, false])('banner reads consent at request time: %s', async (allowed) => {
    const { plugin, raw } = fakePlugin();
    let personalized = !allowed;
    const driver = createAdMobDriver(plugin, { ...CONFIG, personalizedAds: () => personalized });
    await driver.init();
    personalized = allowed;
    await driver.showBanner();
    expect(raw.showBanner).toHaveBeenCalledWith(expect.objectContaining({ npa: !allowed }));
  });

  test('rewarded reads current consent for every request', async () => {
    const { plugin, raw } = fakePlugin({
      prepareRewardVideoAd: vi.fn(async () => { throw new Error('no fill'); }),
    });
    let personalized = true;
    const driver = createAdMobDriver(plugin, { ...CONFIG, personalizedAds: () => personalized });
    for (const allowed of [true, false, true]) {
      personalized = allowed;
      await driver.showRewarded();
      expect(raw.prepareRewardVideoAd).toHaveBeenLastCalledWith({
        adId: CONFIG.rewarded, isTesting: true, npa: !allowed,
      });
    }
  });

  test('omitting the callback preserves personalised requests', async () => {
    const { plugin, raw } = fakePlugin({
      prepareRewardVideoAd: vi.fn(async () => { throw new Error('no fill'); }),
    });
    const driver = createAdMobDriver(plugin, CONFIG);
    await driver.showBanner();
    await driver.showRewarded();
    expect(raw.showBanner).toHaveBeenCalledWith(expect.objectContaining({ npa: false }));
    expect(raw.prepareRewardVideoAd).toHaveBeenCalledWith(expect.objectContaining({ npa: false }));
  });
});

describe('AdsPort', () => {
  test('không có driver: mọi lệnh là no-op', async () => {
    const ads = createAds(null);
    await ads.init();
    ads.showBanner();
    ads.hideBanner();
    expect(await ads.showRewarded()).toBe('unavailable');
    expect(ads.rewardedReady()).toBe(false);
    expect(ads.privacyOptionsRequired()).toBe(false);
    expect(ads.bannerHeight()).toBe(0);
    expect(() => ads.onBannerHeightChange(() => {})()).not.toThrow();
    await ads.showPrivacyOptions();
  });

  test('chiều cao banner: driver ném lỗi thì coi như 0', () => {
    const boom = () => { throw new Error('sdk'); };
    const ads = createAds({
      init: async () => {}, showBanner: () => {}, hideBanner: () => {}, showRewarded: async () => 'unavailable',
      rewardedReady: () => false, privacyOptionsRequired: () => false, showPrivacyOptions: async () => {},
      bannerHeight: boom, onBannerHeightChange: boom,
    });
    expect(ads.bannerHeight()).toBe(0);
    expect(() => ads.onBannerHeightChange(() => {})()).not.toThrow();
  });

  test('driver ném lỗi hoặc reject không làm hỏng game', async () => {
    const boom = () => { throw new Error('sdk'); };
    const reject = () => Promise.reject(new Error('sdk'));
    const ads = createAds({ init: reject, showBanner: boom, hideBanner: reject, showRewarded: reject, rewardedReady: boom, privacyOptionsRequired: boom, showPrivacyOptions: reject });
    await expect(ads.init()).resolves.toBeUndefined();
    expect(() => { ads.showBanner(); ads.hideBanner(); }).not.toThrow();
    expect(await ads.showRewarded()).toBe('unavailable');
    expect(ads.privacyOptionsRequired()).toBe(false);
    await expect(ads.showPrivacyOptions()).resolves.toBeUndefined();
  });
});
