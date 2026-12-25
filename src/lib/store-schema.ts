import { z } from 'zod';
import { CANONICAL_PORT_SLUGS, type CanonicalPortSlug } from '@/types/ports';
import {
  CUSTOM_TEE_MOTIFS,
  getStoreProductBySlug,
  sanitizePlainText,
} from '@/data/store-products';
import type { CustomTeeMotifId, StoreHandoffMethod, StoreSize } from '@/types/store';

const PORT_SLUG_ENUM = CANONICAL_PORT_SLUGS as readonly [CanonicalPortSlug, ...CanonicalPortSlug[]];
const MOTIF_IDS = CUSTOM_TEE_MOTIFS.map((m) => m.id) as [CustomTeeMotifId, ...CustomTeeMotifId[]];
const STORE_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'ONE_SIZE'] as const satisfies readonly StoreSize[];
const HANDOFF_METHODS = ['santa_barbara', 'milestone_port', 'ship_home'] as const satisfies readonly StoreHandoffMethod[];

export const CustomTeeConfigSchema = z.object({
  colorwayId: z.string().trim().min(1).max(40),
  motifId: z.enum(MOTIF_IDS),
  crewHandle: z
    .string()
    .max(40)
    .transform((v) => sanitizePlainText(v, 28)),
  milestoneSlug: z.enum(PORT_SLUG_ENUM),
  customLine: z
    .string()
    .max(50)
    .transform((v) => sanitizePlainText(v, 36)),
});

export const StoreOrderLineSchema = z
  .object({
    itemSlug: z.string().trim().min(2).max(64),
    size: z.enum(STORE_SIZES),
    colorwayId: z.string().trim().min(1).max(40),
    quantity: z.number().int().min(1, 'Quantity must be at least 1').max(20, 'Max 20 per line item'),
    customTee: CustomTeeConfigSchema.optional(),
  })
  .superRefine((line, ctx) => {
    const product = getStoreProductBySlug(line.itemSlug);
    if (!product) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['itemSlug'],
        message: `Unknown store item: ${line.itemSlug}`,
      });
      return;
    }

    if (!product.sizes.includes(line.size)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['size'],
        message: `Size ${line.size} is not available for ${product.shortTitle}`,
      });
    }

    if (!product.colorways.some((c) => c.id === line.colorwayId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['colorwayId'],
        message: `Colorway ${line.colorwayId} is not available for ${product.shortTitle}`,
      });
    }
  });

export const StoreOrderSubmissionSchema = z
  .object({
    displayName: z
      .string()
      .transform((v) => sanitizePlainText(v, 60))
      .pipe(
        z
          .string()
          .min(2, 'Please enter your name or crew handle (at least 2 characters)')
          .max(60, 'Name must be 60 characters or fewer')
      ),
    email: z
      .string()
      .trim()
      .email('Please enter a valid email so Jeff & Kevin can coordinate Batch 01 handoff')
      .max(120, 'Email must be 120 characters or fewer'),
    handoffMethod: z.enum(HANDOFF_METHODS),
    handoffPortSlug: z.enum(PORT_SLUG_ENUM).nullable().optional(),
    crewNote: z
      .string()
      .max(300)
      .optional()
      .transform((v) => (v ? sanitizePlainText(v, 240) : undefined)),
    shippingNotes: z
      .string()
      .max(360)
      .optional()
      .transform((v) => (v ? sanitizePlainText(v, 300) : undefined)),
    items: z
      .array(StoreOrderLineSchema)
      .min(1, 'Pack at least one item in your Sea Bag before reserving')
      .max(20, 'Please keep a single reservation to 20 line items or fewer'),
    website: z.string().max(120).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.handoffMethod === 'milestone_port' && !data.handoffPortSlug) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['handoffPortSlug'],
        message: 'Choose which Milestone Port you want us to bring your gear to',
      });
    }
  });

export const StoreVoteSchema = z
  .object({
    itemSlug: z.string().trim().min(2).max(64),
    voterKey: z
      .string()
      .trim()
      .min(4, 'Invalid voter token')
      .max(64, 'Invalid voter token')
      .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid voter token format'),
    action: z.enum(['upvote', 'remove']),
  })
  .superRefine((data, ctx) => {
    if (!getStoreProductBySlug(data.itemSlug)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['itemSlug'],
        message: `Unknown store item: ${data.itemSlug}`,
      });
    }
  });

export type ValidatedStoreOrderSubmission = z.infer<typeof StoreOrderSubmissionSchema>;
export type ValidatedStoreVote = z.infer<typeof StoreVoteSchema>;
