import { z } from 'zod';
import { CANONICAL_PORT_SLUGS, CanonicalPortSlug } from '@/types/ports';
import type { ParticipationType, SailingExperience } from '@/types/rsvp';

export { CANONICAL_PORT_SLUGS };

export const PARTICIPATION_TYPES: [ParticipationType, ...ParticipationType[]] = [
  'sail_leg',
  'port_visit',
  'both',
];

export const SAILING_EXPERIENCES: [SailingExperience, ...SailingExperience[]] = [
  'ocean_veteran',
  'coastal_sailor',
  'enthusiastic_rookie',
  'land_lover',
];

export const RsvpSubmissionSchema = z.object({
  displayName: z
    .string({ required_error: 'Display name is required' })
    .trim()
    .min(2, { message: 'Display name must be at least 2 characters' })
    .max(60, { message: 'Display name cannot exceed 60 characters' }),
  email: z
    .string({ required_error: 'Email is required' })
    .trim()
    .email({ message: 'Please provide a valid email address' })
    .max(100, { message: 'Email cannot exceed 100 characters' }),
  phone: z
    .string()
    .trim()
    .max(30, { message: 'Phone number cannot exceed 30 characters' })
    .optional()
    .or(z.literal('')),
  participationType: z.enum(PARTICIPATION_TYPES, {
    errorMap: () => ({ message: 'Please select a valid participation type' }),
  }),
  portSlugs: z
    .array(z.enum(CANONICAL_PORT_SLUGS as unknown as [string, ...string[]]), {
      required_error: 'Please select at least one port',
    })
    .min(1, { message: 'Please select at least one port or passage' })
    .transform((val) => val as CanonicalPortSlug[]),
  partySize: z.coerce
    .number({ invalid_type_error: 'Party size must be a number' })
    .int({ message: 'Party size must be a whole number' })
    .min(1, { message: 'Party size must be at least 1 person' })
    .max(8, { message: 'Party size cannot exceed 8 people' }),
  sailingExperience: z
    .enum(SAILING_EXPERIENCES, {
      errorMap: () => ({ message: 'Please select a valid sailing experience level' }),
    })
    .optional(),
  hypeNote: z
    .string()
    .trim()
    .max(280, { message: 'Hype note cannot exceed 280 characters' })
    .optional()
    .or(z.literal('')),
  privateNotes: z
    .string()
    .trim()
    .max(500, { message: 'Private notes cannot exceed 500 characters' })
    .optional()
    .or(z.literal('')),
  website: z
    .string()
    .max(0, { message: 'Spam detected' })
    .optional()
    .or(z.literal('')), // Honeypot field - must be empty
});

export type RsvpSubmissionInput = z.infer<typeof RsvpSubmissionSchema>;

export const PARTICIPATION_LABELS: Record<
  ParticipationType,
  { label: string; short: string; badge: string; description: string }
> = {
  sail_leg: {
    label: 'Sail Leg Crew (Offshore Passage)',
    short: 'Sail Crew',
    badge: 'bg-cyan-500/15 text-cyan-400 border-cyan-500/30',
    description: 'Active watch-standing, offshore passage sailing & blue water navigation.',
  },
  port_visit: {
    label: 'Port Visit Guest (Harbor Rendezvous)',
    short: 'Port Guest',
    badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
    description: 'Meeting at anchor, harbor dinner, coastal day sails & exploring ashore.',
  },
  both: {
    label: 'Flexible (Passage Crew & Port Rendezvous)',
    short: 'Full Passage & Port',
    badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
    description: 'Ready to join for offshore miles or meet in paradise depending on berth openings.',
  },
};

export const EXPERIENCE_LABELS: Record<
  SailingExperience,
  { label: string; badge: string; hint: string }
> = {
  ocean_veteran: {
    label: 'Ocean Veteran (Transits / Offshore)',
    badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
    hint: 'Multi-day passages, night watches, heavy weather experience.',
  },
  coastal_sailor: {
    label: 'Coastal Sailor (Bareboat / Club)',
    badge: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    hint: 'Comfortable trimming, anchoring, helm watch, coastal nav.',
  },
  enthusiastic_rookie: {
    label: 'Enthusiastic Rookie (Fast Learner)',
    badge: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    hint: 'Eager to learn lines, winch work, and life aboard.',
  },
  land_lover: {
    label: 'Land Lover / Sunseeker (Guest Mode)',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    hint: 'Prefers calm coves, cold drinks, swimming, and sundowners.',
  },
};
