// App shell — hash router with sidebar rail (desktop), bento grid content area,
// mobile bottom nav, offline banner, IDB banner.
//
// Navigation rule (§1):
//   - Desktop (md: and up): sleek slim sidebar rail ONLY — bottom bar hidden.
//   - Mobile: frosted-glass bottom tab bar ONLY — sidebar hidden.
// CSS media queries in globals.css enforce the visibility swap.
import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Routes, Route, NavLink, useLocation } from 'react-router-dom';
import { useLang } from '../i18n/useLang';
import { useSync } from '../state/syncStore';
import { useSettings } from '../state/settingsStore';
import { Sidebar, BottomNav } from '../components/Sidebar';

const Onboarding = lazy(() => import('../screens/onboarding').then((m) => ({ default: m.Onboarding })));
const Dashboard = lazy(() => import('../screens/dashboard').then((m) => ({ default: m.Dashboard })));
const AnatomyLab = lazy(() => import('../screens/anatomyLab').then((m) => ({ default: m.AnatomyLab })));
const Heatmap = lazy(() => import('../screens/heatmap').then((m) => ({ default: m.Heatmap })));
const ProgramBuilder = lazy(() => import('../screens/programBuilder').then((m) => ({ default: m.ProgramBuilder })));
const GymFloor = lazy(() => import('../screens/gymFloor').then((m) => ({ default: m.GymFloor })));
const Nutrition = lazy(() => import('../screens/nutrition').then((m) => ({ default: m.Nutrition })));
const Briefs = lazy(() => import('../screens/briefs').then((m) => ({ default: m.Briefs })));
const Settings = lazy(() => import('../screens/settings').then((m) => ({ default: m.Settings })));
const Credits = lazy(() => import('../screens/credits').then((m) => ({ default: m.Credits })));

function Banners() {
  const { t } = useLang();
  const online = useSync((s) => s.online);
  const idbOk = useSync((s) => s.idbOk);
  void idbOk;
  const idbUnavailable = useSettings((s) => !s.idbOk);
  return (
    <>
      {!online && (
        <div className="no-print" style={{ background: 'color-mix(in srgb, var(--accent-data) 15%, var(--surface))', padding: '0.35rem 0.75rem', fontSize: '0.75rem', color: 'var(--accent-data)' }}>
          {t('common.offline')}
        </div>
      )}
      {idbUnavailable && (
        <div className="no-print" style={{ background: 'color-mix(in srgb, var(--accent-error) 15%, var(--surface))', padding: '0.35rem 0.75rem', fontSize: '0.75rem', color: 'var(--accent-error)' }}>
          {t('settings.idbUnavailable')}
        </div>
      )}
    </>
  );
}

function Shell() {
  const { t } = useLang();
  const location = useLocation();
  useEffect(() => {
    useSync.getState().refresh();
  }, [location.pathname]);

  if (location.pathname === '/onboarding') {
    return (
      <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>{t('common.loading')}</div>}>
        <Routes>
          <Route path="/onboarding" element={<Onboarding />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Sidebar />
      <div className="shell-with-sidebar">
        <Banners />
        <div className="workspace">
          <main style={{ flex: 1, paddingInline: '1rem', paddingBlock: '0.75rem', width: '100%' }}>
            <Suspense fallback={<div style={{ padding: '2rem', textAlign: 'center' }}>{t('common.loading')}</div>}>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/anatomy" element={<AnatomyLab />} />
                <Route path="/heatmap" element={<Heatmap />} />
                <Route path="/program" element={<ProgramBuilder />} />
                <Route path="/gym" element={<GymFloor />} />
                <Route path="/nutrition" element={<Nutrition />} />
                <Route path="/briefs" element={<Briefs />} />
                <Route path="/settings" element={<Settings />} />
                <Route path="/credits" element={<Credits />} />
                <Route path="*" element={<Dashboard />} />
              </Routes>
            </Suspense>
          </main>
          <footer className="no-print" style={{ padding: '1rem', textAlign: 'center', fontSize: '0.7rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border)' }}>
            {t('app.freeForever')} ·{' '}
            <NavLink to="/credits" style={{ color: 'var(--text-muted)' }}>
              {t('nav.credits')}
            </NavLink>
          </footer>
        </div>
      </div>
      <BottomNav />
    </div>
  );
}

export function App() {
  return (
    <HashRouter>
      <Shell />
    </HashRouter>
  );
}