import { useEffect, useState } from 'react';

const MOBILE_QUERY = '(max-width: 767px)';
const TABLET_QUERY = '(min-width: 768px) and (max-width: 1199px)';
const DESKTOP_QUERY = '(min-width: 1200px)';

function getMatches(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia(query).matches;
}

export function useBreakpoint() {
  const [isMobile, setIsMobile] = useState(() => getMatches(MOBILE_QUERY));
  const [isTablet, setIsTablet] = useState(() => getMatches(TABLET_QUERY));
  const [isDesktop, setIsDesktop] = useState(() => getMatches(DESKTOP_QUERY));

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mobile = window.matchMedia(MOBILE_QUERY);
    const tablet = window.matchMedia(TABLET_QUERY);
    const desktop = window.matchMedia(DESKTOP_QUERY);

    const update = () => {
      setIsMobile(mobile.matches);
      setIsTablet(tablet.matches);
      setIsDesktop(desktop.matches);
    };

    update();
    mobile.addEventListener('change', update);
    tablet.addEventListener('change', update);
    desktop.addEventListener('change', update);

    return () => {
      mobile.removeEventListener('change', update);
      tablet.removeEventListener('change', update);
      desktop.removeEventListener('change', update);
    };
  }, []);

  return { isMobile, isTablet, isDesktop };
}
