import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  HOME_PORT_MEMBERS,
  HOME_PORT_PHOTO,
  SHARLA_UNDERWAY_PHOTO,
  displayName,
} from '@/data/home-port-family';

const root = path.resolve(__dirname, '../..');

describe('Home Port family section', () => {
  it('features Kevin, Sharla, Liam and Ashton', () => {
    const names = HOME_PORT_MEMBERS.map((m) => m.name);
    expect(names).toEqual(['Kevin', 'Sharla', 'Liam', 'Ashton']);
  });

  it('falls back to labels when a first name is not set', () => {
    expect(displayName({ id: 'x', name: null, label: 'Deckhand', role: '', aboard: '' })).toBe('Deckhand');
  });

  it('ships both family photo assets and wires the section into the homepage', () => {
    expect(fs.existsSync(path.join(root, 'public', HOME_PORT_PHOTO.src))).toBe(true);
    expect(fs.existsSync(path.join(root, 'public', SHARLA_UNDERWAY_PHOTO.src))).toBe(true);
    const page = fs.readFileSync(path.join(root, 'src/app/page.tsx'), 'utf8');
    expect(page).toContain('<HomePortFamily />');
  });
});
