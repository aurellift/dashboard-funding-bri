'use strict';
/* =========================================================
   DASHBOARD FUNDING BRI
   Bagian: 1 Pengaturan | 2 Penyimpanan | 3 Alat bantu | 4 Login
           5 Input harian | 6 Perhitungan | 7 Dashboard | 8 Rekap
           9 Data pegawai & riwayat | 10 Event
   ========================================================= */

/* ---------- 1. PENGATURAN ---------- */
const PRODUK = ['tabungan', 'giro', 'deposito'];
const LBL = { tabungan: 'Tabungan', giro: 'Giro', deposito: 'Deposito' };
const DEFAULT_BOSS_PIN = 'atasan123';
const DEFAULT_HELPDESK = { email: 'bri@bri.co.id', phone: '14017' };

/* ---------- 2. PENYIMPANAN ----------
   Semua akses data lewat objek Storage ini.
   Saat pindah ke database online, cukup ganti isi get/set di sini. */
const Storage = {
  get(k) { try { return JSON.parse(localStorage.getItem('bri_' + k)) || []; } catch (e) { return []; } },
  set(k, v) { localStorage.setItem('bri_' + k, JSON.stringify(v)); },
  getObj(k) { try { return JSON.parse(localStorage.getItem('bri_' + k)); } catch (e) { return null; } },
  setObj(k, v) { v ? localStorage.setItem('bri_' + k, JSON.stringify(v)) : localStorage.removeItem('bri_' + k); }
};
const COLS = ['pegawai', 'target', 'nasabah', 'akuisisi', 'referal', 'log'];
const DB = {};
COLS.forEach(c => DB[c] = Storage.get(c));
const save = k => Storage.set(k, DB[k]);

/* ---------- 3. ALAT BANTU ---------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const isoLocal = ms => new Date(ms - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const today = () => isoLocal(Date.now());
const num = v => parseInt(String(v).replace(/\D/g, '')) || 0;
const rp = n => 'Rp' + n.toLocaleString('id-ID');
const short = n => {
  const a = Math.abs(n), f = (x, u) => 'Rp' + (n / x).toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' ' + u;
  return a >= 1e12 ? f(1e12, 'T') : a >= 1e9 ? f(1e9, 'M') : a >= 1e6 ? f(1e6, 'jt') : rp(n);
};
const pct = (r, t) => t > 0 ? (r / t * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + '%' : '-';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDate = d => new Date(d + 'T00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
const normalizeCustomerName = name => String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
const fmtShort = d => d.split('-').reverse().join('/');
const pegOf = id => DB.pegawai.find(p => p.id === id) || { nama: '(tidak ditemukan)', kodeUker: '-' };
const activeEmployees = () => DB.pegawai.filter(p => p.active !== false);
const isBoss = () => S && S.role === 'atasan';
function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : ''); t.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, 2600);
}
function log(aksi, detail) {
  DB.log.unshift({ id: uid(), waktu: new Date().toISOString(), pegawaiId: S.pegawaiId || null, aksi, detail });
  DB.log = DB.log.slice(0, 500); save('log');
}
const getBossPin = () => Storage.getObj('bossPin') || DEFAULT_BOSS_PIN;

/* ---------- DATA CONTOH (hanya saat pertama kali dibuka) ---------- */
if (!localStorage.getItem('bri_pegawai')) {
  const t0 = today(), y = isoLocal(Date.now() - 864e5);
  DB.pegawai = [
    { id: 'p1', nama: 'Andi Pratama', kodeUker: 'UK-001', pin: '1234', active: true },
    { id: 'p2', nama: 'Siti Rahayu', kodeUker: 'UK-002', pin: '1234', active: true },
    { id: 'p3', nama: 'Budi Santoso', kodeUker: 'UK-001', pin: '1234', active: true }
  ];
  const T = (p, d, a, b, c) => ({ id: uid(), pegawaiId: p, tanggal: d, tabungan: a, giro: b, deposito: c });
  DB.target = [T('p1', t0, 5e8, 3e8, 2e8), T('p2', t0, 4e8, 2e8, 1e8), T('p1', y, 3e8, 2e8, 1e8)];
  DB.nasabah = [
    { ...T('p1', t0, 5e8, 3e8, 0), namaNasabah: 'Nasabah A (contoh)' },
    { ...T('p1', t0, 2e8, 0, 1e8), namaNasabah: 'Nasabah B (contoh)' },
    { ...T('p2', t0, 3e8, 1e8, 5e7), namaNasabah: 'Nasabah C (contoh)' },
    { ...T('p1', y, 2e8, 1e8, 0), namaNasabah: 'Nasabah D (contoh)' }
  ];
  DB.akuisisi = [{ id: uid(), pegawaiId: 'p1', tanggal: t0, namaMerchant: 'Bakso Ragil (contoh)', produk: 'QRIS', keterangan: '' }];
  DB.referal = [{ id: uid(), pegawaiId: 'p1', tanggal: t0, namaNasabah: 'Steven (contoh)', produkAnak: 'Kartu Kredit BRI', status: 'Berhasil' }];
  COLS.forEach(save);
}

let migratedEmployeeStatus = false;
DB.pegawai.forEach(p => {
  if (typeof p.active === 'undefined') {
    p.active = true;
    migratedEmployeeStatus = true;
  }
});
if (migratedEmployeeStatus) save('pegawai');

const dateMigrationKey = 'date_20261129_to_20260602';
if (!Storage.getObj(dateMigrationKey)) {
  ['target', 'nasabah', 'akuisisi', 'referal'].forEach(k => {
    let changed = false;
    DB[k].forEach(x => {
      if (x.tanggal === '2026-11-29') {
        x.tanggal = '2026-06-02';
        changed = true;
      }
    });
    if (changed) save(k);
  });
  Storage.setObj(dateMigrationKey, true);
}

/* ---------- 4. LOGIN ---------- */
let S = Storage.getObj('session');   // { role, pegawaiId }
let cur = 'dashboard';               // halaman aktif
let D = today();                     // tanggal aktivitas aktif
const E = { nasabah: null, akuisisi: null, referal: null }; // id yang sedang diedit
const F0 = { from: '', to: '', peg: '', uker: '', produk: '', q: '' };
let F = { ...F0 };
let mode = 'pegawai';
let LAST = [];
let dashboardEditSourceDate = null;
let rankingBy = 'pegawai';

