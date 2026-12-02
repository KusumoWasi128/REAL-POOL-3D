import React from 'react';
import { BALL_COLORS } from '../../physics/TableConstants';

interface BallBadgeProps {
  id: number;
  size?: 'sm' | 'md';
  dimmed?: boolean;
}

export const BallBadge: React.FC<BallBadgeProps> = ({ id, size = 'sm', dimmed = false }) => {
  const info = BALL_COLORS[id] ?? BALL_COLORS[0];
  const dim = size === 'sm' ? 'w-6 h-6 text-[10px]' : 'w-8 h-8 text-xs';

  return (
    <div
      className={`${dim} relative inline-flex items-center justify-center rounded-full font-bold shadow-md border border-black/40 shrink-0 ${
        dimmed ? 'opacity-30' : ''
      }`}
      style={{
        backgroundColor: info.isStripe ? '#f5f1e6' : info.css,
      }}
      title={info.name}
    >
      {info.isStripe && (
        <span
          className="absolute inset-x-0 h-[52%] rounded-[2px]"
          style={{ backgroundColor: info.css }}
        />
      )}
      {id > 0 && (
        <span className="relative z-10 w-[60%] h-[60%] rounded-full bg-[#faf6eb] text-[#111317] flex items-center justify-center leading-none tabular-nums">
          {id}
        </span>
      )}
    </div>
  );
};
