/**
 * locationName — the place name keeps its old string contract, and the ISO country code
 * is captured best-effort from whichever geocoder answers. No network: fetch and
 * expo-location are mocked.
 */

const reverseGeocodeAsync = jest.fn();
jest.mock('expo-location', () => ({ reverseGeocodeAsync: (...a: unknown[]) => reverseGeocodeAsync(...a) }));

import { formatCoords, resolveLocation, resolveLocationName } from '../lib/locationName';

const okJson = (body: unknown) => Promise.resolve({ json: () => Promise.resolve(body) });
let fetchMock: jest.Mock;

beforeEach(() => {
  reverseGeocodeAsync.mockReset();
  fetchMock = jest.fn();
  (global as any).fetch = fetchMock;
});

describe('resolveLocation — BigDataCloud first', () => {
  it('returns the name and the upper-cased country code', async () => {
    fetchMock.mockReturnValueOnce(okJson({ city: 'Lahore', countryName: 'Pakistan', countryCode: 'pk' }));
    expect(await resolveLocation(31.52, 74.36)).toEqual({ name: 'Lahore, Pakistan', country: 'PK' });
    expect(String(fetchMock.mock.calls[0][0])).toContain('bigdatacloud');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('falls back through locality / principalSubdivision for the name, as before', async () => {
    fetchMock.mockReturnValueOnce(okJson({ locality: 'Tromsø', countryName: 'Norway', countryCode: 'NO' }));
    expect(await resolveLocation(69.65, 18.95)).toEqual({ name: 'Tromsø, Norway', country: 'NO' });
  });

  it('a name without a usable country code still returns the name', async () => {
    fetchMock.mockReturnValueOnce(okJson({ city: 'Somewhere', countryName: 'Nowhere' }));
    expect(await resolveLocation(1, 1)).toEqual({ name: 'Somewhere, Nowhere', country: undefined });
  });

  it.each([['xyz'], [''], [' '], [5], [null], [{}], ['p'], ['p k']])('ignores a malformed country code (%p)', async (code) => {
    fetchMock.mockReturnValueOnce(okJson({ city: 'A', countryName: 'B', countryCode: code }));
    expect((await resolveLocation(1, 1)).country).toBeUndefined();
  });

  it('an empty answer falls through to the next geocoder', async () => {
    fetchMock.mockReturnValueOnce(okJson({})).mockReturnValueOnce(okJson({ address: { city: 'London', country: 'United Kingdom', country_code: 'gb' } }));
    expect(await resolveLocation(51.5, -0.12)).toEqual({ name: 'London, United Kingdom', country: 'GB' });
    expect(String(fetchMock.mock.calls[1][0])).toContain('nominatim');
  });
});

describe('resolveLocation — Nominatim, then the platform geocoder', () => {
  it('Nominatim address.country_code is upper-cased', async () => {
    fetchMock.mockRejectedValueOnce(new Error('offline')).mockReturnValueOnce(okJson({ address: { town: 'Leeds', country: 'United Kingdom', country_code: 'gb' } }));
    expect(await resolveLocation(53.8, -1.55)).toEqual({ name: 'Leeds, United Kingdom', country: 'GB' });
  });

  it('expo-location isoCountryCode is used last', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    reverseGeocodeAsync.mockResolvedValueOnce([{ city: 'Dubai', country: 'United Arab Emirates', isoCountryCode: 'AE' }]);
    expect(await resolveLocation(25.2, 55.27)).toEqual({ name: 'Dubai, United Arab Emirates', country: 'AE' });
    expect(reverseGeocodeAsync).toHaveBeenCalledWith({ latitude: 25.2, longitude: 55.27 });
  });

  it('expo-location with a null isoCountryCode gives the name only', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    reverseGeocodeAsync.mockResolvedValueOnce([{ region: 'Somewhere', country: 'Land', isoCountryCode: null }]);
    expect(await resolveLocation(1, 2)).toEqual({ name: 'Somewhere, Land', country: undefined });
  });

  it('everything failing yields an empty name and no country — never throws', async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    reverseGeocodeAsync.mockRejectedValue(new Error('no geocoder'));
    expect(await resolveLocation(1, 2)).toEqual({ name: '' });
  });
});

describe('resolveLocationName keeps its original string contract', () => {
  it('returns just the name', async () => {
    fetchMock.mockReturnValueOnce(okJson({ city: 'Lahore', countryName: 'Pakistan', countryCode: 'PK' }));
    const name = await resolveLocationName(31.52, 74.36);
    expect(name).toBe('Lahore, Pakistan');
    expect(typeof name).toBe('string');
  });

  it("returns '' when nothing resolves", async () => {
    fetchMock.mockRejectedValue(new Error('offline'));
    reverseGeocodeAsync.mockResolvedValue([]);
    expect(await resolveLocationName(1, 2)).toBe('');
  });
});

describe('formatCoords (unchanged)', () => {
  it('is hemisphere-correct', () => {
    expect(formatCoords(31.52, 74.36)).toBe('31.52°N, 74.36°E');
    expect(formatCoords(-54.8, -68.3)).toBe('54.80°S, 68.30°W');
  });
});
