import '../styles/app.css';
import type { Role } from '../../shared/constants';
import { ROLE_LABELS } from '../../shared/constants';
import { api } from './api';
import { $, confirmDialog, html, raw, setHtml, showError, toast } from './dom';

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

interface NavItem {
  key: string;
  label: string;
  href: string;
  roles: Role[];
}

const STAFF: Role[] = ['admin', 'supervisor', 'operator'];
const EVERYONE: Role[] = [...STAFF, 'citizen'];
const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dasbor', href: '/app/dashboard.html', roles: EVERYONE },
  { key: 'my', label: 'Laporan saya', href: '/app/my.html', roles: ['citizen'] },
  { key: 'new', label: 'Buat laporan', href: '/lapor.html', roles: ['citizen'] },
  { key: 'complaints', label: 'Daftar laporan', href: '/app/complaints.html', roles: STAFF },
  { key: 'categories', label: 'Kategori & SLA', href: '/app/categories.html', roles: ['admin', 'supervisor'] },
  { key: 'regions', label: 'Wilayah', href: '/app/regions.html', roles: ['admin', 'supervisor'] },
  { key: 'users', label: 'Akun', href: '/app/users.html', roles: ['admin'] },
  { key: 'activity', label: 'Log aktivitas', href: '/app/activity.html', roles: ['admin'] },
  { key: 'stats', label: 'Statistik publik', href: '/statistik.html', roles: EVERYONE },
  { key: 'account', label: 'Kata sandi', href: '/app/account.html', roles: EVERYONE },
];

export const DEMO_NOTICE = 'Demo portofolio independen — bukan sistem resmi pemerintah. Seluruh data bersifat sintetis.';

/**
 * Renders the authenticated app shell (banner + dark task bar; no sidebar) and returns the signed-in user.
 * Pages pass the roles allowed to view them; others are sent to the dashboard (the API enforces this too).
 */
export async function mountApp(activeKey: string, allowed: Role[] = ['admin', 'supervisor', 'operator', 'citizen']): Promise<{ user: CurrentUser; content: HTMLElement }> {
  let user: CurrentUser;
  try {
    user = (await api<{ user: CurrentUser }>('/auth/me')).user;
  } catch (error) {
    showError(error);
    throw error;
  }
  if (!allowed.includes(user.role)) {
    location.replace('/app/dashboard.html');
    throw new Error('forbidden');
  }

  const pageContent = $('#page')!;
  pageContent.remove();
  // Keep page-level siblings such as modal dialogs; they are re-attached after the shell is rendered.
  const keep = [...document.body.children].filter((el) => el.tagName !== 'SCRIPT');
  const items = NAV.filter((item) => item.roles.includes(user.role));

  setHtml(
    document.body,
    html`<a class="visually-hidden-focusable btn btn-light position-absolute m-2" href="#main">Lewati ke konten</a>
    <div class="demo-banner" role="note">${DEMO_NOTICE}</div>
    <header class="taskbar"><div class="container-fluid">
      <a class="brand" href="/app/dashboard.html"><img src="/brand/icon.svg" width="30" height="30" alt="" />LaporWarga</a>
      <button class="btn btn-sm menu-toggle" id="menu-toggle" aria-controls="task-nav" aria-expanded="false">Menu</button>
      <nav id="task-nav" aria-label="Navigasi utama">
        ${items.map((i) => html`<a class="${i.key === activeKey ? 'active' : ''}" href="${i.href}" ${i.key === activeKey ? raw('aria-current="page"') : ''}>${i.label}</a>`)}
      </nav>
      <div class="who"><span class="name">${user.name}</span><span class="role">${ROLE_LABELS[user.role]}</span>
        <button class="btn btn-sm btn-signout" id="logout">Keluar</button></div>
    </div></header>
    <main class="content" id="main" tabindex="-1"></main>`,
  );
  const main = $('#main')!;
  main.append(pageContent);
  pageContent.hidden = false;
  document.body.append(...keep);

  // Small screens: the task list collapses behind a "Menu" button.
  const nav = $('#task-nav')!;
  const toggle = $<HTMLButtonElement>('#menu-toggle')!;
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      nav.classList.remove('open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    }
  });

  $('#logout')!.addEventListener('click', async () => {
    if (!(await confirmDialog({ title: 'Keluar', message: 'Akhiri sesi Anda sekarang?', confirmText: 'Keluar', danger: false }))) return;
    try {
      await api('/auth/logout', { method: 'POST' });
      location.href = '/masuk.html?logout=1';
    } catch (error) {
      showError(error);
    }
  });

  const flash = sessionStorage.getItem('flash');
  if (flash) {
    sessionStorage.removeItem('flash');
    toast(flash);
  }
  return { user, content: pageContent };
}

/** Show a success toast on the next page (used after redirects). */
export function flashNext(message: string) {
  sessionStorage.setItem('flash', message);
}

/** Header + footer for the public pages (landing, report form, tracking, statistics, login, registration). */
export function mountPublic(activeKey: string) {
  const page = $('#page')!;
  page.remove();
  const keep = [...document.body.children].filter((el) => el.tagName !== 'SCRIPT');
  const links = [
    ['lapor', '/lapor.html', 'Buat laporan'],
    ['lacak', '/lacak.html', 'Lacak'],
    ['statistik', '/statistik.html', 'Statistik'],
    ['masuk', '/masuk.html', 'Masuk'],
  ];
  setHtml(
    document.body,
    html`<a class="visually-hidden-focusable btn btn-light position-absolute m-2" href="#main">Lewati ke konten</a>
    <div class="demo-banner" role="note">${DEMO_NOTICE}</div>
    <header class="site-header"><div class="container narrow">
      <a class="logo" href="/" aria-label="LaporWarga — beranda"><img src="/brand/logo.svg" alt="LaporWarga" width="176" height="40" /></a>
      <nav class="site-nav" aria-label="Navigasi publik">
        ${links.map(([key, href, label]) => html`<a href="${href}" class="${key === activeKey ? 'active' : ''}" ${key === activeKey ? raw('aria-current="page"') : ''}>${label}</a>`)}
      </nav>
    </div></header>
    <main id="main" tabindex="-1"></main>
    <footer class="site-footer"><div class="container narrow">
      <p class="mb-2"><strong>LaporWarga</strong> adalah proyek portofolio independen dengan data sintetis.</p>
      <p class="mb-0">Tidak terhubung dengan SP4N-LAPOR! atau instansi pemerintah mana pun. Jangan kirim laporan nyata atau data pribadi.</p>
    </div></footer>`,
  );
  $('#main')!.append(page);
  page.hidden = false;
  document.body.append(...keep);
  // Show "Dasbor" instead of "Masuk" when already signed in.
  api<{ user: CurrentUser }>('/auth/me', { redirectOn401: false })
    .then(() => {
      const login = document.querySelector<HTMLAnchorElement>('.site-nav a[href="/masuk.html"]');
      if (login) {
        login.href = '/app/dashboard.html';
        login.textContent = 'Dasbor';
      }
    })
    .catch(() => undefined);
}