function fillLogin() {
  $('#lgPeg').value = '';
  $('#lgPegOptions').innerHTML = '';
}
const normalizeLoginValue = value => String(value || '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('id');
function updateLoginSuggestions() {
  const query = normalizeLoginValue($('#lgPeg').value);
  $('#lgPegOptions').innerHTML = query ? activeEmployees()
    .filter(p => normalizeLoginValue(`${p.nama} (${p.kodeUker})`).includes(query))
    .map(p => `<option value="${esc(p.nama)} (${esc(p.kodeUker)})" data-id="${esc(p.id)}"></option>`).join('') : '';
}
function syncLoginRole() {
  const role = $('input[name="role"]:checked').value;
  $('#lgPegWrap').hidden = role !== 'pegawai';
  $('#lgCoordWrap').hidden = role !== 'atasan';
  $('#lgPeg').required = role === 'pegawai';
  $('#lgCoord').required = role === 'atasan';
}
function startApp() {
  $('#login').hidden = true; $('#app').hidden = false;
  $$('#nav [data-emp]').forEach(b => b.hidden = isBoss());
  $$('#nav [data-boss]').forEach(b => b.hidden = !isBoss());
  $('#whoName').textContent = isBoss() ? 'Manager' : pegOf(S.pegawaiId).nama;
  $('#whoSub').textContent = isBoss() ? 'Melihat semua data' : 'UKER ' + pegOf(S.pegawaiId).kodeUker;
  F = { ...F0 }; D = ''; dashboardEditSourceDate = null;
  Object.keys(E).forEach(k => E[k] = null);
  PRODUK.forEach(k => { $('#tg_' + k).value = ''; });
  KINDS_RESET();
  $$('[data-filters]').forEach(el => el.innerHTML = filtersHTML());
  syncFilters();
  go(isBoss() ? 'dashboard' : 'input');
  checkInputReminder();
}
$('#lgPeg').addEventListener('input', updateLoginSuggestions);
$('#loginForm').addEventListener('submit', e => {
  e.preventDefault();
  const role = document.querySelector('input[name=role]:checked').value, pin = $('#lgPin').value.trim();
  if (role === 'atasan') {
    if (!$('#lgCoord').value.trim()) return toast('Masukkan username atau ID manager', true);
    if (pin !== getBossPin()) return toast('Password yang anda masukan salah!', true);
    S = { role: 'atasan' };
  } else {
    const entered = normalizeLoginValue($('#lgPeg').value);
    const matches = activeEmployees().filter(p =>
      [p.nama, p.kodeUker, `${p.nama} (${p.kodeUker})`]
        .some(value => normalizeLoginValue(value) === entered));
    const p = matches.length === 1 ? matches[0] : null;
    if (!p) return toast('Pilih pegawai dari saran, atau masukkan nama lengkap / ID UKER yang unik', true);
    if (pin !== p.pin) return toast('Password yang anda masukan salah!', true);
    S = { role: 'pegawai', pegawaiId: p.id };
  }
  Storage.setObj('session', S); $('#lgPin').value = ''; startApp();
});
$$('input[name=role]').forEach(r => r.addEventListener('change', syncLoginRole));
$('#togglePin').addEventListener('click', () => {
  const pin = $('#lgPin'), visible = pin.type === 'password';
  pin.type = visible ? 'text' : 'password';
  $('#togglePin').setAttribute('aria-label', visible ? 'Sembunyikan PIN' : 'Tampilkan PIN');
  $('#togglePin').setAttribute('aria-pressed', String(visible));
});
$('#logout').addEventListener('click', () => {
  if (!window.confirm('Apakah anda yakin ingin keluar dari halaman?')) return;
  S = null;
  Storage.setObj('session', null);
  $('#app').hidden = true;
  $('#login').hidden = false;
  fillLogin();
});

/* ---------- PENGATURAN AKUN ---------- */
function openSettings() {
  showSettingsMenu();
  $('#modal').hidden = false;
}
function showSettingsMenu() {
  const options = [
    ['detail', 'Detail data', 'Ubah nama, PN/NIP, jabatan, dan unit kerja'],
    ['password', 'Password', 'Ubah password akun'],
    ['reminder', 'Pengingat', 'Atur pengingat Input Harian'],
    ['guide', 'Panduan', 'Panduan penggunaan dan kontak Helpdesk IT']
  ];
  const icons = {
    detail: '<svg viewBox="0 0 24 24"><circle cx="9" cy="8" r="3"></circle><path d="M3.5 19v-1.2A4.8 4.8 0 0 1 8.3 13h1.4a4.8 4.8 0 0 1 4.8 4.8V19"></path><path d="M16 5.5a3 3 0 0 1 0 5.8M17 13.3a4.7 4.7 0 0 1 3.5 4.5V19"></path></svg>',
    password: '<svg viewBox="0 0 24 24"><rect x="4" y="10" width="16" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"></path></svg>',
    reminder: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>',
    guide: '<svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v17H6.5A2.5 2.5 0 0 0 4 22z"></path><path d="M4 5.5v14A2.5 2.5 0 0 1 6.5 17H20M8 7h8M8 10h7"></path></svg>'
  };
  $('#modalBody').innerHTML = `
    <h3>Pengaturan</h3>
    <div class="settings-options">${options.map(([key, title, description]) =>
      `<button class="settings-option" type="button" data-setting-section="${key}">
        <span class="settings-option-icon" aria-hidden="true">${icons[key]}</span>
        <span><b>${title}</b><small>${description}</small></span><span class="settings-chevron" aria-hidden="true">›</span>
      </button>`).join('')}
    </div>
    <button class="btn ghost settings-close" type="button" data-close>Tutup</button>`;
}
function settingsSection(title, content) {
  $('#modalBody').innerHTML = `
    <div class="settings-heading">
      <button class="btn ghost settings-back" type="button" data-setting-menu aria-label="Kembali ke menu pengaturan">‹ Kembali</button>
      <h3>${title}</h3>
    </div>
    ${content}
    <button class="btn ghost settings-close" type="button" data-close>Tutup</button>`;
}
function showSettingsSection(section) {
  const reminders = Storage.getObj('inputReminders') || {};
  const appSettings = Storage.getObj('appSettings') || {};
  const savedHelpdesk = appSettings.helpdesk || {};
  const helpdesk = {
    email: savedHelpdesk.email || DEFAULT_HELPDESK.email,
    phone: savedHelpdesk.phone || DEFAULT_HELPDESK.phone
  };
  const employees = activeEmployees().slice().sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  const reminderEmployeeId = isBoss() ? employees[0] && employees[0].id : S.pegawaiId;
  const reminder = reminderEmployeeId ? reminders[reminderEmployeeId] || {} : {};
  const profile = isBoss() ? employees[0] : pegOf(S.pegawaiId);
  const profileFields = isBoss() ? `
    <label>Pilih pegawai<select id="settingsEmployee">${employees.map(p => `<option value="${esc(p.id)}">${esc(p.nama)} (${esc(p.kodeUker)})</option>`).join('')}</select></label>` : '';
  if (section === 'detail') {
    settingsSection('Detail data', `
      <form id="settingsProfileForm" class="settings-form">
        ${profileFields}
        <label>Nama<input id="settingsName" maxlength="100" required></label>
        <label>PN / NIP<input id="settingsPn" maxlength="40"></label>
        <label>Jabatan<input id="settingsJabatan" maxlength="100"></label>
        <label>Kode UKER / Unit Kerja<input id="settingsUker" maxlength="60" required></label>
        <button class="btn primary" type="submit">Simpan detail pegawai</button>
      </form>`);
    populateSettingsProfile(profile);
  } else if (section === 'password') {
    settingsSection('Password', `
      <form id="settingsPasswordForm" class="settings-form">
        <label>Password saat ini<input id="settingsCurrentPassword" type="password" autocomplete="current-password" required></label>
        <label>Password baru<input id="settingsNewPassword" type="password" autocomplete="new-password" required></label>
        <label>Ulangi password baru<input id="settingsConfirmPassword" type="password" autocomplete="new-password" required></label>
        <p class="muted">${isBoss() ? 'Gunakan minimal 6 karakter.' : 'Password pegawai harus berupa 4–8 angka.'}</p>
        <button class="btn primary" type="submit">Simpan password</button>
      </form>`);
  } else if (section === 'reminder') {
    settingsSection('Pengingat', employees.length ? `
      <form id="settingsReminderForm" class="settings-form">
        ${isBoss() ? `<label>Pilih pegawai<select id="settingsReminderEmployee">${employees.map(p => `<option value="${esc(p.id)}">${esc(p.nama)} (${esc(p.kodeUker)})</option>`).join('')}</select></label>` : ''}
        <label class="check-label"><input id="reminderEnabled" type="checkbox" ${reminder.enabled ? 'checked' : ''}> Aktifkan pengingat otomatis</label>
        <label>Ingatkan setelah pukul<input id="reminderTime" type="time" value="${esc(reminder.time || '17:00')}" required></label>
        <p class="muted">Pengingat berjalan saat dashboard terbuka. Notifikasi browser memerlukan izin; jika tidak diizinkan, pengingat tampil di halaman.</p>
        <button class="btn primary" type="submit">Simpan pengingat</button>
      </form>` : '<p class="muted">Belum ada data pegawai untuk diatur.</p>');
    const employeeSelect = $('#settingsReminderEmployee');
    if (employeeSelect) employeeSelect.addEventListener('change', () => populateReminderSettings(employeeSelect.value));
  } else if (section === 'guide') {
    settingsSection('Panduan', `
      <ol class="guide-list">
        <li>Masuk sebagai pegawai, lalu buka <b>Input Harian</b>.</li>
        <li>Pilih tanggal, isi target funding, kemudian masukkan realisasi nasabah, akuisisi, dan referal yang relevan.</li>
        <li>Periksa data yang telah dimasukkan, lalu pilih <b>Selesai</b> untuk menyimpan input harian.</li>
        <li>Buka <b>Hasil Kinerja</b> atau <b>Rekapitulasi</b> untuk melihat pencapaian dan mengekspor atau mencetak rekap.</li>
        <li>Pastikan tanggal dan nilai dana benar sebelum menyimpan. Hubungi Helpdesk IT jika terjadi kendala teknis.</li>
      </ol>
      <section class="settings-section">
        <h4>Kontak Helpdesk IT</h4>
        ${isBoss() ? `<form id="settingsHelpdeskForm" class="settings-form">
        <label>Email Helpdesk<input id="helpdeskEmail" type="email" maxlength="120" value="${esc(helpdesk.email || '')}" placeholder="helpdesk@perusahaan.co.id"></label>
        <label>Telepon / kanal bantuan<input id="helpdeskPhone" maxlength="120" value="${esc(helpdesk.phone || '')}" placeholder="Nomor telepon atau kanal internal"></label>
        <p class="muted">Kontak ini akan ditampilkan kepada pegawai. Isi dengan kontak Helpdesk IT resmi.</p>
        <button class="btn primary" type="submit">Simpan kontak</button>
      </form>` : `<p>${helpdesk.email ? `Email: <a href="mailto:${esc(helpdesk.email)}">${esc(helpdesk.email)}</a>` : 'Email Helpdesk belum diatur.'}</p>
        <p>${helpdesk.phone ? `Telepon / kanal bantuan: <b>${esc(helpdesk.phone)}</b>` : 'Kontak telepon / kanal bantuan belum diatur.'}</p>
        <p class="muted">Hubungi Helpdesk IT melalui kontak resmi yang ditetapkan manager apabila mengalami kendala teknis saat input realisasi dana.</p>`}
      </section>`);
  }
}
function populateSettingsProfile(profile) {
  if (!profile) return;
  $('#settingsName').value = profile.nama || '';
  $('#settingsPn').value = profile.pn || '';
  $('#settingsJabatan').value = profile.jabatan || '';
  $('#settingsUker').value = profile.kodeUker || '';
}
function populateReminderSettings(employeeId) {
  const reminder = (Storage.getObj('inputReminders') || {})[employeeId] || {};
  $('#reminderEnabled').checked = Boolean(reminder.enabled);
  $('#reminderTime').value = reminder.time || '17:00';
}
function saveSettingsPassword(e) {
  e.preventDefault();
  const current = $('#settingsCurrentPassword').value;
  const next = $('#settingsNewPassword').value;
  const confirmNext = $('#settingsConfirmPassword').value;
  const employee = !isBoss() ? pegOf(S.pegawaiId) : null;
  const oldPassword = isBoss() ? getBossPin() : employee.pin;
  if (current !== oldPassword) return toast('Password saat ini tidak sesuai', true);
  if (next !== confirmNext) return toast('Konfirmasi password baru tidak sama', true);
  if (isBoss() ? next.length < 6 || next.length > 32 : !/^\d{4,8}$/.test(next)) {
    return toast(isBoss() ? 'Password manager harus 6–32 karakter' : 'Password pegawai harus 4–8 angka', true);
  }
  if (isBoss()) Storage.setObj('bossPin', next);
  else { employee.pin = next; save('pegawai'); }
  log('Ubah password akun', isBoss() ? 'Manager' : pegOf(S.pegawaiId).nama);
  $('#settingsPasswordForm').reset();
  toast('Password berhasil diubah');
}
function saveSettingsProfile(e) {
  e.preventDefault();
  const id = isBoss() ? $('#settingsEmployee').value : S.pegawaiId;
  const profile = DB.pegawai.find(p => p.id === id);
  if (!profile) return toast('Data pegawai tidak ditemukan', true);
  const nama = $('#settingsName').value.trim();
  const pn = $('#settingsPn').value.trim();
  const jabatan = $('#settingsJabatan').value.trim();
  const kodeUker = $('#settingsUker').value.trim();
  if (!nama || !kodeUker) return toast('Nama dan kode UKER wajib diisi', true);
  Object.assign(profile, { nama, pn, jabatan, kodeUker });
  save('pegawai');
  log('Ubah detail pegawai', `${nama} (${kodeUker})`);
  if (S.role === 'pegawai') {
    $('#whoName').textContent = profile.nama;
    $('#whoSub').textContent = 'UKER ' + profile.kodeUker;
    if (cur === 'input') renderInput();
  }
  $$('[data-filters]').forEach(el => el.innerHTML = filtersHTML());
  syncFilters();
  toast('Detail pegawai berhasil disimpan');
}
async function saveSettingsReminder(e) {
  e.preventDefault();
  const enabled = $('#reminderEnabled').checked;
  const time = $('#reminderTime').value;
  if (!time) return toast('Pilih waktu pengingat', true);
  if (enabled && 'Notification' in window && Notification.permission === 'default') {
    await Notification.requestPermission();
  }
  const reminders = Storage.getObj('inputReminders') || {};
  const employeeId = isBoss() ? $('#settingsReminderEmployee').value : S.pegawaiId;
  if (!activeEmployees().some(p => p.id === employeeId)) return toast('Pilih pegawai aktif yang valid', true);
  reminders[employeeId] = { enabled, time };
  Storage.setObj('inputReminders', reminders);
  toast(enabled ? 'Pengingat otomatis diaktifkan' : 'Pengingat otomatis dinonaktifkan');
  if (employeeId === S.pegawaiId) checkInputReminder();
}
function saveSettingsHelpdesk(e) {
  e.preventDefault();
  const appSettings = Storage.getObj('appSettings') || {};
  appSettings.helpdesk = { email: $('#helpdeskEmail').value.trim(), phone: $('#helpdeskPhone').value.trim() };
  Storage.setObj('appSettings', appSettings);
  log('Ubah kontak Helpdesk IT', appSettings.helpdesk.email || appSettings.helpdesk.phone || 'Kontak dikosongkan');
  toast('Kontak Helpdesk berhasil disimpan');
}
function checkInputReminder() {
  if (!canEdit()) return;
  const reminder = (Storage.getObj('inputReminders') || {})[S.pegawaiId];
  if (!reminder || !reminder.enabled || !reminder.time) return;
  const now = new Date();
  if (now.toTimeString().slice(0, 5) < reminder.time) return;
  const date = today();
  if ((Storage.getObj('inputDone') || {})[S.pegawaiId] === date) return;
  const sent = Storage.getObj('reminderSent') || {};
  if (sent[S.pegawaiId] === date) return;
  const message = 'Anda belum menyelesaikan Input Harian hari ini.';
  if ('Notification' in window && Notification.permission === 'granted') new Notification('Pengingat Input Harian', { body: message });
  else toast(message);
  sent[S.pegawaiId] = date;
  Storage.setObj('reminderSent', sent);
}
$('#openSettings').addEventListener('click', openSettings);

/* ---------- NAVIGASI ---------- */
function go(p) {
  if (cur === 'input' && p !== 'input') dashboardEditSourceDate = null;
  cur = p;
  $$('.page').forEach(s => s.hidden = s.id !== 'p-' + p);
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.page === p));
  refresh(); window.scrollTo(0, 0);
}
function refresh() {
  if (cur === 'input') renderInput();
  else if (cur === 'dashboard') renderDashboard();
  else if (cur === 'rekap') renderRekap();
  else if (cur === 'pegawai') renderPegawai();
  else if (cur === 'riwayat') renderLog();
}

