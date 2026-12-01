import '../styles/app.css';
import type { Role } from '../../shared/constants';
import { ROLE_LABELS } from '../../shared/constants';
import { api } from './api';
import { startMotion } from './motion';
import { startOverflowMenus } from './overflow';
import { initTheme, themeToggleButton } from './theme';
import { $, confirmDialog, html, initials, raw, setHtml, showError, toast } from './dom';

export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}

interface NavItem {
  key: string;
  label: string;
  icon: string;
  href: string;
  roles: Role[];
}

const STAFF: Role[] = ['admin', 'supervisor', 'operator'];
const EVERYONE: Role[] = [...STAFF, 'citizen'];
const NAV: NavItem[] = [
  { key: 'dashboard', label: 'Dasbor', icon: 'grid-1x2-fill', href: '/app/dashboard.html', roles: EVERYONE },
  { key: 'my', label: 'Laporan Saya', icon: 'chat-square-text-fill', href: '/app/my.html', roles: ['citizen'] },
  { key: 'new', label: 'Buat Laporan', icon: 'plus-circle-fill', href: '/lapor.html', roles: ['citizen'] },
  { key: 'complaints', label: 'Daftar Laporan', icon: 'inboxes-fill', href: '/app/complaints.html', roles: STAFF },
  { key: 'categories', label: 'Kategori & SLA', icon: 'tags-fill', href: '/app/categories.html', roles: ['admin', 'supervisor'] },
  { key: 'regions', label: 'Wilayah', icon: 'geo-alt-fill', href: '/app/regions.html', roles: ['admin', 'supervisor'] },
  { key: 'users', label: 'Akun', icon: 'people-fill', href: '/app/users.html', roles: ['admin'] },
  { key: 'activity', label: 'Log', icon: 'clock-history', href: '/app/activity.html', roles: ['admin'] },
  { key: 'site', label: 'Tampilan Situs', icon: 'palette-fill', href: '/app/site.html', roles: ['admin'] },
  { key: 'stats', label: 'Statistik', icon: 'bar-chart-fill', href: '/statistik.html', roles: EVERYONE },
  { key: 'account', label: 'Kata Sandi', icon: 'shield-lock-fill', href: '/app/account.html', roles: EVERYONE },
];

export const DEMO_NOTICE = 'Demo portofolio independen — bukan sistem resmi pemerintah. Seluruh data bersifat sintetis.';

/**
 * Renders the authenticated app shell (banner + navy task bar with icons) and returns the signed-in user.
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
      <a class="brand" href="/app/dashboard.html"><img src="/brand/icon.svg" width="32" height="32" alt="" />LaporWarga</a>
      <button class="btn btn-sm menu-toggle" id="menu-toggle" aria-controls="task-nav" aria-expanded="false"><i class="bi bi-list me-1" aria-hidden="true"></i>Menu</button>
      <nav id="task-nav" aria-label="Navigasi utama">
        ${items.map((i) => html`<a class="${i.key === activeKey ? 'active' : ''}" href="${i.href}" ${i.key === activeKey ? raw('aria-current="page"') : ''}><i class="bi bi-${i.icon}" aria-hidden="true"></i>${i.label}</a>`)}
      </nav>
      <div class="who"><span class="name text-end lh-sm">${user.name}<span class="role">${ROLE_LABELS[user.role]}</span></span>
        ${themeToggleButton('on-dark')}
        <span class="avatar" aria-hidden="true">${initials(user.name)}</span>
        <button class="btn btn-sm btn-signout" id="logout"><i class="bi bi-box-arrow-right" aria-hidden="true"></i><span class="visually-hidden">Keluar</span></button></div>
    </div></header>
    <main class="content" id="main" tabindex="-1"></main>`,
  );
  const main = $('#main')!;
  main.append(pageContent);
  pageContent.hidden = false;
  document.body.append(...keep);
  initTheme();
  startMotion();
  startOverflowMenus();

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
    ['home', '/', 'house-door-fill', 'Beranda'],
    ['lacak', '/lacak.html', 'search', 'Lacak Laporan'],
    ['statistik', '/statistik.html', 'bar-chart-fill', 'Statistik'],
    ['masuk', '/masuk.html', 'person-circle', 'Masuk'],
    // Last link, so it is the first to fold into "Lainnya" when the bar is too narrow.
    ['tentang', '/tentang.html', 'info-circle-fill', 'Tentang'],
  ];
  const year = new Date().getFullYear();
  setHtml(
    document.body,
    html`<a class="visually-hidden-focusable btn btn-light position-absolute m-2" href="#main">Lewati ke konten</a>
    <div class="demo-banner" role="note">${DEMO_NOTICE}</div>
    <header class="site-header"><div class="container">
      <a class="logo" href="/" aria-label="LaporWarga — beranda"><img src="/brand/logo-on-dark.svg" alt="LaporWarga" width="176" height="40" /></a>
      <nav class="site-nav" aria-label="Navigasi publik">
        ${links.map(([key, href, icon, label]) => html`<a href="${href}" class="${key === activeKey ? 'active' : ''}" ${key === activeKey ? raw('aria-current="page"') : ''}><i class="bi bi-${icon}" aria-hidden="true"></i>${label}</a>`)}
        ${themeToggleButton('on-dark')}
        <a href="/lapor.html" class="cta ${activeKey === 'lapor' ? 'active' : ''}" ${activeKey === 'lapor' ? raw('aria-current="page"') : ''}><i class="bi bi-megaphone-fill" aria-hidden="true"></i>Buat Laporan</a>
      </nav>
    </div></header>
    <main id="main" tabindex="-1"></main>
    <footer class="site-footer"><div class="container"><div class="row g-4">
      <div class="col-md-5"><img src="/brand/logo-on-dark.svg" alt="LaporWarga" width="176" height="40" class="mb-3" />
        <p class="mb-0">Simulasi layanan pengaduan dan aspirasi warga. Proyek portofolio independen dengan data sintetis.
        Tidak terhubung dengan SP4N-LAPOR! atau instansi pemerintah mana pun.</p></div>
      <div class="col-6 col-md-3"><h2>Layanan</h2><ul><li><a href="/lapor.html">Buat laporan</a></li><li><a href="/lacak.html">Lacak laporan</a></li><li><a href="/statistik.html">Statistik publik</a></li><li><a href="/tentang.html">Tentang LaporWarga</a></li></ul></div>
      <div class="col-6 col-md-4"><h2>Akun</h2><ul><li><a href="/masuk.html">Masuk</a></li><li><a href="/daftar.html">Daftar akun warga</a></li></ul></div>
    </div><div class="bottom d-flex flex-wrap justify-content-between gap-2"><span>© ${year} LaporWarga · demo portofolio · jangan kirim laporan sungguhan</span><span>Foto: Muhammad Syafi Al-adam / Unsplash</span></div></div></footer>`,
  );
  $('#main')!.append(page);
  page.hidden = false;
  document.body.append(...keep);
  initTheme();
  startMotion();
  startOverflowMenus();
  // Show "Dasbor" instead of "Masuk" when already signed in.
  api<{ user: CurrentUser }>('/auth/me', { redirectOn401: false })
    .then(() => {
      const login = document.querySelector<HTMLAnchorElement>('.site-nav a[href="/masuk.html"]');
      if (login) {
        login.href = '/app/dashboard.html';
        setHtml(login, html`<i class="bi bi-grid-1x2-fill" aria-hidden="true"></i>Dasbor`);
      }
    })
    .catch(() => undefined);
}
