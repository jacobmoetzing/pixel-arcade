import { useEffect, useRef } from 'react';
import { COVER_H, COVER_W, COVERS } from '../games/covers.js';

/** A game's pixel cover art, drawn once onto a tiny canvas and scaled up. */
export default function Cover({ id, className = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (ctx && COVERS[id]) COVERS[id](ctx);
  }, [id]);
  return <canvas ref={ref} className={`cover ${className}`} width={COVER_W} height={COVER_H} aria-hidden="true" />;
}
