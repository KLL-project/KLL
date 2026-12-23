import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/**
 * React owns the public application mount. The current KLL page templates and
 * interaction handlers are being moved into React components incrementally;
 * importing the existing renderer here keeps every approved route working
 * while the React build and Spring API gateway become the active stack.
 */
export default function App() {
  const container = useRef(null);
  const [markup, setMarkup] = useState('');

  useEffect(() => {
    let unmount;
    let cancelled = false;
    import('../scripts/app.js').then(({ mountSite }) => {
      if (cancelled) return;
      unmount = mountSite(container.current, (nextMarkup) => {
        flushSync(() => setMarkup(nextMarkup));
      });
    });
    return () => {
      cancelled = true;
      unmount?.();
    };
  }, []);

  return <div id="app" ref={container} dangerouslySetInnerHTML={{ __html: markup }} />;
}