/* ---------- 5. INPUT HARIAN ---------- */
const KIND = {
  nasabah: { f: ['namaNasabah', 'tabungan', 'giro', 'deposito'], money: PRODUK, req: 'namaNasabah', label: 'nasabah', add: 'Tambah nasabah' },
  akuisisi: { f: ['namaMerchant', 'produk', 'keterangan'], req: 'namaMerchant', label: 'aktivitas akuisisi', add: 'Tambah aktivitas' },
  referal: { f: ['namaNasabah', 'produkAnak', 'status'], req: 'namaNasabah', label: 'referal', add: 'Tambah referal' }
};
const mine = k => DB[k].filter(x => x.pegawaiId === S.pegawaiId && x.tanggal === D);
const canEdit = () => S && S.role === 'pegawai';

function renderInput() {
  if (!canEdit()) return;
  const p = pegOf(S.pegawaiId);
  $('#idBox').innerHTML = `<b>${esc(p.nama)}</b><span>UKER ${esc(p.kodeUker)}</span>`;
  $('#tgl').value = D;
  renderCustomerSuggestions();
  const t = DB.target.find(x => x.pegawaiId === S.pegawaiId && x.tanggal === D) || {};
  PRODUK.forEach(k => $('#tg_' + k).value = t[k] ? t[k].toLocaleString('id-ID') : '');
  showTargetSummary(t);
  updTarget(); updNs(); renderLists();
}
function renderCustomerSuggestions() {
  const names = new Map();
  DB.nasabah.filter(x => x.pegawaiId === S.pegawaiId).forEach(x => {
    const key = normalizeCustomerName(x.namaNasabah);
    if (key && !names.has(key)) names.set(key, x.namaNasabah.trim());
  });
  const sortedNames = [...names.values()].sort((a, b) => a.localeCompare(b, 'id', { sensitivity: 'base' }));
  $('#nasabahSuggestions').innerHTML = sortedNames.map(name => `<option value="${esc(name)}"></option>`).join('');
}
const updTarget = () => $('#tgTotal').textContent = rp(PRODUK.reduce((s, k) => s + num($('#tg_' + k).value), 0));
const updNs = () => $('#nsTotal').textContent = rp(PRODUK.reduce((s, k) => s + num($('#nasabah_' + k).value), 0));
function showTargetSummary(target) {
  const hasTarget = PRODUK.some(k => target[k]);
  $('#targetSummary').hidden = !hasTarget;
  if (!hasTarget) return;
  $('#targetSummaryTitle').textContent = `Target tersimpan untuk ${fmtDate(D)}`;
  PRODUK.forEach(k => $('#saved' + k[0].toUpperCase() + k.slice(1)).textContent = rp(target[k] || 0));
  $('#savedTotal').textContent = rp(PRODUK.reduce((total, k) => total + (target[k] || 0), 0));
}

