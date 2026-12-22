import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { VESSEL_GALLERY_PHOTOS } from '@/data/vessel-gallery';
import { CANONICAL_PORTS } from '@/data/ports';

const rootDir = process.cwd();

function readFile(relPath: string): string {
  const fullPath = path.join(rootDir, relPath);
  expect(fs.existsSync(fullPath), `Expected file to exist: ${relPath}`).toBe(true);
  return fs.readFileSync(fullPath, 'utf-8');
}

describe('Challenger Gate 2: Visual Craft & Editorial Polish Regression Suite', () => {
  // =========================================================================
  // 1. RESPONSIVE VIEWPORT STABILITY & CSS LAYOUT INVARIANTS
  // =========================================================================
  describe('1. Responsive Viewport Stability & CSS Layout Invariants (1440x900, 1280x800, 390x844)', () => {
    it('verifies max-w-7xl layout bounds across core pages and home sections', () => {
      const heroSrc = readFile('src/components/home/HeroSection.tsx');
      const manifestoSrc = readFile('src/components/home/BlueDotManifesto.tsx');
      const homePageSrc = readFile('src/app/page.tsx');
      const yachtPageSrc = readFile('src/app/yacht/page.tsx');
      const portsPageSrc = readFile('src/app/ports/page.tsx');
      const joinPageSrc = readFile('src/app/join/page.tsx');

      expect(heroSrc).toContain('max-w-7xl');
      expect(manifestoSrc).toContain('max-w-7xl');
      expect(homePageSrc).toContain('max-w-7xl');
      expect(yachtPageSrc).toContain('max-w-7xl');
      expect(portsPageSrc).toContain('max-w-7xl');
      expect(joinPageSrc).toContain('max-w-7xl');
    });

    it('verifies Hero H1 lockup is structured in 2 clean stacked lines without orphaned em-dash', () => {
      const heroSrc = readFile('src/components/home/HeroSection.tsx');

      // The H1 should not contain trailing em-dash or html entity emdash at the end of line 1
      expect(heroSrc).not.toMatch(/MOVE THE BLUE DOT\s*(&mdash;|—)\s*<br/);
      expect(heroSrc).not.toMatch(/MOVE THE BLUE DOT\s*(&mdash;|—)\s*<\/span>/);

      // It must contain the two distinct lockup lines
      expect(heroSrc).toContain('MOVE THE BLUE DOT');
      expect(heroSrc).toContain('9,350 NM TO ITALY');

      // Uses font-serif for narrative editorial elegance
      expect(heroSrc).toMatch(/<h1[\s\S]*?font-serif/);
    });

    it('verifies PassageGraphSVG X-axis milestone labels do not destructively truncate names', () => {
      const graphSrc = readFile('src/components/home/PassageGraphSVG.tsx');

      // padB should be >= 55 to ensure 2-line labels do not clip below SVG viewBox
      const padBMatch = graphSrc.match(/padB\s*=\s*(\d+)/);
      expect(padBMatch).not.toBeNull();
      const padB = parseInt(padBMatch![1], 10);
      expect(padB).toBeGreaterThanOrEqual(55);

      // Destructive split truncation should not be used
      expect(graphSrc).not.toContain("p.short.split(' ')[0]");
      expect(graphSrc).not.toContain('p.short.split(" ")[0]');

      // MILESTONE_AXIS_LABELS definition provides explicit 2-line or distinct titles
      expect(graphSrc).toContain('MILESTONE_AXIS_LABELS');
    });

    it('verifies mobile expandable toggle on home page seasonal passage graph', () => {
      const homePageSrc = readFile('src/app/page.tsx');
      // Has mobile-only toggle button for passage graph so wide SVG doesn't overwhelm 390px viewports
      expect(homePageSrc).toContain('mobileChartOpen');
      expect(homePageSrc).toMatch(/button[\s\S]*?onClick=\{\(\)\s*=>\s*setMobileChartOpen/);
      expect(homePageSrc).toMatch(/Seasonal Wind, Speed &amp; Hurricane Valley Chart|Seasonal Wind, Speed & Hurricane Valley Chart/);
    });
  });

  // =========================================================================
  // 2. GLOBE CONTROLS CONSOLIDATION & ATMOSPHERIC WASH
  // =========================================================================
  describe('2. Globe Bottom Dock Consolidation & Controls Architecture', () => {
    it('verifies slim vertical zoom rail in SatelliteGlobeMap', () => {
      const globeSrc = readFile('src/components/home/SatelliteGlobeMap.tsx');

      // Zoom rail uses flex-col layout in upper/middle right
      expect(globeSrc).toMatch(/flex-col[\s\S]*?handleZoomStep/);
      expect(globeSrc).toContain('Zoom in');
      expect(globeSrc).toContain('Zoom out');
      expect(globeSrc).toContain('flyBackToOrbit');
    });

    it('verifies atmospheric radial wash behind 3D globe has pointer-events-none', () => {
      const oceanCanvasSrc = readFile('src/components/home/OceanMapCanvas.tsx');

      // Must have pointer-events-none so it doesn't intercept map gestures
      expect(oceanCanvasSrc).toMatch(/pointer-events-none[\s\S]*?radial-gradient/);
    });

    it('verifies 3D GLOBE / FLAT CHART toggle pill uses matte brushed brass / warm ivory styling', () => {
      const oceanCanvasSrc = readFile('src/components/home/OceanMapCanvas.tsx');

      // Styled with brass border and warm ivory / sailcloth background
      expect(oceanCanvasSrc).toMatch(/border-\[#C39F58\]\/80/);
      expect(oceanCanvasSrc).toMatch(/bg-\[#FAFBF4\]/);
      expect(oceanCanvasSrc).toContain('3D GLOBE');
      expect(oceanCanvasSrc).toContain('FLAT CHART');
    });

    it('verifies WebGL stability hooks and cooperativeGestures are preserved', () => {
      const globeSrc = readFile('src/components/home/SatelliteGlobeMap.tsx');

      expect(globeSrc).toContain('onWebGLErrorRef');
      expect(globeSrc).toContain('cooperativeGestures: true');
      expect(globeSrc).toMatch(/\},\s*\[activePortIndex,\s*isMapLoaded\]\);/);
    });
  });

  // =========================================================================
  // 3. EDITORIAL TYPOGRAPHY & FONT HIERARCHY
  // =========================================================================
  describe('3. Editorial Typography Upgrade & Asset Integrity', () => {
    it('verifies Newsreader font loaded in layout.tsx and wired in tailwind.config.ts', () => {
      const layoutSrc = readFile('src/app/layout.tsx');
      const tailwindConfig = readFile('tailwind.config.ts');

      // Next.js font loader configuration
      expect(layoutSrc).toMatch(/Newsreader\s*\(\s*\{/);
      expect(layoutSrc).toContain('--font-editorial');
      expect(layoutSrc).toContain('newsreader.variable');

      // Tailwind extension
      expect(tailwindConfig).toContain('var(--font-editorial)');
    });

    it('preserves Satori OG font assets and Bebas Neue / Public Sans font files in assets', () => {
      const satoriFonts = [
        'src/assets/fonts/BebasNeue-Regular.ttf',
        'src/assets/fonts/PublicSans-Regular.ttf',
        'src/assets/fonts/PublicSans-Bold.ttf',
        'src/assets/fonts/JetBrainsMono-Bold.ttf',
      ];

      for (const fontPath of satoriFonts) {
        expect(fs.existsSync(path.join(rootDir, fontPath)), `Missing font: ${fontPath}`).toBe(true);
      }
    });

    it('verifies font-serif applied to narrative headlines across /, /yacht, /ports, and /join', () => {
      const heroSrc = readFile('src/components/home/HeroSection.tsx');
      const yachtPageSrc = readFile('src/app/yacht/page.tsx');
      const gallerySrc = readFile('src/components/vessel/VesselPhotoGallery.tsx');
      const portsPageSrc = readFile('src/app/ports/page.tsx');
      const portSlugSrc = readFile('src/app/ports/[slug]/page.tsx');
      const joinPageSrc = readFile('src/app/join/page.tsx');
      const manifestoSrc = readFile('src/components/home/BlueDotManifesto.tsx');
      const rosterSrc = readFile('src/components/join/LiveRosterBoard.tsx');

      // Hero H1
      expect(heroSrc).toMatch(/<h1[\s\S]*?font-serif/);

      // /yacht H1 & H2
      expect(yachtPageSrc).toMatch(/<h1[\s\S]*?font-serif/);
      expect(yachtPageSrc).toMatch(/<h2[\s\S]*?font-serif/);

      // VesselPhotoGallery H3
      expect(gallerySrc).toMatch(/<h3[\s\S]*?font-serif/);

      // /ports H1 & H2
      expect(portsPageSrc).toMatch(/<h1[\s\S]*?font-serif/);
      expect(portsPageSrc).toMatch(/<h2[\s\S]*?font-serif/);

      // /ports/[slug] H1 & H2 & H3
      expect(portSlugSrc).toMatch(/<h1[\s\S]*?font-serif/);
      expect(portSlugSrc).toMatch(/<h2[\s\S]*?font-serif/);
      expect(portSlugSrc).toMatch(/<h3[\s\S]*?font-serif/);

      // /join H1 & H2
      expect(joinPageSrc).toMatch(/<h1[\s\S]*?font-serif/);
      expect(joinPageSrc).toMatch(/<h2[\s\S]*?font-serif/);

      // Manifesto H2
      expect(manifestoSrc).toMatch(/<h2[\s\S]*?font-serif/);

      // LiveRosterBoard H3
      expect(rosterSrc).toMatch(/<h3[\s\S]*?font-serif/);

      // DualPitchSection H2 and H3 narrative section titles
      const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');
      expect(dualPitchSrc).toMatch(/<h2[\s\S]*?font-serif/);
      expect(dualPitchSrc).toMatch(/<h3[\s\S]*?font-serif/);

      // ExperienceMatcher H2 and H3 narrative titles
      const experienceMatcherSrc = readFile('src/components/home/ExperienceMatcher.tsx');
      expect(experienceMatcherSrc).toMatch(/<h2[\s\S]*?font-serif/);
      expect(experienceMatcherSrc).toMatch(/<h3[\s\S]*?font-serif/);
    });
  });

  // =========================================================================
  // 4. VESSEL PHOTO GALLERY & SCRIM DEPTH
  // =========================================================================
  describe('4. Vessel Photo Gallery & Photographic Scrim Standards', () => {
    it('verifies all 9 gallery photos are configured with proper metadata', () => {
      expect(VESSEL_GALLERY_PHOTOS).toHaveLength(9);
      for (const photo of VESSEL_GALLERY_PHOTOS) {
        expect(photo.id).toBeTruthy();
        expect(photo.title).toBeTruthy();
        expect(photo.src).toMatch(/^\/images\/vessel\//);
        expect(photo.alt).toBeTruthy();
        expect(photo.location).toBeTruthy();
      }
    });

    it('verifies VesselPhotoGallery photo scrims are bounded between 30% and 35% bottom gradient', () => {
      const gallerySrc = readFile('src/components/vessel/VesselPhotoGallery.tsx');

      // Scrim should NOT be 50-60% heavy dark navy mask (e.g. h-3/5 or h-1/2 from-[#062535]/90)
      expect(gallerySrc).not.toMatch(/h-3\/5/);
      expect(gallerySrc).not.toMatch(/h-1\/2\s+bg-gradient-to-t\s+from-\[#062535\]\/90/);

      // Scrim should use subtle bottom gradient (~32%)
      expect(gallerySrc).toMatch(/h-\[(3[0-5]%)\]/);
    });

    it('verifies DualPitchSection photo header scrims are lightened to ~32%', () => {
      const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');

      expect(dualPitchSrc).not.toMatch(/h-1\/2\s+bg-gradient-to-t\s+from-\[#09384E\](?!\/)/);
      expect(dualPitchSrc).toMatch(/h-\[(3[0-5]%)\]/);
    });

    it('verifies photo cards have explicit aspect ratios and min-heights preventing layout collapse', () => {
      const gallerySrc = readFile('src/components/vessel/VesselPhotoGallery.tsx');

      expect(gallerySrc).toContain('aspect-[4/5]');
      expect(gallerySrc).toContain('min-h-[300px]');
      expect(gallerySrc).toContain('aspect-[16/10]');
      expect(gallerySrc).toContain('min-h-[200px]');
      expect(gallerySrc).toContain('aspect-[4/3]');
      expect(gallerySrc).toContain('min-h-[220px]');
    });
  });

  // =========================================================================
  // 5. BUTTON GEOMETRY & EDITORIAL LINK STANDARDS
  // =========================================================================
  describe('5. Button Geometry Standardization & Editorial Link Standards', () => {
    it('verifies primary CTA buttons use rounded-full pill geometry', () => {
      const navbarSrc = readFile('src/components/navigation/Navbar.tsx');
      const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');
      const heroSrc = readFile('src/components/home/HeroSection.tsx');
      const portCardSrc = readFile('src/components/ports/PortCard.tsx');

      // Navbar Join CTA
      expect(navbarSrc).toMatch(/href="\/join"[\s\S]*?rounded-full/);

      // Hero milestone primary CTA
      expect(heroSrc).toMatch(/href=\{\`\/join\?port=\$\{activeSlug\}\`\}[\s\S]*?rounded-full/);

      // DualPitch primary actions
      expect(dualPitchSrc).toMatch(/href="\/join\?type=sail_leg"[\s\S]*?rounded-full/);
      expect(dualPitchSrc).toMatch(/href="\/join\?type=port_visit"[\s\S]*?rounded-full/);

      // PortCard Claim Berth
      expect(portCardSrc).toMatch(/href=\{\`\/join\?port=\$\{slug\}\`\}[\s\S]*?rounded-full/);
    });

    it('verifies secondary actions use understated editorial underlined links with arrows', () => {
      const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');
      const portCardSrc = readFile('src/components/ports/PortCard.tsx');

      // DualPitch secondary links
      expect(dualPitchSrc).toMatch(/underline\s+decoration-\[#C39F58\][\s\S]*?&rarr;/);

      // PortCard dossier link
      expect(portCardSrc).toMatch(/underline\s+decoration-\[#C39F58\][\s\S]*?&rarr;/);
    });

    it('strictly preserves navigation accessibility targets and query parameter contracts', () => {
      const navbarSrc = readFile('src/components/navigation/Navbar.tsx');
      const rsvpSrc = readFile('src/components/join/RsvpForm.tsx');
      const dualPitchSrc = readFile('src/components/home/DualPitchSection.tsx');

      // Mobile toggle button 44px min touch target
      expect(navbarSrc).toContain('h-11 w-11');
      expect(navbarSrc).toContain('aria-controls="mobile-navigation-menu"');
      expect(navbarSrc).toContain('id="mobile-navigation-menu"');

      // Honeypot spam protection
      expect(rsvpSrc).toContain('id="rsvp-website"');
      expect(rsvpSrc).toContain('name="website"');
      expect(rsvpSrc).toContain('tabIndex={-1}');

      // Query param contract
      expect(dualPitchSrc).toContain('href="/join?type=sail_leg"');
      expect(dualPitchSrc).toContain('href="/join?type=port_visit"');
    });
  });

  // =========================================================================
  // 6. CHARTROOM PALETTE INVARIANTS & PURGE AUDIT
  // =========================================================================
  describe('6. Authentic Chartroom Palette & Inks Integrity', () => {
    it('verifies globals.css defines chartroom tokens, hairline borders, and sailcloth texture', () => {
      const css = readFile('src/app/globals.css');

      expect(css).toContain('--chart-brass: #C39F58');
      expect(css).toContain('--chart-sailcloth: #FAFBF4');
      expect(css).toContain('--chart-pelagic: #09384E');
      expect(css).toContain('--chart-seafoam: #E3F0F0');

      // Hairline border utility
      expect(css).toMatch(/\.(border-hairline|border-chartroom-hairline)/);

      // Sailcloth paper grain / chart background
      expect(css).toContain('chart-grid-bg');
    });

    it('verifies synthetic neon cyan #79F0FA and mint #7BE4C4 are purged across all modified source files', () => {
      const allModifiedFiles = [
        'src/components/home/SatelliteGlobeMap.tsx',
        'src/components/home/HeroSection.tsx',
        'src/components/home/BlueDotManifesto.tsx',
        'src/app/ports/[slug]/page.tsx',
        'src/components/home/OceanMapCanvas.tsx',
        'src/components/home/FlatChartCanvas.tsx',
        'src/components/home/TelemetryHUD.tsx',
        'src/components/passages/SeasonalWorkbench.tsx',
        'src/components/passages/PassagesWorkbenchClient.tsx',
        'src/components/ports/PortComparisonTable.tsx',
        'src/components/sundowners/BoatCardStudio.tsx',
      ];

      for (const file of allModifiedFiles) {
        const src = readFile(file);
        expect(src, `${file} should not contain synthetic neon #79F0FA`).not.toContain('#79F0FA');
        expect(src, `${file} should not contain synthetic neon #7BE4C4`).not.toContain('#7BE4C4');
      }
    });

    it('verifies signal-buoy coral (#D84F29) is reserved for primary CTAs and not used for secondary toggles in OceanMapCanvas', () => {
      const oceanCanvasSrc = readFile('src/components/home/OceanMapCanvas.tsx');

      // Storms toggle should use amber/brass, not coral
      expect(oceanCanvasSrc).not.toMatch(/onToggleStorms[\s\S]*?bg-\[#D84F29\]/);
      expect(oceanCanvasSrc).toContain('bg-[#C39F58]');
    });
  });
});
