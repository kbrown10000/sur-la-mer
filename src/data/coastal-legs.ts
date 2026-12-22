import { CoastalLegGuide } from '@/types/ports';
import { LEG_1_GUIDE } from './leg-1-anchorages';
import { LEG_2_GUIDE } from './leg-2-anchorages';
import { LEG_3_GUIDE } from './leg-3-anchorages';
import { LEG_4_GUIDE } from './leg-4-anchorages';
import { LEG_5_GUIDE } from './leg-5-anchorages';
import { LEG_6_GUIDE } from './leg-6-anchorages';
import { LEG_7_GUIDE } from './leg-7-anchorages';
import { LEG_8_GUIDE } from './leg-8-anchorages';
import { LEG_9_GUIDE } from './leg-9-anchorages';
import { LEG_10_GUIDE } from './leg-10-anchorages';
import { LEG_11_GUIDE } from './leg-11-anchorages';

export const COASTAL_LEG_GUIDES: CoastalLegGuide[] = [
  LEG_1_GUIDE,
  LEG_2_GUIDE,
  LEG_3_GUIDE,
  LEG_4_GUIDE,
  LEG_5_GUIDE,
  LEG_6_GUIDE,
  LEG_7_GUIDE,
  LEG_8_GUIDE,
  LEG_9_GUIDE,
  LEG_10_GUIDE,
  LEG_11_GUIDE,
];

export const COASTAL_LEG_GUIDE_MAP: Record<CoastalLegGuide['id'], CoastalLegGuide> = {
  'leg-1': LEG_1_GUIDE,
  'leg-2': LEG_2_GUIDE,
  'leg-3': LEG_3_GUIDE,
  'leg-4': LEG_4_GUIDE,
  'leg-5': LEG_5_GUIDE,
  'leg-6': LEG_6_GUIDE,
  'leg-7': LEG_7_GUIDE,
  'leg-8': LEG_8_GUIDE,
  'leg-9': LEG_9_GUIDE,
  'leg-10': LEG_10_GUIDE,
  'leg-11': LEG_11_GUIDE,
};