function actions(k, id) {
  return `<td class="act"><button class="btn sm ghost" data-edit="${k}:${id}">Ubah</button> <button class="btn sm danger" data-del="${k}:${id}">Hapus</button></td>`;
}
function renderLists() {
  const empty = n => `<tr><td colspan="${n}" class="empty">Belum ada data pada tanggal ini.</td></tr>`;
  const ns = mine('nasabah');
  $('#list_nasabah').innerHTML = ns.length ? ns.map(x =>
    `<tr><td>${esc(x.namaNasabah)}</td>${PRODUK.map(p => `<td class="r">${rp(x[p])}</td>`).join('')}<td class="r"><b>${rp(x.tabungan + x.giro + x.deposito)}</b></td>${actions('nasabah', x.id)}</tr>`).join('') : empty(6);
  const uniqueCustomers = new Set(ns.map(x => normalizeCustomerName(x.namaNasabah)).filter(Boolean)).size;
  const R = PRODUK.reduce((s, p) => s + ns.reduce((a, x) => a + x[p], 0), 0);
  const t = DB.target.find(x => x.pegawaiId === S.pegawaiId && x.tanggal === D);
  const T = t ? t.tabungan + t.giro + t.deposito : 0;
  $('#nsSum').textContent = `${uniqueCustomers} nasabah, total dana masuk ${rp(R)}` + (T ? `, pencapaian ${pct(R, T)} dari target` : '');
  const ak = mine('akuisisi');
  $('#list_akuisisi').innerHTML = ak.length ? ak.map(x => `<tr><td>${esc(x.namaMerchant)}</td><td>${esc(x.produk)}</td><td>${esc(x.keterangan)}</td>${actions('akuisisi', x.id)}</tr>`).join('') : empty(4);
  const rf = mine('referal');
  $('#list_referal').innerHTML = rf.length ? rf.map(x => `<tr><td>${esc(x.namaNasabah)}</td><td>${esc(x.produkAnak)}</td><td>${esc(x.status)}</td>${actions('referal', x.id)}</tr>`).join('') : empty(4);
}

function validActivityDate() {
  if ($('#tgl').value && $('#tgl').value === D) return true;
  toast('Pilih tanggal aktivitas yang valid', true);
  return false;
}
function saveTarget() {
  if (!canEdit()) return toast('Anda hanya dapat mengubah data sendiri', true);
  if (!validActivityDate()) return;
  const v = {}; PRODUK.forEach(k => v[k] = num($('#tg_' + k).value));
  if (!(v.tabungan + v.giro + v.deposito)) return toast('Isi target minimal satu produk', true);
  let t = DB.target.find(x => x.pegawaiId === S.pegawaiId && x.tanggal === D);
  if (t) Object.assign(t, v); else DB.target.push({ id: uid(), pegawaiId: S.pegawaiId, tanggal: D, ...v });
  save('target'); log('Simpan target', `${fmtDate(D)}: ${rp(v.tabungan + v.giro + v.deposito)}`);
  PRODUK.forEach(k => { $('#tg_' + k).value = ''; });
  updTarget(); showTargetSummary(v);
  toast('Target berhasil diinputkan'); renderLists();
}

