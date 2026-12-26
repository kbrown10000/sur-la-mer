'use client';

import { useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import type { CanonicalPort } from '@/types/ports';
import AnchorageCard from './AnchorageCard';
import { Globe } from 'lucide-react';

const PortCoveExplorer = dynamic(() => import('./PortCoveExplorer'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[360px] w-full items-center justify-center rounded-2xl border border-[#D4D7C5] bg-[#E3F0F0]/70">
      <div className="flex items-center gap-2 rounded-full border border-[#B08B4B] bg-[#09384E] px-4 py-2 font-mono text-xs text-[#FAFBF4]">
        <Globe className="h-4 w-4 animate-spin text-[#E5CC8F]" />
        <span>Preparing 3D Satellite Cove Viewer&hellip;</span>
      </div>
    </div>
  ),
});

interface PortAnchoragesSectionProps {
  port: CanonicalPort;
}

export default function PortAnchoragesSection({ port }: PortAnchoragesSectionProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const explorerRef = useRef<HTMLDivElement | null>(null);

  const handleInspectFromCard = (idx: number) => {
    setSelectedIdx(idx);
    explorerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <div className="space-y-6">
      <div ref={explorerRef} className="scroll-mt-36">
        <PortCoveExplorer
          port={port}
          selectedIndex={selectedIdx}
          onSelectAnchorage={setSelectedIdx}
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {port.anchorages.map((anchorage, idx) => (
          <AnchorageCard
            key={anchorage.name}
            anchorage={anchorage}
            index={idx}
            portSlug={port.slug}
            isSelected={selectedIdx === idx}
            onInspectIn3D={() => handleInspectFromCard(idx)}
          />
        ))}
      </div>
    </div>
  );
}
