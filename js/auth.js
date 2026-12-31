/* Аккаунты и вход.
   Внимание: это локальный «замок» в браузере (данные в localStorage),
   а не серверная авторизация. Он закрывает сайт от случайных людей,
   но код сайта открыт — для настоящей защиты нужен бэкенд.
   Аккаунты и пароли хранятся только в этом браузере (цифровой отпечаток пароля). */
(function () {
  'use strict';
  const AKEY = 'lingua_tr_auth_v1';

  function loadAuth() {
    try { return JSON.parse(localStorage.getItem(AKEY) || 'null') || blank(); } catch (e) { return blank(); }
  }
  function blank() { return { users: {}, session: null, gate: false }; }
  function saveAuth(a) { try { localStorage.setItem(AKEY, JSON.stringify(a)); } catch (e) {} }

  async function hash(text) {
    try {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('lingua::' + text));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (e) {
      let h = 5381; for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
      return 'x' + h.toString(16);
    }
  }

  let auth = loadAuth();

  function hasOwner() { return Object.values(auth.users).some(u => u.role === 'owner'); }
  function current() { return auth.session && auth.users[auth.session] ? auth.users[auth.session] : null; }
  function isOwner() { const u = current(); return !!u && u.role === 'owner'; }
  function gateOn() { return !!auth.gate; }
  function needLogin() { return gateOn() && !current(); }

  async function register(login, pass, role) {
    login = String(login || '').trim().toLowerCase();
    if (!login || login.length < 2) return { ok: false, err: 'Логин — хотя бы 2 символа' };
    if (pass.length < 4) return { ok: false, err: 'Пароль — хотя бы 4 символа' };
    if (auth.users[login]) return { ok: false, err: 'Такой логин уже занят' };
    auth.users[login] = { login, pass: await hash(login + ':' + pass), role: role || 'user', created: new Date().toISOString() };
    auth.session = login; auth.gate = true;
    saveAuth(auth);
    return { ok: true };
  }
  async function login(login, pass) {
    login = String(login || '').trim().toLowerCase();
    const u = auth.users[login];
    if (!u) return { ok: false, err: 'Нет такого аккаунта' };
    const h = await hash(login + ':' + pass);
    if (u.pass !== h) return { ok: false, err: 'Неверный пароль' };
    auth.session = login; saveAuth(auth);
    return { ok: true };
  }
  function logout() { auth.session = null; saveAuth(auth); }
  function changePass(oldPass, newPass) {
    const u = current(); if (!u) return { ok: false, err: 'Не в аккаунте' };
    return hash(u.login + ':' + oldPass).then(h => {
      if (u.pass !== h) return { ok: false, err: 'Старый пароль неверен' };
      if (String(newPass).length < 4) return { ok: false, err: 'Новый пароль — хотя бы 4 символа' };
      return hash(u.login + ':' + newPass).then(h2 => { u.pass = h2; saveAuth(auth); return { ok: true }; });
    });
  }
  function setGate(on) { auth.gate = !!on; saveAuth(auth); }
  function users() { return Object.values(auth.users).map(u => ({ login: u.login, role: u.role, created: u.created })); }
  async function createUser(login, pass) {
    if (!isOwner()) return { ok: false, err: 'Создавать пользователей может только владелец' };
    login = String(login || '').trim().toLowerCase();
    if (!login || login.length < 2) return { ok: false, err: 'Логин — хотя бы 2 символа' };
    if (String(pass || '').length < 4) return { ok: false, err: 'Пароль — хотя бы 4 символа' };
    if (auth.users[login]) return { ok: false, err: 'Такой логин уже занят' };
    auth.users[login] = { login, pass: await hash(login + ':' + pass), role: 'user', created: new Date().toISOString() };
    saveAuth(auth);
    return { ok: true };
  }
  function removeUser(login) {
    if (!isOwner() || login === auth.session) return false;
    delete auth.users[login]; saveAuth(auth); return true;
  }

  /* ---------- экран входа ---------- */
  function loginScreen(onDone) {
    const owner = hasOwner();
    const accountsExist = Object.keys(auth.users).length > 0;
    const el = document.getElementById('view');
    el.innerHTML = `<div class="train" style="max-width:440px">
      <div class="panel pad">
        <div class="top-kicker">lingua</div>
        <h2 style="margin:8px 0 4px">${owner ? 'Вход' : 'Первый запуск'}</h2>
        <p class="small" style="margin:0 0 16px">${owner ? 'Сайт закрыт паролем. Войди или создай аккаунт.' : 'Создай аккаунт владельца — у него будет пароль и права управления сайтом.'}</p>
        <div class="field"><label>Логин</label><input id="au_login" autocomplete="username"></div>
        <div class="field" style="margin-top:10px"><label>Пароль</label><input id="au_pass" type="password" autocomplete="current-password"></div>
        <div id="au_err" class="message bad" style="margin-top:8px"></div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
          <button class="btn" id="au_go">${owner ? 'Войти' : 'Создать аккаунт владельца'}</button>
          ${accountsExist ? '<button class="btn ghost" id="au_reg">Создать аккаунт</button>' : ''}
        </div>
      </div>
    </div>`;
    const err = m => { document.getElementById('au_err').textContent = m || ''; };
    document.getElementById('au_go').onclick = async () => {
      const l = document.getElementById('au_login').value, p = document.getElementById('au_pass').value;
      if (!hasOwner()) { const r = await register(l, p, 'owner'); if (!r.ok) return err(r.err); return onDone(); }
      const r = await login(l, p); if (!r.ok) return err(r.err); onDone();
    };
    const regBtn = document.getElementById('au_reg');
    if (regBtn) regBtn.onclick = async () => {
      const l = document.getElementById('au_login').value, p = document.getElementById('au_pass').value;
      const r = await register(l, p, 'user'); if (!r.ok) return err(r.err); onDone();
    };
  }

  window.AUTH = {
    hasOwner, current, isOwner, gateOn, needLogin, register, login, logout, changePass,
    setGate, users, createUser, removeUser, loginScreen
  };
})();
