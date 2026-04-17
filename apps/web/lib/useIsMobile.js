import { useState, useEffect } from 'react';

// Returns true when viewport width < breakpoint (default 768px).
// SSR-safe: defaults to false (desktop) until the client mounts,
// so rendered HTML matches server output and desktop layout is the
// fallback when window is unavailable.
export default function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < breakpoint);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [breakpoint]);
  return isMobile;
}
