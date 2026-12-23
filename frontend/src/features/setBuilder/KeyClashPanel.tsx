import React from 'react';
import { KeyBadge } from '../../lib/songnodes';
import type { LibraryTrack } from '../musicLibrary/data';
import type { SlotClash } from './keyClash';

/**
 * The Spares row of a slot that clashes with a neighbour (WQ00169): it names each clash in words and
 * offers up to three library swaps that clash with neither neighbour (SetSlot __spares, DATA-138, DATA-274,
 * INP-245: a spare swaps into the slot on click).
 */
export const KeyClashPanel: React.FC<{ n: number; count: number; clash: SlotClash; swaps: LibraryTrack[]; onSwap: (t: LibraryTrack) => void }> = ({ n, count, clash, swaps, onSwap }) => {
  const parts = [
    ...(clash.prev ? [`slot ${n - 1} (${clash.prev.labels.join(', ')})`] : []),
    ...(clash.next ? [`slot ${n + 1} (${clash.next.labels.join(', ')})`] : []),
  ];
  const sides = [...(n > 1 ? [`slot ${n - 1}`] : []), ...(n < count ? [`slot ${n + 1}`] : [])];
  const label = swaps.length
    ? `Slot ${n} clashes with ${parts.join(' and ')}. Swaps with no clash next to ${sides.join(' and ')}:`
    : `Slot ${n} clashes with ${parts.join(' and ')}. No track in this pool within one energy point sits next to ${sides.join(' and ')} without a clash.`;
  return (
    <li>
      <div className="sn-set-slot__spares" data-clash="">
        <span className="sn-set-slot__spares-label">{label}</span>
        {swaps.map((x) => (
          <button className="sn-set-slot__spare" type="button" key={x.id} aria-label={`Swap in ${x.a} – ${x.t}`} onClick={() => onSwap(x)}>
            <span>{x.a} – {x.t}</span>
            <span className="sn-mono sn-dim">{x.e ?? '–'}</span>
            <KeyBadge value={x.k} />
          </button>
        ))}
      </div>
    </li>
  );
};
