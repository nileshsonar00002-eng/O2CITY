import { Menu, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { DataStatus } from '../../types/aqi';

interface HeaderProps {
  dataStatus: DataStatus;
}

const NAV_ITEMS = [
  { to: '/', label: 'Home' },
  { to: '/map', label: 'Map' },
  { to: '/analytics', label: 'Analytics' },
  { to: '/agent', label: 'O2 Agent' },
  { to: '/about', label: 'About' },
  { to: '/help', label: 'Help' },
] as const;

export function Header({ dataStatus: _dataStatus }: HeaderProps) {
  const location = useLocation();
  const headerRef = useRef<HTMLElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const [isWide, setIsWide] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);

  // Sync popover attribute and wide/collapsed state via ResizeObserver (no hardcoded breakpoint)
  useEffect(() => {
    const header = headerRef.current;
    const inner = innerRef.current;
    const menu = menuRef.current;
    if (!header || !inner || !menu) return;

    let lastHeaderWidth = header.clientWidth;

    const measure = () => {
      const wasOpen = menu.matches(':popover-open') || menu.classList.contains(':popover-open');
      header.classList.add('is-measuring');
      header.classList.add('is-wide');
      menu.removeAttribute('popover');

      const fits = inner.scrollWidth <= inner.clientWidth + 1;
      setIsWide(fits);

      if (fits) {
        header.classList.add('is-wide');
        menu.removeAttribute('popover');
        setMenuOpen(false);
      } else {
        header.classList.remove('is-wide');
        menu.setAttribute('popover', 'auto');
        if (wasOpen) {
          try {
            menu.showPopover();
          } catch {
            // Ignore if already open or unsupported
          }
        }
      }

      requestAnimationFrame(() => {
        header.classList.remove('is-measuring');
      });
    };

    measure();

    const observer = new ResizeObserver(() => {
      const currentWidth = header.clientWidth;
      if (header.classList.contains('is-wide') || currentWidth > lastHeaderWidth) {
        measure();
      }
      lastHeaderWidth = currentWidth;
    });

    observer.observe(header);
    observer.observe(menu);

    const handleToggle = (event: Event) => {
      const toggleEvent = event as ToggleEvent;
      setMenuOpen(toggleEvent.newState === 'open');
    };
    menu.addEventListener('toggle', handleToggle);

    return () => {
      observer.disconnect();
      menu.removeEventListener('toggle', handleToggle);
    };
  }, []);

  // Close mobile popover on route change
  useEffect(() => {
    const menu = menuRef.current;
    if (!menu || isWide) return;
    if (menu.matches(':popover-open')) {
      try {
        menu.hidePopover();
      } catch {
        // Ignore
      }
    }
  }, [location.pathname, isWide]);

  const handleMeetO2Click = () => {
    const menu = menuRef.current;
    if (menu && menu.matches(':popover-open')) {
      try {
        menu.hidePopover();
      } catch {
        // Ignore
      }
    }
    if (location.pathname === '/') {
      const target = document.getElementById('o2-assistant');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <header
      ref={headerRef}
      className="site-header is-wide sticky top-0 z-40 border-b border-emerald-800/40 bg-[#0b2920]/95 text-white shadow-[0_8px_28px_-10px_rgba(6,44,32,0.45)] backdrop-blur-xl"
    >
      <div
        ref={innerRef}
        className="header-inner mx-auto flex h-[70px] max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8"
      >
        <Link
          to="/"
          className="group flex items-center gap-2.5 rounded-xl py-1 pr-2 text-left transition-opacity hover:opacity-95"
        >
          <svg
            viewBox="0 0 64 54"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="h-9 w-11 shrink-0"
            aria-hidden="true"
          >
            {/* Outer O ring */}
            <circle
              cx="25"
              cy="25"
              r="17"
              stroke="#F0FDF4"
              strokeWidth="7.5"
            />
            {/* Green/Cyan inner breath arc */}
            <path
              d="M14.5 26.5A10.5 10.5 0 0 0 32.5 32.5"
              stroke="#34D399"
              strokeWidth="3.5"
              strokeLinecap="round"
            />
            {/* Cutout halo for interlocking 2 */}
            <path
              d="M31.5 27.5C31.5 21.5 36.2 17.5 42.2 17.5C48.2 17.5 52.5 21.2 52.5 26.5C52.5 31.2 49.2 34.4 42.5 39.2L35.5 44.2H53.5"
              stroke="#0B2920"
              strokeWidth="10.5"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
            {/* Interlocking 2 */}
            <path
              d="M31.5 27.5C31.5 21.5 36.2 17.5 42.2 17.5C48.2 17.5 52.5 21.2 52.5 26.5C52.5 31.2 49.2 34.4 42.5 39.2L35.5 44.2H53.5"
              stroke="#F0FDF4"
              strokeWidth="6.2"
              strokeLinecap="square"
              strokeLinejoin="miter"
            />
          </svg>
          <span className="flex flex-col leading-none">
            <span className="font-display text-lg font-bold tracking-tight text-white">
              O2CITY
            </span>
            <span className="mt-0.5 text-[11px] font-medium tracking-wide text-emerald-200/80">
              Know Your Air. Live Better.
            </span>
          </span>
        </Link>

        <nav className="site-nav flex items-center gap-5" aria-label="Primary">
          <ul
            ref={menuRef}
            id="o2-site-menu"
            className="site-menu rounded-2xl border border-emerald-700/50 bg-[#0d3126] p-2 shadow-xl lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none"
          >
            {NAV_ITEMS.map((item) => {
              const isCurrent = location.pathname === item.to;
              return (
                <li key={item.to}>
                  <Link
                    to={item.to}
                    aria-current={isCurrent ? 'page' : undefined}
                    className={`relative block rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                      isCurrent
                        ? 'bg-gradient-to-r from-emerald-400/20 to-cyan-400/20 font-semibold text-cyan-200 ring-1 ring-emerald-300/45 shadow-sm'
                        : 'text-emerald-100/85 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
            <li>
              <Link
                to="/#o2-assistant"
                onClick={handleMeetO2Click}
                className="inline-flex w-full items-center gap-2 rounded-xl border border-cyan-300/60 bg-gradient-to-r from-emerald-400/30 via-teal-400/25 to-cyan-400/35 px-3.5 py-2 text-sm font-bold text-white shadow-[0_0_18px_rgba(34,211,238,0.45)] ring-1 ring-cyan-300/30 transition-all hover:border-cyan-200 hover:shadow-[0_0_24px_rgba(34,211,238,0.65)] lg:w-auto"
              >
                <span className="relative flex h-2 w-2" aria-hidden="true">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-300 opacity-80 motion-reduce:hidden" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-300" />
                </span>
                <Sparkles className="h-3.5 w-3.5 text-cyan-200" aria-hidden="true" />
                <span>Meet O2 AI</span>
              </Link>
            </li>
          </ul>

          <button
            type="button"
            className="menu-button inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-900/60 px-3 py-2 text-sm font-medium text-emerald-50 shadow-xs transition-colors hover:bg-emerald-800/70"
            popoverTarget="o2-site-menu"
            popoverTargetAction="toggle"
            aria-controls="o2-site-menu"
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Menu className="h-4 w-4" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </nav>
      </div>
    </header>
  );
}
