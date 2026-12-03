import React from 'react';
import { ConceptVisualKind } from '../types/abi';

export function pickVisualKind(text: string, index: number): ConceptVisualKind {
  const lower = text.toLowerCase();
  if (/\b(cycle|loop|repeat|sleep|pruning|spaced|review|stage)\b/.test(lower)) return 'cycle';
  if (/\b(compare|contrast|versus|balance|load|extraneous|germane|vs)\b/.test(lower)) return 'balance';
  if (/\b(step|process|pathway|cause|result|leads|flow|then)\b/.test(lower)) return 'flow';
  if (/\b(layer|structure|memory|schema|level|system|module)\b/.test(lower)) return 'layers';
  const order: ConceptVisualKind[] = ['flow', 'layers', 'balance', 'cycle', 'anchor'];
  return order[index % order.length];
}

interface ConceptVisualSvgProps {
  kind: ConceptVisualKind;
  size?: number;
}

/** Calm low-glare Dual Coding SVG schematics (Paivio 1991; Sweller 1988) */
export const ConceptVisualSvg: React.FC<ConceptVisualSvgProps> = ({ kind, size = 56 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      <rect width="64" height="64" rx="14" fill="#F0FDFA" stroke="#CCFBF1" strokeWidth="1.5" />

      {kind === 'flow' && (
        <>
          <rect x="9" y="24" width="14" height="16" rx="5" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.8" />
          <path d="M25 32H37" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M33 28L38 32L33 36" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="41" y="21" width="14" height="22" rx="5" fill="#0F766E" />
          <circle cx="48" cy="32" r="3" fill="#FFFFFF" />
        </>
      )}

      {kind === 'cycle' && (
        <>
          <path
            d="M21 22A15 15 0 0 1 46 25"
            stroke="#0F766E"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d="M43 19L47 26L40 26" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <path
            d="M43 42A15 15 0 0 1 18 39"
            stroke="#115E59"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d="M21 45L17 38L24 38" stroke="#115E59" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="5" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.8" />
        </>
      )}

      {kind === 'balance' && (
        <>
          <path d="M32 16V48" stroke="#0F766E" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M16 24H48" stroke="#0F766E" strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="18" cy="34" r="6" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.8" />
          <circle cx="46" cy="34" r="6" fill="#0F766E" />
          <path d="M24 48H40" stroke="#0F766E" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}

      {kind === 'layers' && (
        <>
          <rect x="14" y="15" width="36" height="9" rx="4.5" fill="#0F766E" />
          <rect x="14" y="28" width="36" height="9" rx="4.5" fill="#99F6E4" stroke="#0F766E" strokeWidth="1.5" />
          <rect x="14" y="41" width="36" height="9" rx="4.5" fill="#CCFBF1" stroke="#0F766E" strokeWidth="1.5" />
        </>
      )}

      {kind === 'anchor' && (
        <>
          <circle cx="32" cy="24" r="9" fill="#CCFBF1" stroke="#0F766E" strokeWidth="2" />
          <circle cx="32" cy="24" r="3.5" fill="#0F766E" />
          <path d="M32 33V48" stroke="#0F766E" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M21 42C24 47 28 49 32 49C36 49 40 47 43 42" stroke="#0F766E" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
};
