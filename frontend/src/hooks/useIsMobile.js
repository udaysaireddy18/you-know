import { useEffect, useState } from 'react';

const QUERY = '(max-width: 720px)';

/** True when the browser viewport is phone-sized. Used to swap the desktop
 *  table for the dedicated touch-first game screen. */
export default function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== 'undefined' && window.matchMedia(QUERY).matches
  ));

  useEffect(() => {
    const query = window.matchMedia(QUERY);
    const onChange = (event) => setIsMobile(event.matches);
    setIsMobile(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return isMobile;
}
