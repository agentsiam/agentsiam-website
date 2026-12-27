import type { Dictionary } from "@/i18n/dictionaries/en";

/**
 * The places a pool house's landmarks are chosen from, and the only list of them. A name is its
 * `near…` key in the dictionaries, so a page can show it in all three languages. To add one: the
 * three names, then a line here. Coordinates are from the site's guide (scripts/guide-cache.json)
 * or Overture Maps, release 2026-12-16; they only have to be good to about 100 m.
 *
 * daily: shopping a guest does every week. sight: worth a visit, and known by name. hub: how
 * far it is from everything.
 */
export type LandmarkKind = "daily" | "sight" | "hub";
export type LandmarkPlace = { key: keyof Dictionary & `near${string}`; kind: LandmarkKind; lat: number; lng: number };

export const LANDMARK_PLACES: LandmarkPlace[] = [
  { key: "nearMaya", kind: "daily", lat: 18.8023, lng: 98.9672 },
  { key: "nearCentralAirport", kind: "daily", lat: 18.7691, lng: 98.9748 },
  { key: "nearCentralFestival", kind: "daily", lat: 18.807, lng: 99.0179 },
  { key: "nearKadFarangVillage", kind: "daily", lat: 18.7015, lng: 98.932 },
  { key: "nearKadFarangMaeRim", kind: "daily", lat: 18.9018, lng: 98.9489 },
  { key: "nearMeechokPlaza", kind: "daily", lat: 18.8237, lng: 99.0111 },
  { key: "nearMetaMall", kind: "daily", lat: 18.8213, lng: 99.0411 },
  { key: "nearOasisSaraphi", kind: "daily", lat: 18.7143, lng: 99.0351 },
  { key: "nearWarorotMarket", kind: "daily", lat: 18.7904, lng: 99.0006 },
  { key: "nearThaninMarket", kind: "daily", lat: 18.8044, lng: 98.984 },
  { key: "nearTonPhayomMarket", kind: "daily", lat: 18.7904, lng: 98.9612 },
  { key: "nearMaeHiaMarket", kind: "daily", lat: 18.7477, lng: 98.9418 },
  { key: "nearHangDongMarket", kind: "daily", lat: 18.6894, lng: 98.9209 },
  { key: "nearMaeJoMarket", kind: "daily", lat: 18.901, lng: 99.0056 },
  { key: "nearTaweerotMarket", kind: "daily", lat: 19.0127, lng: 98.9442 },

  { key: "nearNightBazaar", kind: "sight", lat: 18.7853, lng: 99.0003 },
  { key: "nearWuaLai", kind: "sight", lat: 18.7809, lng: 98.9878 },
  { key: "nearWatSriSuphan", kind: "sight", lat: 18.7787, lng: 98.9837 },
  { key: "nearWatChediLuang", kind: "sight", lat: 18.787, lng: 98.9866 },
  { key: "nearWatPhraSingh", kind: "sight", lat: 18.7885, lng: 98.982 },
  { key: "nearWatKetKaram", kind: "sight", lat: 18.7922, lng: 99.0028 },
  { key: "nearWatSuanDok", kind: "sight", lat: 18.7883, lng: 98.9679 },
  { key: "nearWatUmong", kind: "sight", lat: 18.7833, lng: 98.9512 },
  { key: "nearDoiSuthep", kind: "sight", lat: 18.805, lng: 98.9216 },
  { key: "nearDoiKham", kind: "sight", lat: 18.7594, lng: 98.9188 },
  { key: "nearJingJaiMarket", kind: "sight", lat: 18.8062, lng: 98.9956 },
  { key: "nearChamchaMarket", kind: "sight", lat: 18.7853, lng: 99.0477 },
  { key: "nearMaiiam", kind: "sight", lat: 18.7572, lng: 99.0937 },
  { key: "nearBoSang", kind: "sight", lat: 18.7655, lng: 99.0815 },
  { key: "nearWiangKumKam", kind: "sight", lat: 18.7447, lng: 98.9944 },
  { key: "nearRoyalParkRajapruek", kind: "sight", lat: 18.7479, lng: 98.925 },
  { key: "nearNightSafari", kind: "sight", lat: 18.7424, lng: 98.9173 },
  { key: "nearGrandCanyon", kind: "sight", lat: 18.696, lng: 98.892 },
  { key: "nearBanTawai", kind: "sight", lat: 18.6844, lng: 98.9513 },
  { key: "nearHuayTuengThao", kind: "sight", lat: 18.8666, lng: 98.9449 },
  { key: "nearMaeSaWaterfall", kind: "sight", lat: 18.9063, lng: 98.896 },
  { key: "nearBotanicGarden", kind: "sight", lat: 18.8913, lng: 98.8627 },
  { key: "nearWatDoiSaket", kind: "sight", lat: 18.8718, lng: 99.1404 },

  { key: "nearCnxAirport", kind: "hub", lat: 18.7697, lng: 98.9684 },
  { key: "nearThaPhaeGate", kind: "hub", lat: 18.7878, lng: 98.9934 },
];
