import React, { useEffect, useState } from 'react';

interface ConfettiPiece {
  id: number;
  left: string;
  color: string;
  delay: string;
  duration: string;
  size: string;
  shape: 'square' | 'circle' | 'triangle';
}

export default function Confetti({ active }: { active: boolean }) {
  const [pieces, setPieces] = useState<ConfettiPiece[]>([]);

  useEffect(() => {
    if (!active) {
      setPieces([]);
      return;
    }

    const colors = [
      '#f43f5e', // Rose
      '#3b82f6', // Blue
      '#eab308', // Yellow
      '#10b981', // Green
      '#a855f7', // Purple
      '#f97316', // Orange
      '#ec4899', // Pink
      '#06b6d4', // Cyan
    ];

    const shapes: ('square' | 'circle' | 'triangle')[] = ['square', 'circle', 'triangle'];

    const generated: ConfettiPiece[] = Array.from({ length: 80 }).map((_, i) => {
      const sizeNum = Math.floor(Math.random() * 8) + 6; // 6px to 14px
      const shape = shapes[Math.floor(Math.random() * shapes.length)];
      
      return {
        id: i,
        left: `${Math.random() * 100}%`,
        color: colors[Math.floor(Math.random() * colors.length)],
        delay: `${Math.random() * 1.5}s`,
        duration: `${2.5 + Math.random() * 2}s`,
        size: `${sizeNum}px`,
        shape,
      };
    });

    setPieces(generated);

    // Automatically clear confetti pieces after animations are mostly finished
    const timeout = setTimeout(() => {
      setPieces([]);
    }, 5000);

    return () => clearTimeout(timeout);
  }, [active]);

  if (pieces.length === 0) return null;

  return (
    <div className="fixed inset-0 pointer-events-none z-50 overflow-hidden">
      {pieces.map((piece) => {
        let borderRadius = '0px';
        let clipPath = 'none';

        if (piece.shape === 'circle') {
          borderRadius = '50%';
        } else if (piece.shape === 'triangle') {
          clipPath = 'polygon(50% 0%, 0% 100%, 100% 100%)';
        }

        return (
          <div
            key={piece.id}
            className="absolute top-0 animate-confetti"
            style={{
              left: piece.left,
              backgroundColor: piece.color,
              width: piece.size,
              height: piece.size,
              borderRadius,
              clipPath,
              animationDelay: piece.delay,
              animationDuration: piece.duration,
            }}
          />
        );
      })}
    </div>
  );
}