function saveItem(k) {
  if (!canEdit()) return toast('Anda hanya dapat mengubah data sendiri', true);
  if (!validActivityDate()) return;
  const c = KIND[k], v = {};
  c.f.forEach(f => { const el = $(`#${k}_${f}`); v[f] = c.money && c.money.includes(f) ? num(el.value) : el.value.trim(); });
  if (!v[c.req]) return toast('Nama wajib diisi', true);
  if (k === 'nasabah' && !(v.tabungan + v.giro + v.deposito)) return toast('Isi dana minimal satu produk (lebih dari 0)', true);
  if (E[k]) {
    Object.assign(DB[k].find(x => x.id === E[k]), v); log('Ubah ' + c.label, `${v[c.req]} (${fmtDate(D)})`); toast('Perubahan disimpan');
  } else {
    const ex = k === 'nasabah' && DB.nasabah.find(x => x.pegawaiId === S.pegawaiId && x.tanggal === D && normalizeCustomerName(x.namaNasabah) === normalizeCustomerName(v.namaNasabah));
    if (ex) { PRODUK.forEach(p => ex[p] += v[p]); log('Gabung dana nasabah', `${ex.namaNasabah} (${fmtDate(D)})`); toast('Nasabah sudah ada, dana digabung'); }
    else { DB[k].push({ id: uid(), pegawaiId: S.pegawaiId, tanggal: D, ...v }); log('Tambah ' + c.label, `${v[c.req]} (${fmtDate(D)})`); toast('Data ditambahkan'); }
  }
  save(k); resetForm(k); renderLists();
  if (k === 'nasabah') renderCustomerSuggestions();
}
function finishInputDay() {
  if (!canEdit()) return toast('Anda hanya dapat menyelesaikan input sendiri', true);
  if (!validActivityDate()) return;

  const targetValues = {};
  PRODUK.forEach(k => targetValues[k] = num($('#tg_' + k).value));
  const hasTargetInput = PRODUK.some(k => targetValues[k] > 0);
  const savedTarget = DB.target.find(x => x.pegawaiId === S.pegawaiId && x.tanggal === D);
  const targetChanged = !savedTarget || PRODUK.some(k => targetValues[k] !== (savedTarget[k] || 0));
  const saveTargetInput = hasTargetInput && targetChanged;

  const pending = {};
  Object.keys(KIND).forEach(k => {
    const values = {};
    KIND[k].f.forEach(f => {
      const el = $(`#${k}_${f}`);
      values[f] = KIND[k].money && KIND[k].money.includes(f) ? num(el.value) : el.value.trim();
    });
    const hasMoney = k === 'nasabah' && PRODUK.some(p => values[p] > 0);
    const hasText = k === 'akuisisi'
      ? Boolean(values.namaMerchant || values.keterangan)
      : Boolean(values.namaNasabah);
    const hasChangedSelect = ['akuisisi', 'referal'].includes(k) &&
      KIND[k].f.some(f => {
        const el = $(`#${k}_${f}`);
        return el.tagName === 'SELECT' && el.selectedIndex > 0;
      });
    pending[k] = { values, hasInput: Boolean(E[k]) || hasText || hasMoney || hasChangedSelect };
  });

  const nasabah = pending.nasabah;
  if (nasabah.hasInput && (!nasabah.values.namaNasabah || !PRODUK.some(k => nasabah.values[k] > 0))) {
    return toast(!nasabah.values.namaNasabah ? 'Isi nama nasabah terlebih dahulu' : 'Isi dana minimal satu produk (lebih dari 0)', true);
  }
  const akuisisi = pending.akuisisi;
  if (akuisisi.hasInput && !akuisisi.values.namaMerchant) return toast('Isi nama merchant terlebih dahulu', true);
  const referal = pending.referal;
  if (referal.hasInput && !referal.values.namaNasabah) return toast('Isi nama nasabah referal terlebih dahulu', true);

  if (saveTargetInput) saveTarget();
  Object.keys(KIND).forEach(k => { if (pending[k].hasInput) saveItem(k); });
  const completed = Storage.getObj('inputDone') || {};
  completed[S.pegawaiId] = D;
  Storage.setObj('inputDone', completed);
  go('dashboard');
  toast('Input harian berhasil disimpan');
}
function resetForm(k) {
  KIND[k].f.forEach(f => { const el = $(`#${k}_${f}`); el.value = el.tagName === 'SELECT' ? el.options[0].value : ''; });
  E[k] = null; $(`[data-save=${k}]`).textContent = KIND[k].add; $(`[data-cancel=${k}]`).hidden = true;
  if (k === 'nasabah') updNs();
}
function editItem(k, id) {
  const x = DB[k].find(i => i.id === id);
  if (!x || !canEdit() || x.pegawaiId !== S.pegawaiId) return toast('Anda hanya dapat mengubah data sendiri', true);
  KIND[k].f.forEach(f => { const el = $(`#${k}_${f}`); el.value = KIND[k].money && KIND[k].money.includes(f) ? (x[f] ? x[f].toLocaleString('id-ID') : '') : x[f]; });
  E[k] = id; $(`[data-save=${k}]`).textContent = 'Simpan perubahan'; $(`[data-cancel=${k}]`).hidden = false;
  if (k === 'nasabah') updNs();
  $(`#${k}_${KIND[k].f[0]}`).focus();
}
function delItem(k, id) {
  const x = DB[k].find(i => i.id === id);
  if (!x || !canEdit() || x.pegawaiId !== S.pegawaiId) return toast('Anda hanya dapat menghapus data sendiri', true);
  if (!confirm(`Hapus ${KIND[k].label} "${x[KIND[k].req]}"? Tindakan ini tidak dapat dibatalkan.`)) return;
  DB[k] = DB[k].filter(i => i.id !== id); save(k);
  log('Hapus ' + KIND[k].label, `${x[KIND[k].req]} (${fmtDate(x.tanggal)})`);
  if (E[k] === id) resetForm(k);
  toast('Data dihapus'); renderLists();
  if (k === 'nasabah') renderCustomerSuggestions();
}

/* ---------- 6. PERHITUNGAN ----------
   Total tidak disimpan; selalu dihitung ulang dari data mentah. */
function inRange(r) {
  if (F.from && r.tanggal < F.from) return false;
  if (F.to && r.tanggal > F.to) return false;
  const peg = isBoss() ? F.peg : S.pegawaiId;
  if (peg && r.pegawaiId !== peg) return false;
  const p = pegOf(r.pegawaiId);
  if (isBoss() && F.uker && p.kodeUker !== F.uker) return false;
  if (F.q && !(p.nama + ' ' + p.kodeUker).toLowerCase().includes(F.q.toLowerCase())) return false;
  return true;
}
const mk = () => ({ t: { tabungan: 0, giro: 0, deposito: 0 }, r: { tabungan: 0, giro: 0, deposito: 0 }, n: 0, customerNames: new Set(), a: 0, f: 0, pids: new Set(), d1: '9999', d2: '' });
function agg(keyFn) {
  const m = {};
  const get = x => {
    const k = keyFn(x), g = m[k] || (m[k] = Object.assign(mk(), { key: k }));
    g.pids.add(x.pegawaiId); g.pid = x.pegawaiId;
    if (x.tanggal < g.d1) g.d1 = x.tanggal; if (x.tanggal > g.d2) g.d2 = x.tanggal;
    return g;
  };
  DB.target.filter(inRange).forEach(x => PRODUK.forEach(p => get(x).t[p] += x[p]));
  DB.nasabah.filter(inRange).forEach(x => {
    const g = get(x), name = normalizeCustomerName(x.namaNasabah);
    if (name && !g.customerNames.has(name)) { g.customerNames.add(name); g.n++; }
    PRODUK.forEach(p => g.r[p] += x[p]);
  });
  DB.akuisisi.filter(inRange).forEach(x => get(x).a++);
  DB.referal.filter(inRange).forEach(x => get(x).f++);
  return Object.values(m).map(fin);
}
function fin(g) {
  const ps = F.produk ? [F.produk] : PRODUK;
  g.T = ps.reduce((s, p) => s + g.t[p], 0);
  g.R = ps.reduce((s, p) => s + g.r[p], 0);
  return g;
}
const total = () => agg(() => 'all')[0] || fin(mk());

/* ---------- FILTER ---------- */
function filtersHTML() {
  const ukers = [...new Set(activeEmployees().map(p => p.kodeUker))];
  const opt = (v, t) => `<option value="${esc(v)}">${esc(t)}</option>`;
  const b = isBoss();
  return `<label>Dari tanggal<input type="date" data-f="from"></label>
  <label>Sampai tanggal<input type="date" data-f="to"></label>` +
    (b ? `<label>Pegawai<select data-f="peg">${opt('', 'Semua')}${activeEmployees().map(p => opt(p.id, p.nama)).join('')}</select></label>
  <label>Kode UKER<select data-f="uker">${opt('', 'Semua')}${ukers.map(u => opt(u, u)).join('')}</select></label>` : '') +
    `<label>Produk<select data-f="produk">${opt('', 'Semua')}${PRODUK.map(p => opt(p, LBL[p])).join('')}</select></label>` +
    (b ? `<label>Cari<input data-f="q" placeholder="Nama / UKER"></label>` : '') +
    `<button class="btn ghost" data-reset>Atur ulang</button>`;
}
const syncFilters = () => $$('[data-f]').forEach(el => el.value = F[el.dataset.f]);

/* ---------- 7. DASHBOARD ---------- */
const CH = {};
const doughnutPercentageLabels = {
  id: 'doughnutPercentageLabels',
  afterDatasetsDraw(chartInstance) {
    const dataset = chartInstance.data.datasets[0];
    const total = dataset.data.reduce((sum, value) => sum + (Number(value) || 0), 0);
    if (!total) return;
    const ctx = chartInstance.ctx;
    const arcs = chartInstance.getDatasetMeta(0).data;
    ctx.save();
    ctx.font = '600 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    arcs.forEach((arc, index) => {
      const value = Number(dataset.data[index]) || 0;
      if (!value) return;
      const angle = (arc.startAngle + arc.endAngle) / 2;
      const radius = (arc.innerRadius + arc.outerRadius) / 2;
      const x = arc.x + Math.cos(angle) * radius;
      const y = arc.y + Math.sin(angle) * radius;
      ctx.fillStyle = index === 1 ? '#00376E' : '#FFFFFF';
      ctx.fillText(`${(value / total * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%`, x, y);
    });
    ctx.restore();
  }
};
function chart(id, type, data, pm) {
  if (typeof Chart === 'undefined') return;
  if (CH[id]) CH[id].destroy();
  const o = { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: data.datasets.length > 1 || type === 'doughnut' } } };
  const tip = v => pm ? v.toLocaleString('id-ID') + '%' : rp(v);
  o.plugins.tooltip = { callbacks: { label: c => (c.dataset.label ? c.dataset.label + ': ' : c.label + ': ') + tip(c.parsed.y ?? c.parsed) } };
  if (type !== 'doughnut') o.scales = { y: { beginAtZero: true, ticks: { callback: v => pm ? v + '%' : short(v) } } };
  CH[id] = new Chart($('#' + id), {
    type, data, options: o,
    plugins: type === 'doughnut' ? [doughnutPercentageLabels] : []
  });
}
const BLUE = '#00529C', LIGHT = '#5BA4E0', ORANGE = '#F58220', GRAY = '#B8C4D0';

