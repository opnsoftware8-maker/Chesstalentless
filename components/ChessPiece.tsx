import React from 'react';
import { type PieceCode, pieceNameTh } from '@/lib/chess';

interface ChessPieceProps {
  piece: PieceCode;
  className?: string;
}

/**
 * Die-cut paper-ink Staunton chess piece artwork (game sprites, standard 45x45 geometry).
 * White pieces use warm ivory cardstock with charcoal ink; Black pieces use sumi ink with ivory linework.
 */
export function ChessPiece({ piece, className = 'w-full h-full' }: ChessPieceProps) {
  const isWhite = piece[0] === 'w';
  const fill = isWhite ? '#fffdf7' : '#24211e';
  const stroke = isWhite ? '#221f1c' : '#1b1916';
  const detail = isWhite ? '#221f1c' : '#f2ede2';
  const altFill = isWhite ? '#221f1c' : '#f2ede2';
  const label = pieceNameTh(piece);

  return (
    <svg
      viewBox="0 0 45 45"
      className={className}
      role="img"
      aria-label={label}
      style={{ overflow: 'visible' }}
    >
      {/* Subtle thick-paper cutout rim */}
      <g
        fill="none"
        stroke={isWhite ? '#ede7d9' : '#f6f2e8'}
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={isWhite ? 0.9 : 0.72}
      >
        {renderPieceShape(piece[1], fill, stroke, detail, altFill, isWhite, true)}
      </g>
      <g
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="1.6"
      >
        {renderPieceShape(piece[1], fill, stroke, detail, altFill, isWhite, false)}
      </g>
    </svg>
  );
}

function renderPieceShape(
  kind: string,
  fill: string,
  stroke: string,
  detail: string,
  altFill: string,
  isWhite: boolean,
  silhouetteOnly: boolean
) {
  const s = silhouetteOnly ? undefined : stroke;

  switch (kind) {
    case 'K':
      return (
        <g>
          <path d="M22.5 11.63V6M20 8h5" stroke={silhouetteOnly ? undefined : '#221f1c'} fill="none" strokeWidth="1.8" />
          <path
            d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          <path
            d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          {!silhouetteOnly && (
            <>
              <path d="M11.5 30c5.5-3 15.5-3 21 0" fill="none" stroke={detail} strokeWidth="1.3" />
              <path d="M11.5 33.5c5.5-3 15.5-3 21 0" fill="none" stroke={detail} strokeWidth="1.3" />
              <path d="M11.5 37c5.5-3 15.5-3 21 0" fill="none" stroke={detail} strokeWidth="1.3" />
              <path
                d="M22.5 11.63V6"
                stroke={isWhite ? '#221f1c' : '#221f1c'}
                strokeWidth="2"
                fill="none"
              />
            </>
          )}
        </g>
      );

    case 'Q':
      return (
        <g>
          <path
            d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          <path
            d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          <circle cx="6" cy="12" r="2" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          <circle cx="14" cy="9" r="2" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          <circle cx="22.5" cy="8" r="2" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          <circle cx="31" cy="9" r="2" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          <circle cx="39" cy="12" r="2" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          {!silhouetteOnly && (
            <>
              <path d="M11.5 30c3.5-1 18.5-1 22 0" fill="none" stroke={detail} strokeWidth="1.2" />
              <path d="M12 33.5c6-1 15-1 21 0" fill="none" stroke={detail} strokeWidth="1.2" />
              <path d="M10.5 36.5c7.5-1 16.5-1 24 0" fill="none" stroke={detail} strokeWidth="1.2" />
            </>
          )}
        </g>
      );

    case 'R':
      return (
        <g>
          <path
            d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          <path d="M34 14l-3 3H14l-3-3" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          <path d="M31 17v12.5H14V17" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          <path d="M31 29.5l1.5 2.5h-20l1.5-2.5" fill={silhouetteOnly ? undefined : fill} stroke={s} />
          {!silhouetteOnly && (
            <>
              <path d="M11 14h23" fill="none" stroke={detail} strokeWidth="1.3" />
              <path d="M14 17h17" fill="none" stroke={detail} strokeWidth="1.1" />
              <path d="M14 29.5h17" fill="none" stroke={detail} strokeWidth="1.1" />
              <path d="M12 32h21" fill="none" stroke={detail} strokeWidth="1.1" />
              <path d="M9 36h27" fill="none" stroke={detail} strokeWidth="1.1" />
            </>
          )}
        </g>
      );

    case 'B':
      return (
        <g>
          <path
            d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          <path
            d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          <path
            d="M25 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0z"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          {!silhouetteOnly && (
            <>
              <path
                d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5"
                fill="none"
                stroke={detail}
                strokeWidth="1.4"
              />
            </>
          )}
        </g>
      );

    case 'N':
      return (
        <g>
          <path
            d="M22 10c10.5 1 16.5 8 16 29H15c0-9 10-6.5 8-21"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          <path
            d="M24 18c.38 2.91-5.55 7.37-8 9-3 2-2.82 4.34-5 4-1.042-.94 1.41-3.04 0-3-1 0 .19 1.23-1 2-1 0-4.003 1-4-4 0-2 6-12 6-12s1.89-1.9 2-3.5c-.73-.994-.5-2-.5-3 1-1 3 2.5 3 2.5h2s.78-1.992 2.5-3c1 0 1 3 1 3"
            fill={silhouetteOnly ? undefined : fill}
            stroke={s}
          />
          {!silhouetteOnly && (
            <>
              <path
                d="M9.5 25.5a.5.5 0 1 1-1 0 .5.5 0 1 1 1 0z"
                fill={altFill}
                stroke={altFill}
                strokeWidth="1"
              />
              <path
                d="M14.933 15.75a.5 1.5 30 1 1-.866-.5.5 1.5 30 1 1 .866.5z"
                fill={altFill}
                stroke={altFill}
                strokeWidth="1"
              />
              {!isWhite && (
                <path
                  d="M24.55 10.4l-.45 1.45.5.15c3.15 1 5.65 2.49 7.9 6.75S35.75 29.06 35.25 39l-.05.5h2.25l.05-.5c.5-10.06-.88-16.85-3.25-21.34s-5.79-6.64-9.19-7.16l-.51-.1z"
                  fill="#f2ede2"
                  stroke="none"
                  opacity="0.28"
                />
              )}
            </>
          )}
        </g>
      );

    case 'P':
    default:
      return (
        <path
          d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z"
          fill={silhouetteOnly ? undefined : fill}
          stroke={s}
        />
      );
  }
}
