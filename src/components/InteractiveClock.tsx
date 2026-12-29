import React, { useRef, useState, useCallback, useEffect } from 'react';
import { Period } from '../utils/clockMath';
import { sound16Bit } from '../audio/sound16Bit';

interface InteractiveClockProps {
  hour12: number;
  minute: number;
  period: Period;
  onChange: (nextHour12: number, nextMinute: number) => void;
  feedback?: 'idle' | 'correct' | 'wrong';
  isNight?: boolean;
  readOnly?: boolean;
  handsLocked?: boolean;
  showMinuteHelpers?: boolean;
  revealResetKey?: string;
}

type DragTarget = 'hour' | 'minute' | null;

const CENTER = 250;
const VIEWBOX_OFFSET = -28;
const VIEWBOX_SIZE = 556;

function getAngleFromCenter(clientX: number, clientY: number, svgEl: SVGSVGElement): {
  angleDeg: number;
  distance: number;
} {
  const rect = svgEl.getBoundingClientRect();
  const scaleX = VIEWBOX_SIZE / rect.width;
  const scaleY = VIEWBOX_SIZE / rect.height;
  const x = VIEWBOX_OFFSET + (clientX - rect.left) * scaleX - CENTER;
  const y = VIEWBOX_OFFSET + (clientY - rect.top) * scaleY - CENTER;

  // 0 deg = 12 o'clock (0, -1), clockwise positive
  const rad = Math.atan2(x, -y);
  let deg = (rad * 180) / Math.PI;
  if (deg < 0) deg += 360;

  return {
    angleDeg: deg,
    distance: Math.hypot(x, y),
  };
}

