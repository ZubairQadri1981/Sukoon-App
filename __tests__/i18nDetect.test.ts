/**
 * The app follows the phone's language (there is no in-app switch), so the
 * device read must work on Android's new architecture, where native modules
 * no longer expose their constants as properties: only
 * `I18nManager.getConstants()` carries the locale.
 */

type RN = {
  Platform: { OS: string; select: (s: Record<string, unknown>) => unknown };
  NativeModules: Record<string, any>;
  I18nManager?: Record<string, any>;
};

async function localeWith(rn: RN): Promise<string> {
  let loc = '';
  jest.resetModules();
  jest.doMock('react-native', () => rn);
  await jest.isolateModulesAsync(async () => {
    const { i18n } = require('../lib/i18n');
    await i18n.load();
    loc = i18n.getLocale();
  });
  return loc;
}

const android = (extra: Partial<RN>): RN => ({
  Platform: { OS: 'android', select: (s) => s.android ?? s.default },
  NativeModules: {},
  ...extra,
});

describe('device language on Android', () => {
  it('an Urdu phone gets Urdu (new architecture: constants via getConstants)', async () => {
    const rn = android({
      I18nManager: { getConstants: () => ({ localeIdentifier: 'ur_PK', isRTL: true }) },
    });
    expect(await localeWith(rn)).toBe('ur');
  });

  it('handles the locale with a numbering extension', async () => {
    const rn = android({
      I18nManager: { getConstants: () => ({ localeIdentifier: 'ur_PK_#u-nu-latn' }) },
    });
    expect(await localeWith(rn)).toBe('ur');
  });

  it('an English phone gets English', async () => {
    const rn = android({ I18nManager: { getConstants: () => ({ localeIdentifier: 'en_US' }) } });
    expect(await localeWith(rn)).toBe('en');
  });

  it('still reads the old-architecture property', async () => {
    const rn = android({ NativeModules: { I18nManager: { localeIdentifier: 'ur_IN' } } });
    expect(await localeWith(rn)).toBe('ur');
  });

  it('falls back to English when nothing is known', async () => {
    expect(await localeWith(android({}))).toBe('en');
  });
});
