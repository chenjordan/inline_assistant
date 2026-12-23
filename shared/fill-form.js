// shared/fill-form.js
// 在使用者主動觸發（點按鈕或快捷鍵）時，把設定檔的聯絡資料填入「目前分頁」的表單。
// 只填欄位，不會點擊任何按鈕、不會勾選同意條款、不會送出表單。

/**
 * 注入到頁面中執行的函式。會被序列化後注入，因此必須完全自給自足，不能引用外部變數。
 * @param {{contactName?: string, contactPhone?: string, contactEmail?: string, notes?: string}} data
 */
export function fillBookingForm(data) {
  const FIELDS = [
    {
      key: 'contactEmail',
      label: 'Email',
      match: (el, text) => el.type === 'email' || /e-?mail|電子郵件|電子信箱|信箱/i.test(text)
    },
    {
      key: 'contactPhone',
      label: '電話',
      match: (el, text) => el.type === 'tel' || /phone|mobile|\btel\b|電話|手機/i.test(text)
    },
    {
      key: 'contactName',
      label: '姓名',
      match: (el, text) => el.tagName !== 'TEXTAREA' && /name|姓名|名字|訂位人|聯絡人|稱呼/i.test(text)
    },
    {
      key: 'notes',
      label: '備註',
      match: (el, text) =>
        el.tagName === 'TEXTAREA' || /note|remark|comment|request|memo|備註|需求|特殊|留言/i.test(text)
    }
  ];
  const TEXT_TYPES = ['', 'text', 'tel', 'email', 'search'];

  const isCandidate = (el) => {
    if (el.disabled || el.readOnly) return false;
    if (el.tagName === 'INPUT' && !TEXT_TYPES.includes((el.getAttribute('type') || '').toLowerCase())) {
      return false;
    }
    return el.getClientRects().length > 0;
  };

  const candidates = Array.from(document.querySelectorAll('input, textarea')).filter(isCandidate);

  const describe = (el) => {
    const parts = [
      el.name,
      el.id,
      el.getAttribute('autocomplete'),
      el.getAttribute('placeholder'),
      el.getAttribute('aria-label')
    ];
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      for (const id of labelledBy.split(/\s+/)) {
        const ref = document.getElementById(id);
        if (ref) parts.push(ref.textContent);
      }
    }
    if (el.labels) {
      for (const label of el.labels) parts.push(label.textContent);
    }
    // 沒有正式 <label> 時，往上找「只包含這一個欄位」的容器，取其中的文字當作標籤。
    let node = el.parentElement;
    for (let depth = 0; node && depth < 4; depth += 1, node = node.parentElement) {
      const fieldCount = candidates.filter((c) => node.contains(c)).length;
      if (fieldCount > 1) break;
      parts.push(node.textContent);
    }
    return parts.filter(Boolean).join(' ');
  };

  const setValue = (el, value) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    el.focus();
    // 透過原生 setter 設值再觸發事件，React / Vue 等框架才會更新內部狀態。
    setter.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.blur();
  };

  const assigned = new Map();
  for (const el of candidates) {
    const text = describe(el);
    const field = FIELDS.find((f) => !assigned.has(f.key) && f.match(el, text));
    if (field) assigned.set(field.key, el);
  }

  const result = { filled: [], missing: [], empty: [] };
  for (const field of FIELDS) {
    const value = (data[field.key] || '').trim();
    const el = assigned.get(field.key);
    if (!value) {
      if (el) result.empty.push(field.label);
      continue;
    }
    if (!el) {
      result.missing.push(field.label);
      continue;
    }
    setValue(el, value);
    result.filled.push(field.label);
  }
  return result;
}

/**
 * 把設定檔的聯絡資料填入目前作用中的分頁。需在使用者手勢（點擊擴充套件、快捷鍵）後呼叫，
 * 才能取得 activeTab 的暫時權限。
 * @param {import('./storage.js').BookingProfile} profile
 */
export async function fillActiveTab(profile) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || tab.id === undefined) throw new Error('找不到目前的分頁');

  const data = {
    contactName: profile.contactName,
    contactPhone: profile.contactPhone,
    contactEmail: profile.contactEmail,
    notes: profile.notes
  };
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: fillBookingForm,
    args: [data]
  });
  return injection.result;
}

/** @param {{filled: string[], missing: string[], empty: string[]}} result */
export function formatFillResult(result) {
  if (result.filled.length === 0 && result.missing.length === 0) {
    return '這個頁面沒有找到可填入的欄位，或設定檔的聯絡資料都是空的。';
  }
  const lines = [];
  if (result.filled.length) lines.push(`已填入：${result.filled.join('、')}`);
  if (result.missing.length) lines.push(`頁面上找不到：${result.missing.join('、')}（請手動貼上）`);
  return lines.join('\n');
}
