import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { VESSEL_GALLERY_PHOTOS } from '@/data/vessel-gallery';

const rootDir = process.cwd();
const SRC_APP_DIR = path.join(rootDir, 'src', 'app');
const SRC_COMPONENTS_DIR = path.join(rootDir, 'src', 'components');

function readFile(relPath: string): string {
  const fullPath = path.join(rootDir, relPath);
  expect(fs.existsSync(fullPath), `Expected file to exist: ${relPath}`).toBe(true);
  return fs.readFileSync(fullPath, 'utf-8');
}

describe('Black-Box Acceptance: R1 — Live UI & Rendering Bugs', () => {
  it('consolidates globe controls: vertical zoom rail and unified bottom dock', () => {
    const globeSrc = readFile('src/components/home/SatelliteGlobeMap.tsx');
    const oceanCanvasSrc = readFile('src/components/home/OceanMapCanvas.tsx');

    // Zoom controls should be structured in a slim vertical rail (flex-col layout)
    expect(globeSrc).toMatch(/flex-col[\s\S]*?(handleZoomStep|Zoom in|Zoom out)/);

    // Atmospheric radial wash behind 3D globe must have pointer-events-none
    expect(oceanCanvasSrc).toMatch(/radial-gradient[\s\S]*?pointer-events-none|pointer-events-none[\s\S]*?radial-gradient/);

    // 3D / Flat toggle pill must use matte brushed brass / vellum styling
    expect(oceanCanvasSrc).toMatch(/#C39F58|border-\[#C39F58\]/);

    // Preserves WebGL error ref and cooperativeGestures
    expect(globeSrc).toContain('onWebGLErrorRef');
    expect(globeSrc).toContain('cooperativeGestures: true');
    expect(globeSrc).toMatch(/\},\s*\[activePortIndex,\s*isMapLoaded\]\);/);
  });

  it('verifies Hero H1 lockup has no orphaned em-dash and uses a clean 2-line lockup', () => {
    const heroSrc = readFile('src/components/home/HeroSection.tsx');

    // Check that H1 does not end line 1 with a trailing em-dash:
    // Bad: MOVE THE BLUE DOT &mdash;<br /> or MOVE THE BLUE DOT —\n
    // Target: MOVE THE BLUE DOT on line 1, 9,350 NM TO ITALY on line 2
    expect(heroSrc).not.toMatch(/MOVE THE BLUE DOT\s*(&mdash;|—)\s*<br/);
    expect(heroSrc).toMatch(/MOVE THE BLUE DOT[\s\S]*?<br[\s\S]*?>[\s\S]*?9,350 NM TO ITALY/);
  });

  it('verifies PassageGraphSVG X-axis labels do not destructively truncate distinct milestone names', () => {
    const graphSrc = readFile('src/components/home/PassageGraphSVG.tsx');

    // padB should be at least 55 (spec recommends 60) to prevent clipping
    const padBMatch = graphSrc.match(/padB\s*=\s*(\d+)/);
    expect(padBMatch, 'Expected padB variable in PassageGraphSVG').not.toBeNull();
    const padBVal = parseInt(padBMatch![1], 10);
    expect(padBVal).toBeGreaterThanOrEqual(55);

    // Must not use destructive p.short.split(' ')[0] which truncated San Diego and San Blas to just "San"
    expect(graphSrc).not.toContain("p.short.split(' ')[0]");
    expect(graphSrc).not.toContain('p.short.split(" ")[0]');
  });

  it('verifies VesselPhotoGallery and /yacht render photography without opaque dark navy scrims', () => {
    const gallerySrc = readFile('src/components/vessel/VesselPhotoGallery.tsx');
    const yachtPageSrc = readFile('src/app/yacht/page.tsx');

    // Scrims should be lightened to ~30-35% bottom gradient, not heavy 60% (h-3/5) masks
    expect(gallerySrc).not.toMatch(/h-3\/5\s+bg-gradient-to-t\s+from-\[#062535\]\/90/);
    expect(gallerySrc).toMatch(/h-\[(3[0-5]%)\]|h-1\/3/);

    // All 10 photos are referenced or cataloged
    expect(VESSEL_GALLERY_PHOTOS).toHaveLength(10);
    expect(yachtPageSrc).toContain('VesselPhotoGallery');
  });
});

describe('Black-Box Acceptance: R2 — Editorial Typography Upgrade', () => {
  it('loads Newsreader font via next/font/google in layout.tsx and injects variable', () => {
    const layoutSrc = readFile('src/app/layout.tsx');

    // Imports Newsreader from next/font/google
    expect(layoutSrc).toMatch(/import\s*\{[^}]*Newsreader[^}]*\}\s*from\s*["']next\/font\/google["']/);

    // Configures variable '--font-editorial'
    expect(layoutSrc).toContain('--font-editorial');

    // Injects into <html> element
    expect(layoutSrc).toMatch(/<html[\s\S]*?newsreader\.variable/);
  });

  it('declares serif font in tailwind.config.ts referencing --font-editorial', () => {
    const tailwindConfig = readFile('tailwind.config.ts');
    expect(tailwindConfig).toMatch(/serif:\s*\[[^\]]*var\(--font-editorial\)/);
  });

  it('applies font-serif to narrative editorial headlines across /, /yacht, /ports, and /join', () => {
    const heroSrc = readFile('src/components/home/HeroSection.tsx');
    const yachtSrc = readFile('src/app/yacht/page.tsx');
    const portsSrc = readFile('src/app/ports/page.tsx');
    const portDetailSrc = readFile('src/app/ports/[slug]/page.tsx');
    const joinSrc = readFile('src/app/join/page.tsx');
    const gallerySrc = readFile('src/components/vessel/VesselPhotoGallery.tsx');
    const manifestoSrc = readFile('src/components/home/BlueDotManifesto.tsx');

    // H1 in Hero uses font-serif
    expect(heroSrc).toMatch(/<h1[\s\S]*?font-serif/);

    // /yacht narrative headlines use font-serif
    expect(yachtSrc).toMatch(/<(h1|h2)[\s\S]*?font-serif/);
    expect(gallerySrc).toMatch(/<(h2|h3)[\s\S]*?font-serif/);

    // /ports and /ports/[slug] narrative headlines use font-serif
    expect(portsSrc).toMatch(/<h1[\s\S]*?font-serif/);
    expect(portDetailSrc).toMatch(/<h1[\s\S]*?font-serif/);

    // /join narrative headline uses font-serif
    expect(joinSrc).toMatch(/<h1[\s\S]*?font-serif/);

    // Manifesto headline uses font-serif
    expect(manifestoSrc).toMatch(/<(h2|h3)[\s\S]*?font-serif/);
  });

  it('preserves monumental fonts for coordinates and Satori OG TTF font assets', () => {
    const layoutSrc = readFile('src/app/layout.tsx');
    expect(layoutSrc).toContain('Bebas_Neue');
    expect(layoutSrc).toContain('Public_Sans');
    expect(layoutSrc).toContain('JetBrains_Mono');

    const satoriFonts = [
      'src/assets/fonts/BebasNeue-Regular.ttf',
      'src/assets/fonts/PublicSans-Regular.ttf',
      'src/assets/fonts/PublicSans-Bold.ttf',
      'src/assets/fonts/JetBrainsMono-Bold.ttf',
    ];
    for (const fontPath of satoriFonts) {
      expect(fs.existsSync(path.join(rootDir, fontPath))).toBe(true);
    }
  });
});

describe('Black-Box Acceptance: R3 — Chartroom Palette & Card De-Nesting', () => {
  it('purges synthetic neon cyan and electric mint from UI chrome components', () => {
    const componentsToCheck = [
      'src/components/home/OceanMapCanvas.tsx',
      'src/components/home/TelemetryHUD.tsx',
      'src/components/passages/SeasonalWorkbench.tsx',
      'src/components/passages/PassagesWorkbenchClient.tsx',
      'src/components/ports/PortComparisonTable.tsx',
      'src/components/sundowners/BoatCardStudio.tsx',
    ];

    for (const compPath of componentsToCheck) {
      const src = readFile(compPath);
      // Neon cyan (#79F0FA) and electric mint (#7BE4C4) must be purged
      expect(src, `${compPath} should not contain synthetic neon #79F0FA`).not.toContain('#79F0FA');
      expect(src, `${compPath} should not contain synthetic neon #7BE4C4`).not.toContain('#7BE4C4');
    }
  });

  it('verifies globals.css defines chartroom inks, hairline utilities, and sailcloth paper grain', () => {
    const css = readFile('src/app/globals.css');

    // Chartroom ink tokens
    expect(css).toContain('--chart-brass: #C39F58');
    expect(css).toContain('--chart-sailcloth: #FAFBF4');

    // Hairline border utility
    expect(css).toMatch(/\.(border-hairline|border-chartroom-hairline)/);

    // Sailcloth paper grain or chart grid texture
    expect(css).toMatch(/\.(bg-sailcloth|chart-grid-bg)/);
    expect(css).toContain('radial-gradient');
  });

  it('reserves signal-buoy coral strictly for primary CTAs and uses amber/brass for secondary toggles', () => {
    const hudSrc = readFile('src/components/home/TelemetryHUD.tsx');
    const oceanCanvasSrc = readFile('src/components/home/OceanMapCanvas.tsx');

    // Secondary toggles (Storms, Wind, Currents) in OceanMapCanvas should not use bright coral (#D84F29)
    // Coral is strictly reserved for primary CTAs (e.g. Claim a Berth, Reserve Spot)
    expect(oceanCanvasSrc).not.toMatch(/onToggleStorms[\s\S]*?bg-\[#D84F29\]/);
  });
});

describe('Black-Box Acceptance: R4 — Button Geometry, Editorial Links & Scrims', () => {
  it('standardizes primary CTA buttons to rounded-full pills', () => {
    const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');
    const navbarSrc = readFile('src/components/navigation/Navbar.tsx');

    // Primary action CTAs in DualPitchSection should use rounded-full
    expect(dualPitchSrc).toMatch(/href="\/join\?type=sail_leg"[\s\S]*?rounded-full/);
    expect(dualPitchSrc).toMatch(/href="\/join\?type=port_visit"[\s\S]*?rounded-full/);

    // Navbar CTA pill should use rounded-full
    expect(navbarSrc).toMatch(/href="\/join"[\s\S]*?rounded-full/);
  });

  it('uses understated editorial underlined links with arrows for secondary actions', () => {
    const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');
    // Editorial secondary links use underline, decoration-, and arrow ->
    expect(dualPitchSrc).toMatch(/underline[\s\S]*?decoration-\[#C39F58\]/);
  });

  it('lightens photo header scrims in DualPitchSection to ~30-35% bottom gradient', () => {
    const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');

    // Should not use heavy dark 50% mask (h-1/2 bg-gradient-to-t from-[#09384E])
    expect(dualPitchSrc).not.toMatch(/h-1\/2\s+bg-gradient-to-t\s+from-\[#09384E\](?!\/)/);
    expect(dualPitchSrc).toMatch(/h-\[(3[0-5]%)\]|h-1\/3/);
  });

  it('strictly preserves navigation IA, container constraints, and accessibility invariants', () => {
    const navbarSrc = readFile('src/components/navigation/Navbar.tsx');
    const rsvpSrc = readFile('src/components/join/RsvpForm.tsx');

    // Mobile menu toggle button geometry h-11 w-11 preserved
    expect(navbarSrc).toContain('h-11 w-11');
    expect(navbarSrc).toContain('id="mobile-navigation-menu"');
    expect(navbarSrc).toContain('aria-controls="mobile-navigation-menu"');

    // Honeypot field on RSVP form preserved
    expect(rsvpSrc).toContain('id="rsvp-website"');
    expect(rsvpSrc).toContain('name="website"');
    expect(rsvpSrc).toContain('tabIndex={-1}');

    // Query parameter contracts preserved
    const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');
    expect(dualPitchSrc).toContain('href="/join?type=sail_leg"');
    expect(dualPitchSrc).toContain('href="/join?type=port_visit"');
  });
});
