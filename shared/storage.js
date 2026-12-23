// shared/storage.js
// 集中管理 chrome.storage.local 中的「訂位設定檔」資料結構與存取邏輯。
// 這個模組只操作擴充套件自己的本機儲存空間，不會存取網頁內容。

const STORAGE_KEY = 'profiles';
const LAST_PROFILE_KEY = 'lastProfileId';

/**
 * @typedef {Object} BookingProfile
 * @property {string} id
 * @property {string} restaurantName      餐廳/場地名稱
 * @property {string} bookingUrl          訂位頁面連結（用於開啟新分頁）
 * @property {string} partySize           人數
 * @property {string} preferredDateRange  偏好日期區間（自由輸入文字，例如 "12/20-12/24"）
 * @property {string} preferredTimeWindow 偏好時段（自由輸入文字，例如 "18:00-19:30"）
 * @property {string} contactName         聯絡人姓名
 * @property {string} contactPhone        聯絡電話
 * @property {string} contactEmail        聯絡 Email
 * @property {string} notes               備註（例如兒童椅、過敏原、特殊場合）
 * @property {string} reminderAt          開搶提醒時間，ISO datetime-local 字串，可留空
 */

/** @returns {Promise<BookingProfile[]>} */
export async function getProfiles() {
  const result = await chrome.storage.local.get(STORAGE_KEY);
  return Array.isArray(result[STORAGE_KEY]) ? result[STORAGE_KEY] : [];
}

/** @param {BookingProfile[]} profiles */
export async function saveProfiles(profiles) {
  await chrome.storage.local.set({ [STORAGE_KEY]: profiles });
}

/** 快速面板最後選擇的設定檔；快捷鍵填入時使用它，找不到就用第一組。 */
export async function getActiveProfile() {
  const profiles = await getProfiles();
  const result = await chrome.storage.local.get(LAST_PROFILE_KEY);
  return profiles.find((p) => p.id === result[LAST_PROFILE_KEY]) || profiles[0] || null;
}

/** @param {string} id */
export async function setLastProfileId(id) {
  await chrome.storage.local.set({ [LAST_PROFILE_KEY]: id });
}

/** @param {BookingProfile} profile */
export async function upsertProfile(profile) {
  const profiles = await getProfiles();
  const index = profiles.findIndex((p) => p.id === profile.id);
  if (index === -1) {
    profiles.push(profile);
  } else {
    profiles[index] = profile;
  }
  await saveProfiles(profiles);
  return profiles;
}

/** @param {string} id */
export async function deleteProfile(id) {
  const profiles = await getProfiles();
  const next = profiles.filter((p) => p.id !== id);
  await saveProfiles(next);
  return next;
}

export function createEmptyProfile() {
  return {
    id: crypto.randomUUID(),
    restaurantName: '',
    bookingUrl: '',
    partySize: '',
    preferredDateRange: '',
    preferredTimeWindow: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    notes: '',
    reminderAt: ''
  };
}