export const InteractiveClock: React.FC<InteractiveClockProps> = ({
  hour12,
  minute,
  period,
  onChange,
  feedback = 'idle',
  isNight = false,
  readOnly = false,
  handsLocked = false,
  showMinuteHelpers = true,
  revealResetKey = '',
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<DragTarget>(null);
  const [revealedPmHours, setRevealedPmHours] = useState<Record<number, boolean>>({});
  const latestRef = useRef({ hour12, minute });
  latestRef.current = { hour12, minute };

  useEffect(() => {
    setRevealedPmHours({});
  }, [revealResetKey, period]);

  const toggleRevealHour = useCallback((num: number) => {
    sound16Bit.playButtonClick();
    setRevealedPmHours((prev) => ({
      ...prev,
      [num]: !prev[num],
    }));
  }, []);

  // Realistic analog angles
  const minuteAngle = (minute / 60) * 360;
  const hourAngle = ((hour12 % 12) + minute / 60) * 30;

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number, target: DragTarget) => {
      if (!svgRef.current || !target) return;
      const { angleDeg } = getAngleFromCenter(clientX, clientY, svgRef.current);
      const { hour12: curHour, minute: curMin } = latestRef.current;

      if (target === 'minute') {
        const rawMin = (angleDeg / 360) * 60;
        const snappedMin = (Math.round(rawMin / 5) * 5) % 60;

        if (snappedMin !== curMin) {
          let nextHour = curHour;
          // Wrap hour smoothly when crossing 12 o'clock
          if (curMin >= 50 && snappedMin <= 10) {
            nextHour = curHour === 12 ? 1 : curHour + 1;
          } else if (curMin <= 10 && snappedMin >= 50) {
            nextHour = curHour === 1 ? 12 : curHour - 1;
          }
          sound16Bit.playMinuteTick(snappedMin);
          onChange(nextHour, snappedMin);
        }
      } else if (target === 'hour') {
        const minuteOffsetDeg = (curMin / 60) * 30;
        const rawHourIdx = Math.round((angleDeg - minuteOffsetDeg) / 30);
        const snappedHour = (((rawHourIdx % 12) + 12) % 12) || 12;

        if (snappedHour !== curHour) {
          sound16Bit.playHourTick(snappedHour);
          onChange(snappedHour, curMin);
        }
      }
    },
    [onChange]
  );

  const isDragDisabled = readOnly || handsLocked;

  const startDrag = (target: DragTarget) => (e: React.PointerEvent<SVGElement>) => {
    if (isDragDisabled) return;
    e.stopPropagation();
    e.preventDefault();
    svgRef.current?.setPointerCapture(e.pointerId);
    setDragging(target);
    updateFromPointer(e.clientX, e.clientY, target);
  };

  const handleFacePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if (isDragDisabled || !svgRef.current) return;
    const { angleDeg, distance } = getAngleFromCenter(e.clientX, e.clientY, svgRef.current);

    // Ignore clicks very close to center pivot
    if (distance < 24) return;

    // Compare angular proximity to akrep vs yelkovan
    const diffToHour = Math.min(
      Math.abs(angleDeg - (hourAngle % 360)),
      360 - Math.abs(angleDeg - (hourAngle % 360))
    );
    const diffToMin = Math.min(
      Math.abs(angleDeg - (minuteAngle % 360)),
      360 - Math.abs(angleDeg - (minuteAngle % 360))
    );

    const chosenTarget: DragTarget =
      distance < 118 && diffToHour < diffToMin + 12 ? 'hour' : 'minute';

    svgRef.current.setPointerCapture(e.pointerId);
    setDragging(chosenTarget);
    updateFromPointer(e.clientX, e.clientY, chosenTarget);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging || isDragDisabled) return;
    updateFromPointer(e.clientX, e.clientY, dragging);
  };

  const endDrag = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId);
    }
    setDragging(null);
  };

  const isPM = period === 'OS';
  const bezelColor =
    feedback === 'correct'
      ? '#16A34A'
      : feedback === 'wrong'
        ? '#D97706'
        : isNight
          ? '#334155'
          : isPM
            ? '#1E293B'
            : '#334155';

  const outerRingColor =
    feedback === 'correct'
      ? '#BBF7D0'
      : feedback === 'wrong'
        ? '#FDE68A'
        : isNight
          ? '#64748B'
          : isPM
            ? '#CBD5E1'
            : '#E2E8F0';

  return (
    <div className="relative flex items-center justify-center w-full h-full">
      {/* Green pulsing halo when answer is correct */}
      {feedback === 'correct' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-full border-8 border-emerald-500/70 animate-success-ring"
        />
      )}

      <svg
        ref={svgRef}
        viewBox={`${VIEWBOX_OFFSET} ${VIEWBOX_OFFSET} ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
        onPointerDown={handleFacePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`w-full h-full max-w-full max-h-full touch-none select-none drop-shadow-[0_18px_42px_rgba(15,23,42,0.14)] ${
          readOnly
            ? 'pointer-events-none'
            : handsLocked
              ? 'cursor-default'
              : 'cursor-pointer'
        }`}
        role="img"
        aria-label={`Analog saat: ${hour12} ve ${minute} dakika`}
      >
        <defs>
          <radialGradient id="dialSurface" cx="50%" cy="42%" r="60%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="85%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#F1F5F9" />
          </radialGradient>
          <linearGradient id="akrepGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#B91C1C" />
            <stop offset="100%" stopColor="#EF4444" />
          </linearGradient>
          <linearGradient id="yelkovanGrad" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#1D4ED8" />
            <stop offset="100%" stopColor="#3B82F6" />
          </linearGradient>
        </defs>

        {/* Outer Bezel */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={228}
          fill={bezelColor}
          className="transition-colors duration-200"
        />
        <circle
          cx={CENTER}
          cy={CENTER}
          r={219}
          fill={outerRingColor}
          className="transition-colors duration-200"
        />

        {/* Main White Dial */}
        <circle cx={CENTER} cy={CENTER} r={212} fill="url(#dialSurface)" />

        {/* Subtle inner quarter ring guide */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={154}
          fill="none"
          stroke={feedback === 'correct' ? '#86EFAC' : '#E2E8F0'}
          strokeWidth={1.5}
          strokeDasharray="4 6"
        />

        {/* 60 Tick Marks along inner bezel border */}
        {Array.from({ length: 60 }).map((_, idx) => {
          const isFiveStep = idx % 5 === 0;
          const isQuarter = idx % 15 === 0;
          const angleRad = ((idx * 6 - 90) * Math.PI) / 180;
          const outerR = 208;
          const innerR = isQuarter ? 193 : isFiveStep ? 196 : 202;
          const x1 = CENTER + Math.cos(angleRad) * innerR;
          const y1 = CENTER + Math.sin(angleRad) * innerR;
          const x2 = CENTER + Math.cos(angleRad) * outerR;
          const y2 = CENTER + Math.sin(angleRad) * outerR;

          return (
            <line
              key={idx}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={
                isQuarter ? '#1D4ED8' : isFiveStep ? '#334155' : '#CBD5E1'
              }
              strokeWidth={isQuarter ? 3.8 : isFiveStep ? 2.6 : 1.3}
              strokeLinecap="round"
            />
          );
        })}

        {/* Minute Helper Numbers OUTSIDE the clock dial/bezel (00, 05, 10 ... 55) */}
        {showMinuteHelpers &&
          Array.from({ length: 12 }).map((_, idx) => {
            const minVal = idx * 5;
            const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
            const r = 250;
            const x = CENTER + Math.cos(angleRad) * r;
            const y = CENTER + Math.sin(angleRad) * r;
            const isSelectedMin = minute === minVal;

            return (
              <g key={`min-${minVal}`}>
                {isSelectedMin && !readOnly && (
                  <circle
                    cx={x}
                    cy={y}
                    r={14.5}
                    fill={isNight ? '#1E3A8A' : '#DBEAFE'}
                    stroke={isNight ? '#60A5FA' : '#2563EB'}
                    strokeWidth={1.6}
                  />
                )}
                <text
                  x={x}
                  y={y}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={
                    isNight
                      ? isSelectedMin
                        ? '#BFDBFE'
                        : '#93C5FD'
                      : isSelectedMin
                        ? '#1D4ED8'
                        : '#2563EB'
                  }
                  fontSize={isSelectedMin ? '15.5' : '14'}
                  fontWeight="800"
                  className="font-mono-clock pointer-events-none"
                >
                  {String(minVal).padStart(2, '0')}
                </text>
              </g>
            );
          })}

        {/* Hour Numerals 1..12 right along the dial border */}
        {Array.from({ length: 12 }).map((_, idx) => {
          const num = idx === 0 ? 12 : idx;
          const pmNum = idx === 0 ? 12 : idx + 12;
          const angleRad = ((idx * 30 - 90) * Math.PI) / 180;
          const r = 172;
          const x = CENTER + Math.cos(angleRad) * r;
          const y = CENTER + Math.sin(angleRad) * r;
          const pmR = 136;
          const pmX = CENTER + Math.cos(angleRad) * pmR;
          const pmY = CENTER + Math.sin(angleRad) * pmR;
          const isCurrentHour = hour12 === num;
          const isRevealed = isPM && !readOnly && Boolean(revealedPmHours[num]);

          const circleFill = isCurrentHour
            ? '#FEE2E2'
            : isRevealed
              ? '#E0E7FF'
              : isPM
                ? 'rgba(241, 245, 249, 0.85)'
                : 'transparent';

          const circleStroke = isCurrentHour
            ? '#EF4444'
            : isRevealed
              ? '#4F46E5'
              : isPM
                ? '#CBD5E1'
                : 'transparent';

          return (
            <g key={`hr-${num}`}>
              {!readOnly && (isCurrentHour || isPM) && (
                <circle
                  cx={x}
                  cy={y}
                  r={21}
                  fill={circleFill}
                  stroke={circleStroke}
                  strokeWidth={isCurrentHour || isRevealed ? 1.6 : 1.2}
                  className={isPM ? 'cursor-pointer transition-colors' : 'pointer-events-none'}
                  role={isPM ? 'button' : undefined}
                  tabIndex={isPM ? 0 : undefined}
                  aria-label={
                    isPM
                      ? `Saat ${num}: öğleden sonraki karşılığını ${isRevealed ? 'gizle' : 'göster'}`
                      : undefined
                  }
                  onPointerDown={
                    isPM
                      ? (e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          toggleRevealHour(num);
                        }
                      : undefined
                  }
                  onKeyDown={
                    isPM
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.stopPropagation();
                            e.preventDefault();
                            toggleRevealHour(num);
                          }
                        }
                      : undefined
                  }
                />
              )}
              <text
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="central"
                fill={isCurrentHour ? '#B91C1C' : '#0F172A'}
                fontSize="29"
                fontWeight="800"
                className="font-display pointer-events-none"
              >
                {num}
              </text>

              {isRevealed && (
                <g className="pointer-events-none">
                  <circle
                    cx={pmX}
                    cy={pmY}
                    r={14}
                    fill="#E0E7FF"
                    stroke="#4F46E5"
                    strokeWidth={1.5}
                  />
                  <text
                    x={pmX}
                    y={pmY}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#312E81"
                    fontSize="14.5"
                    fontWeight="800"
                    className="font-mono-clock"
                  >
                    {pmNum}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* YELKOVAN (Minute Hand — Blue, Rounded with same handle) */}
        <g
          transform={`rotate(${minuteAngle} ${CENTER} ${CENTER})`}
          onPointerDown={startDrag('minute')}
          className={isDragDisabled ? '' : 'cursor-grab active:cursor-grabbing'}
        >
          {/* Focused invisible hit area so hour circles remain easy to tap */}
          <line
            x1={CENTER}
            y1={CENTER + 24}
            x2={CENTER}
            y2={CENTER - 190}
            stroke="transparent"
            strokeWidth={26}
            strokeLinecap="round"
          />
          {/* Hand shadow */}
          <line
            x1={CENTER}
            y1={CENTER + 24}
            x2={CENTER}
            y2={CENTER - 180}
            stroke="rgba(15,23,42,0.16)"
            strokeWidth={11}
            strokeLinecap="round"
            transform="translate(2, 3)"
          />
          {/* Main shaft — solid vivid blue so it renders reliably at every angle */}
          <line
            x1={CENTER}
            y1={CENTER + 24}
            x2={CENTER}
            y2={CENTER - 180}
            stroke="#1D4ED8"
            strokeWidth={11.5}
            strokeLinecap="round"
          />
          <line
            x1={CENTER}
            y1={CENTER + 22}
            x2={CENTER}
            y2={CENTER - 178}
            stroke="#2563EB"
            strokeWidth={8.5}
            strokeLinecap="round"
          />
          {/* Tactile drag handle near tip */}
          {!isDragDisabled && (
            <circle
              cx={CENTER}
              cy={CENTER - 164}
              r={dragging === 'minute' ? 16 : 13}
              fill="#FFFFFF"
              stroke="#2563EB"
              strokeWidth={4.5}
            />
          )}
        </g>

        {/* AKREP (Hour Hand — Vivid Red with Pointed Tip) */}
        <g
          transform={`rotate(${hourAngle} ${CENTER} ${CENTER})`}
          onPointerDown={startDrag('hour')}
          className={isDragDisabled ? '' : 'cursor-grab active:cursor-grabbing'}
        >
          {/* Generous invisible hit area */}
          <line
            x1={CENTER}
            y1={CENTER + 20}
            x2={CENTER}
            y2={CENTER - 126}
            stroke="transparent"
            strokeWidth={40}
            strokeLinecap="round"
          />
          {/* Pointed arrow shadow */}
          <path
            d={`M ${CENTER - 7} ${CENTER + 18} L ${CENTER + 7} ${CENTER + 18} L ${CENTER + 6} ${CENTER - 84} L ${CENTER + 13} ${CENTER - 84} L ${CENTER} ${CENTER - 122} L ${CENTER - 13} ${CENTER - 84} L ${CENTER - 6} ${CENTER - 84} Z`}
            fill="rgba(15,23,42,0.18)"
            transform="translate(2, 3)"
          />
          {/* Pointed Red Arrow Body */}
          <path
            d={`M ${CENTER - 7} ${CENTER + 18} L ${CENTER + 7} ${CENTER + 18} L ${CENTER + 6} ${CENTER - 84} L ${CENTER + 13} ${CENTER - 84} L ${CENTER} ${CENTER - 122} L ${CENTER - 13} ${CENTER - 84} L ${CENTER - 6} ${CENTER - 84} Z`}
            fill="url(#akrepGrad)"
            stroke="#991B1B"
            strokeWidth={1.2}
            strokeLinejoin="round"
          />
          {/* Subtle grip dot along shaft so pointed tip remains sharp */}
          {!isDragDisabled && (
            <circle
              cx={CENTER}
              cy={CENTER - 58}
              r={dragging === 'hour' ? 7.5 : 5.5}
              fill="#FFFFFF"
              stroke="#B91C1C"
              strokeWidth={2}
            />
          )}
        </g>

        {/* Center Pivot Cap */}
        <circle cx={CENTER} cy={CENTER} r={14} fill="#0F172A" />
        <circle cx={CENTER} cy={CENTER} r={6} fill="#F8FAFC" />
      </svg>
    </div>
  );
};
