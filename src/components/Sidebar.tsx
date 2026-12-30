import { NavLink, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Stethoscope,
  Dumbbell,
  BarChart3,
  Apple,
  FileText,
  Settings,
  BookOpen,
  Globe,
} from 'lucide-react';
import { useLang } from '../i18n/useLang';
import { applyDir } from '../i18n/dirManager';
import type { DictKey } from '../i18n/dictionaries/en';

type NavItem = { to: string; label: DictKey; icon: React.ElementType; aria: string };

const ITEMS: NavItem[] = [
  { to: '/', label: 'nav.today', icon: LayoutDashboard, aria: 'Today dashboard' },
  { to: '/anatomy', label: 'nav.anatomy', icon: Stethoscope, aria: '3D Anatomy Lab' },
  { to: '/program', label: 'nav.program', icon: Dumbbell, aria: 'Program Builder' },
  { to: '/gym', label: 'nav.gymFloor', icon: BarChart3, aria: 'Gym Floor' },
  { to: '/nutrition', label: 'nav.nutrition', icon: Apple, aria: 'Nutrition Hub' },
  { to: '/briefs', label: 'nav.briefs', icon: FileText, aria: 'Briefs' },
  { to: '/settings', label: 'nav.settings', icon: Settings, aria: 'Settings' },
  { to: '/credits', label: 'nav.credits', icon: BookOpen, aria: 'Credits' },
];

export function Sidebar() {
  const { t, lang, setLang } = useLang();
  const location = useLocation();

  return (
    <nav className="sidebar" aria-label={t('nav.settings')}>
      {ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = location.pathname === item.to || (item.to !== '/' && location.pathname.startsWith(item.to));
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className="sidebar-item"
            style={{
              color: isActive ? 'var(--accent-data)' : 'var(--text-muted)',
              background: isActive ? 'color-mix(in srgb, var(--accent-data) 15%, var(--surface))' : 'transparent',
            }}
          >
            <Icon size={20} />
            <span>{t(item.label)}</span>
          </NavLink>
        );
      })}

      {/* Language toggle at bottom of rail */}
      <div style={{ marginTop: 'auto', width: 40, height: 44, borderRadius: 10, background: 'color-mix(in srgb, var(--surface) 80%, black)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }} onClick={() => {
        const next = lang === 'ar' ? 'en' : 'ar';
        setLang(next);
        applyDir(next);
      }}>
        <Globe size={16} style={{ color: 'var(--accent-data)' }} />
      </div>
    </nav>
  );
}

export function BottomNav() {
  const { t } = useLang();

  return (
    <nav className="bottom-nav" aria-label={t('nav.settings')}>
      {ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => (isActive ? 'active' : '')}
          >
            <Icon size={18} />
            <span>{t(item.label)}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
