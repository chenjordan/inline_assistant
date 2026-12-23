// options/options.js
// 新增 / 編輯 / 刪除本機訂位設定檔。只操作 chrome.storage.local。

import { getProfiles, upsertProfile, deleteProfile, createEmptyProfile } from '../shared/storage.js';

const listEl = document.getElementById('profile-list');
const formEl = document.getElementById('profile-form');
const noSelectionEl = document.getElementById('no-selection');
const newBtn = document.getElementById('new-profile');
const deleteBtn = document.getElementById('delete-profile');
const statusEl = document.getElementById('status');

let profiles = [];
let currentId = null;

function renderList() {
  listEl.innerHTML = '';
  for (const profile of profiles) {
    const li = document.createElement('li');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = profile.restaurantName || '（未命名設定檔）';
    btn.classList.toggle('active', profile.id === currentId);
    btn.addEventListener('click', () => select(profile.id));
    li.appendChild(btn);
    listEl.appendChild(li);
  }
}

function fillForm(profile) {
  for (const el of formEl.elements) {
    if (el.name) el.value = profile[el.name] || '';
  }
}

function readForm() {
  const base = profiles.find((p) => p.id === currentId) || createEmptyProfile();
  const next = { ...base, id: currentId };
  for (const el of formEl.elements) {
    if (el.name) next[el.name] = el.value.trim();
  }
  return next;
}

function select(id) {
  currentId = id;
  const profile = profiles.find((p) => p.id === id);
  formEl.hidden = !profile;
  noSelectionEl.hidden = Boolean(profile);
  if (profile) fillForm(profile);
  statusEl.textContent = '';
  renderList();
}

function flashStatus(text) {
  statusEl.textContent = text;
  setTimeout(() => {
    if (statusEl.textContent === text) statusEl.textContent = '';
  }, 2000);
}

newBtn.addEventListener('click', () => {
  const profile = createEmptyProfile();
  profiles.push(profile);
  select(profile.id);
  formEl.elements.restaurantName.focus();
});

formEl.addEventListener('submit', async (event) => {
  event.preventDefault();
  profiles = await upsertProfile(readForm());
  renderList();
  flashStatus('已儲存');
});

deleteBtn.addEventListener('click', async () => {
  const profile = profiles.find((p) => p.id === currentId);
  const name = profile && profile.restaurantName ? profile.restaurantName : '這組設定檔';
  if (!confirm(`確定要刪除「${name}」嗎？`)) return;
  profiles = await deleteProfile(currentId);
  select(profiles[0] ? profiles[0].id : null);
});

async function init() {
  profiles = await getProfiles();
  select(profiles[0] ? profiles[0].id : null);
}

init();
