// background/service-worker.js
// 1. 開搶提醒：到了使用者設定的時間，跳出瀏覽器通知。
// 2. 快捷鍵填入：使用者按下快捷鍵時，把目前設定檔的聯絡資料填入目前分頁。

import { getProfiles, getActiveProfile } from '../shared/storage.js';
import { fillActiveTab, formatFillResult } from '../shared/fill-form.js';

const ALARM_PREFIX = 'reminder-';
const FILL_COMMAND = 'fill-contact';
const FILL_NOTIFICATION_ID = 'fill-result';

async function clearAllReminderAlarms() {
  const alarms = await chrome.alarms.getAll();
  const toClear = alarms.filter((alarm) => alarm.name.startsWith(ALARM_PREFIX));
  await Promise.all(toClear.map((alarm) => chrome.alarms.clear(alarm.name)));
}

async function scheduleReminders() {
  await clearAllReminderAlarms();
  const profiles = await getProfiles();
  const now = Date.now();

  for (const profile of profiles) {
    if (!profile.reminderAt) continue;
    const when = new Date(profile.reminderAt).getTime();
    if (Number.isNaN(when) || when <= now) continue;
    chrome.alarms.create(ALARM_PREFIX + profile.id, { when });
  }
}

chrome.runtime.onInstalled.addListener(scheduleReminders);
chrome.runtime.onStartup.addListener(scheduleReminders);

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName === 'local' && changes.profiles) {
    scheduleReminders();
  }
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith(ALARM_PREFIX)) return;

  const id = alarm.name.slice(ALARM_PREFIX.length);
  const profiles = await getProfiles();
  const profile = profiles.find((p) => p.id === id);
  if (!profile) return;

  chrome.notifications.create(alarm.name, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: `開搶提醒：${profile.restaurantName || '未命名設定檔'}`,
    message:
      `人數 ${profile.partySize || '未設定'}，` +
      `偏好時段 ${profile.preferredTimeWindow || '未設定'}。` +
      '點擊此通知以手動開啟訂位連結。',
    priority: 2,
    requireInteraction: true
  });
});

chrome.notifications.onClicked.addListener(async (notificationId) => {
  if (!notificationId.startsWith(ALARM_PREFIX)) return;

  const id = notificationId.slice(ALARM_PREFIX.length);
  const profiles = await getProfiles();
  const profile = profiles.find((p) => p.id === id);

  if (profile && profile.bookingUrl) {
    chrome.tabs.create({ url: profile.bookingUrl });
  }
  chrome.notifications.clear(notificationId);
});

function flashBadge(text, color) {
  chrome.action.setBadgeBackgroundColor({ color });
  chrome.action.setBadgeText({ text });
  setTimeout(() => chrome.action.setBadgeText({ text: '' }), 3000);
}

function notifyFillProblem(message) {
  chrome.notifications.create(FILL_NOTIFICATION_ID, {
    type: 'basic',
    iconUrl: chrome.runtime.getURL('icons/icon128.png'),
    title: '訂位資料助手：填入未完成',
    message,
    priority: 2
  });
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== FILL_COMMAND) return;

  const profile = await getActiveProfile();
  if (!profile) {
    notifyFillProblem('還沒有任何設定檔，請先到「管理設定檔」新增一組。');
    return;
  }

  try {
    const result = await fillActiveTab(profile);
    if (result.filled.length > 0 && result.missing.length === 0) {
      flashBadge('OK', '#1e8e3e');
    } else {
      flashBadge('!', '#e8590c');
      notifyFillProblem(formatFillResult(result));
    }
  } catch (error) {
    flashBadge('!', '#d93025');
    notifyFillProblem(`無法在這個頁面填入：${error.message}`);
  }
});
