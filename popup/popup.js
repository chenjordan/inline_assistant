// popup/popup.js
// 顯示/複製本機設定檔欄位；按下「填入」時才會把聯絡資料寫入目前分頁的表單。

import { getProfiles, getActiveProfile, setLastProfileId } from '../shared/storage.js';
import { fillActiveTab, formatFillResult } from '../shared/fill-form.js';

const selectEl = document.getElementById('profile-select');
const emptyHint = document.getElementById('empty-hint');
const profileView = document.getElementById('profile-view');
const openOptionsBtn = document.getElementById('open-options');
const openBookingUrlBtn = document.getElementById('open-booking-url');
const fillPageBtn = document.getElementById('fill-page');
const fillStatus = document.getElementById('fill-status');

let profiles = [];

function renderOptions() {
  selectEl.innerHTML = '';
  for (const profile of profiles) {
    const option = document.createElement('option');
    option.value = profile.id;
    option.textContent = profile.restaurantName || '（未命名設定檔）';
    selectEl.appendChild(option);
  }
}

function renderProfile(profile) {
  if (!profile) {
    profileView.hidden = true;
    return;
  }
  profileView.hidden = false;

  for (const el of profileView.querySelectorAll('[data-field]')) {
    const key = el.dataset.field;
    el.textContent = profile[key] || '（未設定）';
  }

  openBookingUrlBtn.disabled = !profile.bookingUrl;
}

function getSelectedProfile() {
  return profiles.find((p) => p.id === selectEl.value);
}

async function init() {
  profiles = await getProfiles();

  if (profiles.length === 0) {
    emptyHint.hidden = false;
    profileView.hidden = true;
    selectEl.disabled = true;
    return;
  }

  emptyHint.hidden = true;
  selectEl.disabled = false;
  renderOptions();
  const active = await getActiveProfile();
  selectEl.value = active.id;
  renderProfile(active);
}

function showFillStatus(message, isWarning) {
  fillStatus.textContent = message;
  fillStatus.classList.toggle('fill-status--warn', isWarning);
  fillStatus.hidden = false;
}

selectEl.addEventListener('change', () => {
  fillStatus.hidden = true;
  renderProfile(getSelectedProfile());
  setLastProfileId(selectEl.value);
});

fillPageBtn.addEventListener('click', async () => {
  const profile = getSelectedProfile();
  if (!profile) return;
  fillPageBtn.disabled = true;
  try {
    const result = await fillActiveTab(profile);
    showFillStatus(formatFillResult(result), result.filled.length === 0 || result.missing.length > 0);
  } catch (error) {
    showFillStatus(`無法在這個頁面填入：${error.message}`, true);
  } finally {
    fillPageBtn.disabled = false;
  }
});

profileView.addEventListener('click', async (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  const copyKey = target.dataset.copy;
  if (!copyKey) return;

  const profile = getSelectedProfile();
  const value = profile ? profile[copyKey] || '' : '';
  await navigator.clipboard.writeText(value);

  const original = target.textContent;
  target.textContent = '已複製';
  setTimeout(() => {
    target.textContent = original;
  }, 1000);
});

openBookingUrlBtn.addEventListener('click', () => {
  const profile = getSelectedProfile();
  if (profile && profile.bookingUrl) {
    chrome.tabs.create({ url: profile.bookingUrl });
  }
});

openOptionsBtn.addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

init();