function renderDashboard() {
  const T = total();
  $('#hero').innerHTML = `<div class="hero"><div><small>Pencapaian funding${F.produk ? ' ' + LBL[F.produk] : ''}</small>
    <div class="big">${pct(T.R, T.T)}</div><div class="bar"><i style="width:${T.T ? Math.min(100, T.R / T.T * 100) : 0}%"></i></div></div>
    <div class="hx"><div><small>Total target</small><b>${short(T.T)}</b></div><div><small>Total realisasi</small><b>${short(T.R)}</b></div></div></div>`;
  const card = (l, v, s) => `<div class="card"><small>${l}</small><b>${v}</b>${s ? `<em>${s}</em>` : ''}</div>`;
  $('#cards').innerHTML =
    PRODUK.map(p => card('Realisasi ' + LBL[p], short(T.r[p]), `Target ${short(T.t[p])}, capaian ${pct(T.r[p], T.t[p])}`)).join('') +
    card('Nasabah dihimpun', T.n, 'jumlah nasabah') + card('Akuisisi alat transaksi', T.a, 'aktivitas') + card('Referal anak perusahaan', T.f, 'aktivitas');

  const byD = agg(r => r.tanggal).sort((a, b) => a.d1.localeCompare(b.d1));
  chart('c4', 'line', { labels: byD.map(g => fmtShort(g.d1)), datasets: [{ label: 'Target', data: byD.map(g => g.T), borderColor: GRAY, tension: .25 }, { label: 'Realisasi', data: byD.map(g => g.R), borderColor: ORANGE, backgroundColor: ORANGE, tension: .25 }] });
  chart('c5', 'doughnut', { labels: PRODUK.map(p => LBL[p]), datasets: [{ data: PRODUK.map(p => T.r[p]), backgroundColor: [BLUE, LIGHT, ORANGE] }] });
  renderRankingChart();

  const rs = agg(r => r.pegawaiId + '|' + r.tanggal)
    .sort((a, b) => b.d1.localeCompare(a.d1) || pegOf(a.pid).nama.localeCompare(pegOf(b.pid).nama));
  LAST = rs; $('#dashTable').innerHTML = tableHTML(rs, { dashboard: !isBoss(), hideEmployee: !isBoss() });
}
function renderRankingChart() {
  const card = $('#rankingCard');
  card.hidden = !isBoss();
  if (!isBoss()) {
    if (CH.c6) { CH.c6.destroy(); delete CH.c6; }
    return;
  }
  $('#rankingBy').value = rankingBy;
  const grouped = new Map();
  agg(r => r.pegawaiId).forEach(g => {
    const employee = pegOf(g.pid);
    const key = rankingBy === 'uker' ? employee.kodeUker : g.pid;
    const label = rankingBy === 'uker' ? employee.kodeUker : employee.nama;
    const item = grouped.get(key) || { label, target: 0, realization: 0 };
    item.target += g.T;
    item.realization += g.R;
    grouped.set(key, item);
  });
  const ranked = [...grouped.values()]
    .filter(item => item.target > 0)
    .sort((a, b) => b.realization / b.target - a.realization / a.target || a.label.localeCompare(b.label, 'id'))
    .slice(0, 10);
  $('#rankingTitle').textContent = `Peringkat pencapaian per ${rankingBy === 'uker' ? 'UKER' : 'pegawai'} (Top 10)`;
  $('#rankingEmpty').hidden = ranked.length > 0;
  $('#rankingChartWrap').hidden = ranked.length === 0;
  if (!ranked.length) {
    if (CH.c6) { CH.c6.destroy(); delete CH.c6; }
    return;
  }
  $('#rankingChartWrap').style.height = `${Math.max(200, ranked.length * 24)}px`;
  if (typeof Chart === 'undefined') return;
  if (CH.c6) CH.c6.destroy();
  CH.c6 = new Chart($('#c6'), {
    type: 'bar',
    data: {
      labels: ranked.map(item => item.label),
      datasets: [{ label: 'Pencapaian', data: ranked.map(item => item.realization / item.target * 100), backgroundColor: BLUE }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: context => `Pencapaian: ${context.parsed.x.toLocaleString('id-ID', { maximumFractionDigits: 1 })}%` } }
      },
      scales: { x: { beginAtZero: true, ticks: { callback: value => `${value}%` } } }
    }
  });
}
function editDashboardDay(pegawaiId, tanggal) {
  if (!canEdit() || pegawaiId !== S.pegawaiId) return toast('Anda hanya dapat mengubah data sendiri', true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return toast('Tanggal data tidak valid', true);
  D = tanggal;
  dashboardEditSourceDate = tanggal;
  Object.keys(E).forEach(k => E[k] = null);
  go('input');
  toast('Mode edit aktif. Data hari ini dapat diedit; perubahan tanggal tidak menghapus isinya.');
}
function deleteDashboardDay(pegawaiId, tanggal) {
  if (!canEdit() || pegawaiId !== S.pegawaiId) return toast('Anda hanya dapat menghapus data sendiri', true);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return toast('Tanggal data tidak valid', true);
  const keys = ['target', 'nasabah', 'akuisisi', 'referal'];
  const hasData = keys.some(k => DB[k].some(x => x.pegawaiId === pegawaiId && x.tanggal === tanggal));
  if (!hasData) return toast('Data pencapaian pada tanggal ini tidak ditemukan', true);
  const nama = pegOf(pegawaiId).nama;
  if (!confirm(`Hapus seluruh pencapaian ${nama} pada ${fmtDate(tanggal)}? Target, data nasabah, akuisisi, dan referal pada tanggal ini akan dihapus.`)) return;
  keys.forEach(k => {
    DB[k] = DB[k].filter(x => x.pegawaiId !== pegawaiId || x.tanggal !== tanggal);
    save(k);
  });
  log('Hapus pencapaian harian', `${nama} (${fmtDate(tanggal)})`);
  toast('Pencapaian harian dihapus');
  refresh();
}

/* ---------- 8. REKAP ---------- */
function tableHTML(rs, o = {}) {
  const ps = F.produk ? [F.produk] : PRODUK, multi = ps.length > 1;
  const columnCount = (o.hideEmployee ? 0 : 2) + 1 + ps.length * 3 + (multi ? 3 : 0) + 3 + (o.detail ? 1 : 0) + (o.dashboard ? 1 : 0);
  const sub = '<th class="r">Target</th><th class="r">Realisasi</th><th>%</th>';
  const head = '<tr>' + (o.hideEmployee ? '' : '<th class="sticky-name" rowspan="2">Pegawai</th><th rowspan="2">UKER</th>') + '<th rowspan="2">Tanggal</th>' +
    ps.map(p => `<th colspan="3">${LBL[p]}</th>`).join('') + (multi ? '<th colspan="3">Total</th>' : '') +
    '<th rowspan="2" class="r">Nasabah</th><th rowspan="2" class="r">Akuisisi</th><th rowspan="2" class="r">Referal</th>' +
    (o.detail ? '<th rowspan="2"></th>' : '') + (o.dashboard ? '<th rowspan="2">Aksi</th>' : '') +
    '</tr><tr>' + ps.map(() => sub).join('') + (multi ? sub : '') + '</tr>';
  const c = (t, r) => `<td class="r" title="${rp(t)}">${short(t)}</td><td class="r" title="${rp(r)}">${short(r)}</td><td><span class="pc ${t ? (r >= t ? 'ok' : r >= t * .5 ? 'mid' : 'low') : ''}">${pct(r, t)}</span></td>`;
  const row = (g, tot) => {
    const one = g.pids.size === 1;
    return `<tr class="${tot ? 'tot' : ''}">${o.hideEmployee ? '' : `<td class="sticky-name">${tot ? 'Total keseluruhan' : one ? esc(pegOf(g.pid).nama) : g.pids.size + ' pegawai'}</td>
    <td>${one && !tot ? esc(pegOf(g.pid).kodeUker) : '-'}</td>`}
    <td>${g.d2 ? (g.d1 === g.d2 ? fmtShort(g.d1) : fmtShort(g.d1) + ' - ' + fmtShort(g.d2)) : '-'}</td>
    ${ps.map(p => c(g.t[p], g.r[p])).join('')}${multi ? c(g.T, g.R) : ''}
    <td class="r">${g.n}</td><td class="r">${g.a}</td><td class="r">${g.f}</td>
    ${o.detail ? `<td>${tot ? '' : `<button class="btn sm ghost" data-detail="${g.pid}">Detail</button>`}</td>` : ''}
    ${o.dashboard ? `<td>${tot ? '' : `<button class="btn sm ghost" data-dashboard-edit="${esc(g.pid)}" data-date="${esc(g.d1)}">Edit</button> <button class="btn sm danger" data-dashboard-delete="${esc(g.pid)}" data-date="${esc(g.d1)}">Hapus</button>`}</td>` : ''}</tr>`;
  };
  const body = rs.length ? rs.map(g => row(g)).join('') + (o.total ? row(total(), true) : '')
    : `<tr><td colspan="${columnCount}" class="empty">Belum ada data pada filter ini.</td></tr>`;
  return `<table><thead>${head}</thead><tbody>${body}</tbody></table>`;
}
function renderRekap() {
  if (!isBoss() && mode === 'pegawai') mode = 'harian';
  $$('.tabs button').forEach(b => {
    b.hidden = b.dataset.mode === 'pegawai' && !isBoss();
    b.classList.toggle('on', b.dataset.mode === mode);
  });
  let rs;
  if (mode === 'harian') rs = agg(r => r.tanggal).sort((a, b) => b.d1.localeCompare(a.d1));
  else if (mode === 'periode') rs = agg(r => r.pegawaiId).sort((a, b) => (b.T ? b.R / b.T : 0) - (a.T ? a.R / a.T : 0));
  else rs = agg(r => r.pegawaiId).sort((a, b) => pegOf(a.pid).nama.localeCompare(pegOf(b.pid).nama));
  $('#rekapTitle').textContent = { pegawai: 'Rekap per pegawai', harian: 'Rekap harian (seluruh pegawai per tanggal)', periode: 'Rekap periode (urut pencapaian tertinggi)' }[mode];
  LAST = rs;
  $('#rekapTable').innerHTML = tableHTML(rs, { detail: mode === 'pegawai', total: mode !== 'pegawai' });
}
function showDetail(pid) {
  const p = pegOf(pid), f = x => x.pegawaiId === pid && inRange(x);
  const tb = (heads, rows) => `<div class="tw"><table><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows || `<tr><td colspan="${heads.length}" class="empty">Tidak ada data.</td></tr>`}</tbody></table></div>`;
  const srt = l => l.filter(f).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
  $('#modalBody').innerHTML = `<h3>${esc(p.nama)}</h3><p class="muted">UKER ${esc(p.kodeUker)}</p>
  <h4>Nasabah dan dana masuk</h4>` + tb(['Tanggal', 'Nasabah', 'Tabungan', 'Giro', 'Deposito'], srt(DB.nasabah).map(x => `<tr><td>${fmtShort(x.tanggal)}</td><td>${esc(x.namaNasabah)}</td>${PRODUK.map(k => `<td class="r">${rp(x[k])}</td>`).join('')}</tr>`).join('')) +
    '<h4>Akuisisi alat transaksi</h4>' + tb(['Tanggal', 'Merchant', 'Produk', 'Keterangan'], srt(DB.akuisisi).map(x => `<tr><td>${fmtShort(x.tanggal)}</td><td>${esc(x.namaMerchant)}</td><td>${esc(x.produk)}</td><td>${esc(x.keterangan)}</td></tr>`).join('')) +
    '<h4>Referal anak perusahaan</h4>' + tb(['Tanggal', 'Nasabah', 'Produk', 'Status'], srt(DB.referal).map(x => `<tr><td>${fmtShort(x.tanggal)}</td><td>${esc(x.namaNasabah)}</td><td>${esc(x.produkAnak)}</td><td>${esc(x.status)}</td></tr>`).join(''));
  $('#modal').hidden = false;
}
function exportCSV() {
  if (!LAST.length) return toast('Tidak ada data untuk diekspor', true);
  const ps = F.produk ? [F.produk] : PRODUK;
  const head = ['Pegawai', 'UKER', 'Tanggal Awal', 'Tanggal Akhir', ...ps.flatMap(p => [LBL[p] + ' Target', LBL[p] + ' Realisasi', LBL[p] + ' %']), 'Total Target', 'Total Realisasi', 'Total %', 'Nasabah', 'Akuisisi', 'Referal'];
  const lines = LAST.map(g => [g.pids.size === 1 ? pegOf(g.pid).nama : g.pids.size + ' pegawai', g.pids.size === 1 ? pegOf(g.pid).kodeUker : '-', g.d1, g.d2,
    ...ps.flatMap(p => [g.t[p], g.r[p], pct(g.r[p], g.t[p])]), g.T, g.R, pct(g.R, g.T), g.n, g.a, g.f]);
  const csv = [head, ...lines].map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `rekap-funding-${today()}.csv`; a.click(); URL.revokeObjectURL(a.href);
}

/* ---------- 9. DATA PEGAWAI & RIWAYAT ---------- */
let editPeg = null;
function renderPegawai() {
  const sortedPegawai = DB.pegawai.slice().sort((a, b) =>
    a.kodeUker.localeCompare(b.kodeUker, 'id', { numeric: true, sensitivity: 'base' }) ||
    a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' }));
  $('#list_pegawai').innerHTML = sortedPegawai.length ? sortedPegawai.map(p =>
    `<tr><td>${esc(p.nama)}</td><td>${esc(p.pn || '-')}</td><td>${esc(p.jabatan || '-')}</td><td>${esc(p.kodeUker)}</td><td>••••</td><td><span class="status-badge ${p.active === false ? 'inactive' : 'active'}">${p.active === false ? 'Nonaktif' : 'Aktif'}</span></td><td class="act"><button class="btn sm ghost" data-pgedit="${p.id}">Edit</button> <button class="btn sm ${p.active === false ? 'primary' : 'danger'}" data-pgtoggle="${p.id}">${p.active === false ? 'Aktifkan' : 'Nonaktifkan'}</button></td></tr>`).join('')
    : '<tr><td colspan="7" class="empty">Belum ada pegawai.</td></tr>';
}
$('#pgForm').addEventListener('submit', e => {
  e.preventDefault();
  const nama = $('#pg_nama').value.trim(), pn = $('#pg_pn').value.trim(), jabatan = $('#pg_jabatan').value.trim();
  const uker = $('#pg_uker').value.trim(), pin = $('#pg_pin').value.trim();
  if (!nama || !uker) return toast('Nama dan kode UKER wajib diisi', true);
  if (pin && !/^\d{4,8}$/.test(pin)) return toast('PIN harus 4-8 angka', true);
  if (editPeg) {
    const p = DB.pegawai.find(x => x.id === editPeg); Object.assign(p, { nama, pn, jabatan, kodeUker: uker }); if (pin) p.pin = pin;
    log('Ubah pegawai', nama);
  } else { DB.pegawai.push({ id: uid(), nama, pn, jabatan, kodeUker: uker, pin: pin || '1234', active: true }); log('Tambah pegawai', nama); }
  save('pegawai'); resetPeg(); $$('[data-filters]').forEach(el => el.innerHTML = filtersHTML()); syncFilters();
  toast('Data pegawai disimpan'); renderPegawai();
});
function resetPeg() { editPeg = null; ['nama', 'pn', 'jabatan', 'uker', 'pin'].forEach(f => $('#pg_' + f).value = ''); $('#pgSave').textContent = 'Tambah pegawai'; $('#pgCancel').hidden = true; }
$('#pgCancel').addEventListener('click', resetPeg);
function togglePeg(id) {
  const p = DB.pegawai.find(x => x.id === id);
  if (!p) return toast('Data pegawai tidak ditemukan', true);
  const akanAktif = p.active === false;
  const pesan = akanAktif
    ? `Aktifkan kembali pegawai "${p.nama}"?`
    : `Nonaktifkan pegawai "${p.nama}"? Data target, nasabah, dan aktivitas akan tetap tersimpan.`;
  if (!confirm(pesan)) return;
  p.active = akanAktif;
  save('pegawai'); log(akanAktif ? 'Aktifkan pegawai' : 'Nonaktifkan pegawai', p.nama);
  $$('[data-filters]').forEach(el => el.innerHTML = filtersHTML()); syncFilters();
  toast(akanAktif ? 'Pegawai diaktifkan kembali' : 'Pegawai dinonaktifkan'); renderPegawai();
}
function renderLog() {
  const rows = DB.log.filter(x => isBoss() || x.pegawaiId === S.pegawaiId).slice(0, 200);
  $('#list_log').innerHTML = rows.length ? rows.map(x =>
    `<tr><td>${new Date(x.waktu).toLocaleString('id-ID')}</td><td>${x.pegawaiId ? esc(pegOf(x.pegawaiId).nama) : 'Manager'}</td><td>${esc(x.aksi)}</td><td>${esc(x.detail)}</td></tr>`).join('')
    : '<tr><td colspan="4" class="empty">Belum ada riwayat.</td></tr>';
}

/* ---------- 10. EVENT ---------- */
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.page) go(d.page);
  else if (d.settingSection) showSettingsSection(d.settingSection);
  else if (d.settingMenu !== undefined) showSettingsMenu();
  else if (d.dashboardDelete) deleteDashboardDay(d.dashboardDelete, d.date);
  else if (d.dashboardEdit) editDashboardDay(d.dashboardEdit, d.date);
  else if (d.save) saveItem(d.save);
  else if (d.cancel) resetForm(d.cancel);
  else if (d.edit) editItem(...d.edit.split(':'));
  else if (d.del) delItem(...d.del.split(':'));
  else if (d.mode) { mode = d.mode; renderRekap(); }
  else if (d.detail) showDetail(d.detail);
  else if (d.pgedit) {
    const p = DB.pegawai.find(x => x.id === d.pgedit); editPeg = p.id;
    $('#pg_nama').value = p.nama; $('#pg_pn').value = p.pn || ''; $('#pg_jabatan').value = p.jabatan || '';
    $('#pg_uker').value = p.kodeUker; $('#pg_pin').value = '';
    $('#pgSave').textContent = 'Simpan perubahan'; $('#pgCancel').hidden = false; $('#pg_nama').focus();
  }
  else if (d.pgtoggle) togglePeg(d.pgtoggle);
  else if (d.reset !== undefined) { F = { ...F0 }; syncFilters(); refresh(); }
  else if (d.close !== undefined) $('#modal').hidden = true;
});
['input', 'change'].forEach(ev => document.addEventListener(ev, e => {
  const el = e.target;
  if (el.dataset.f) { F[el.dataset.f] = el.value; syncFilters(); refresh(); }
  if (ev === 'change' && el.id === 'rankingBy') {
    rankingBy = el.value;
    renderRankingChart();
  }
  if (ev === 'change' && el.id === 'settingsEmployee') {
    populateSettingsProfile(DB.pegawai.find(p => p.id === el.value));
  }
}));
document.addEventListener('submit', e => {
  if (e.target.id === 'settingsPasswordForm') saveSettingsPassword(e);
  else if (e.target.id === 'settingsProfileForm') saveSettingsProfile(e);
  else if (e.target.id === 'settingsReminderForm') saveSettingsReminder(e);
  else if (e.target.id === 'settingsHelpdeskForm') saveSettingsHelpdesk(e);
});
document.addEventListener('input', e => {
  const el = e.target;
  if (el.classList.contains('rp')) { const n = num(el.value); el.value = n ? n.toLocaleString('id-ID') : ''; }
  if (el.id.startsWith('tg_')) updTarget();
  if (el.classList.contains('ns')) updNs();
});
document.addEventListener('keyup', e => {
  if (e.key !== 'Enter' || e.isComposing) return;
  const id = e.target.id || '';
  if (id.startsWith('tg_')) saveTarget();
  else if (id.startsWith('nasabah_')) saveItem('nasabah');
  else if (id.startsWith('akuisisi_')) saveItem('akuisisi');
  else if (id.startsWith('referal_')) saveItem('referal');
});
function applyActivityDate(date) {
  const changed = date !== D;
  if (!changed) return;
  if (dashboardEditSourceDate) {
    const sourceDate = dashboardEditSourceDate;
    const keys = ['target', 'nasabah', 'akuisisi', 'referal'];
    const hasSourceData = keys.some(k => DB[k].some(x => x.pegawaiId === S.pegawaiId && x.tanggal === sourceDate));
    if (!hasSourceData) {
      dashboardEditSourceDate = null;
      $('#tgl').value = D;
      return toast('Data pencapaian sumber tidak ditemukan', true);
    }
    const hasTargetAtDestination = DB.target.some(x => x.pegawaiId === S.pegawaiId && x.tanggal === date);
    if (hasTargetAtDestination) {
      $('#tgl').value = D;
      return toast('Tanggal tujuan sudah memiliki target. Pilih tanggal lain agar target tidak tertumpuk.', true);
    }
    const hasDestinationData = keys.some(k => DB[k].some(x => x.pegawaiId === S.pegawaiId && x.tanggal === date));
    if (hasDestinationData && !confirm(`Sudah ada data pada ${fmtDate(date)}. Data dari ${fmtDate(sourceDate)} akan bergabung pada tanggal tersebut. Lanjutkan?`)) {
      $('#tgl').value = D;
      return;
    }
    keys.forEach(k => {
      let moved = false;
      DB[k].forEach(x => {
        if (x.pegawaiId === S.pegawaiId && x.tanggal === sourceDate) {
          x.tanggal = date;
          moved = true;
        }
      });
      if (moved) save(k);
    });
    log('Ubah tanggal pencapaian', `${pegOf(S.pegawaiId).nama}: ${fmtDate(sourceDate)} menjadi ${fmtDate(date)}`);
    dashboardEditSourceDate = date;
    D = date;
    $('#tgl').value = D;
    showTargetSummary(DB.target.find(x => x.pegawaiId === S.pegawaiId && x.tanggal === D) || {});
    renderLists();
    toast('Tanggal berubah; seluruh data tetap tersimpan');
    return;
  }
  D = date;
  $('#tgl').value = D;
  Object.keys(E).forEach(k => E[k] = null);
  renderInput(); KINDS_RESET();
}
$('#tgl').addEventListener('change', e => {
  if (e.target.value) applyActivityDate(e.target.value);
  else toast('Pilih tanggal aktivitas yang valid', true);
});
const KINDS_RESET = () => Object.keys(KIND).forEach(resetForm);
$('#saveTarget').addEventListener('click', saveTarget);
$('#finishInput').addEventListener('click', finishInputDay);
$('#btnCsv').addEventListener('click', exportCSV);
$('#btnPrint').addEventListener('click', () => window.print());
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') e.target.hidden = true; });
window.setInterval(checkInputReminder, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkInputReminder(); });

/* ---------- MULAI ---------- */
fillLogin();
syncLoginRole();
if (S && (isBoss() || DB.pegawai.some(p => p.id === S.pegawaiId && p.active !== false))) startApp();
