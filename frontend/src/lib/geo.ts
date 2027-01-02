const KEY = 'stt_geo_v1'

export function geoSupported(): boolean {
  return 'geolocation' in navigator
}

export function geoEnabled(): boolean {
  try {
    return geoSupported() && localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

export function setGeoEnabled(enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(KEY, '1')
    else localStorage.removeItem(KEY)
  } catch {
    return
  }
}

export function locate(): Promise<{ lat: number; lng: number; accuracy_m: number } | null> {
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lng: coords.longitude, accuracy_m: coords.accuracy }),
      () => resolve(null),
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 6_000 },
    )
  })
}
