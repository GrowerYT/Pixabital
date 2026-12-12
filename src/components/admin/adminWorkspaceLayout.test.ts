import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_WORKSPACE_TABS } from './adminDirectory.ts';
import {
  ADMIN_LANDSCAPE_NAV_GROUPS,
  ADMIN_SECTION_META,
  getAdjacentAdminTab,
  getAdminOverlayLayout,
  resolveAdminInternalLayout,
  resolvePlayerInventoryLayout,
} from './adminWorkspaceLayout.ts';

test('Landscape nav groups cover every AdminWorkspaceTab exactly once', () => {
  const grouped = ADMIN_LANDSCAPE_NAV_GROUPS.flatMap((g) => [...g.tabs]);
  assert.equal(grouped.length, ADMIN_WORKSPACE_TABS.length);
  const unique = new Set(grouped);
  assert.equal(unique.size, ADMIN_WORKSPACE_TABS.length);
  for (const tab of ADMIN_WORKSPACE_TABS) {
    assert.ok(unique.has(tab), `Missing tab ${tab} from ADMIN_LANDSCAPE_NAV_GROUPS`);
    assert.ok(ADMIN_SECTION_META[tab], `Missing metadata for ${tab}`);
  }
});

test('getAdminOverlayLayout returns distinct modes and section-fitted classes for Landscape vs Portrait', () => {
  for (const tab of ADMIN_WORKSPACE_TABS) {
    const landscape = getAdminOverlayLayout(tab, 'landscape');
    const portrait = getAdminOverlayLayout(tab, 'portrait');
    assert.equal(landscape.mode, 'landscape-studio');
    assert.equal(portrait.mode, 'portrait-sheet');
    assert.notEqual(
      landscape.frameClass,
      portrait.frameClass,
      `Expected distinct Landscape vs Portrait overlay sizing for ${tab}`
    );
    assert.equal(landscape.meta.id, tab);
    assert.equal(portrait.meta.id, tab);
  }
});

test('getAdjacentAdminTab cycles cleanly forwards and backwards with wrap-around', () => {
  const first = ADMIN_WORKSPACE_TABS[0];
  const last = ADMIN_WORKSPACE_TABS[ADMIN_WORKSPACE_TABS.length - 1];
  assert.equal(getAdjacentAdminTab(first, -1), last);
  assert.equal(getAdjacentAdminTab(last, 1), first);
  assert.equal(getAdjacentAdminTab(first, 1), ADMIN_WORKSPACE_TABS[1]);
});

test('resolveAdminInternalLayout adapts to desktop Landscape, short mobile Landscape, narrow Landscape, and narrow Portrait', () => {
  const desktop = resolveAdminInternalLayout('landscape', 1366, 800);
  assert.equal(desktop.mode, 'landscape-master-detail');
  assert.equal(desktop.useMasterDetailSplit, true);
  assert.equal(desktop.isShortLandscape, false);
  assert.equal(desktop.catalogGridCols, 6);

  const shortLandscape = resolveAdminInternalLayout('landscape', 844, 390);
  assert.equal(shortLandscape.mode, 'landscape-master-detail');
  assert.equal(shortLandscape.isShortLandscape, true);
  assert.equal(shortLandscape.catalogGridCols, 4);

  const narrowLandscape = resolveAdminInternalLayout('landscape', 640, 420);
  assert.equal(narrowLandscape.useMasterDetailSplit, false);
  assert.equal(narrowLandscape.mode, 'portrait-drilldown');

  const narrowPortrait = resolveAdminInternalLayout('portrait', 360, 740);
  assert.equal(narrowPortrait.mode, 'portrait-drilldown');
  assert.equal(narrowPortrait.isNarrowPortrait, true);
  assert.equal(narrowPortrait.catalogGridCols, 3);

  const widePortrait = resolveAdminInternalLayout('portrait', 430, 932);
  assert.equal(widePortrait.isNarrowPortrait, false);
  assert.equal(widePortrait.catalogGridCols, 4);
});

test('resolvePlayerInventoryLayout adapts cleanly across wide Landscape, short/narrow Landscape, and narrow/wide Portrait', () => {
  const wideLandscape = resolvePlayerInventoryLayout('landscape', 1280, 720);
  assert.equal(wideLandscape.shellMode, 'landscape-centered');
  assert.equal(wideLandscape.useSideBySideBackpack, true);
  assert.equal(wideLandscape.useSideBySideWardrobe, true);
  assert.equal(wideLandscape.backpackCols, 6);

  const shortLandscape = resolvePlayerInventoryLayout('landscape', 844, 390);
  assert.equal(shortLandscape.shellMode, 'landscape-centered');
  assert.equal(shortLandscape.useSideBySideBackpack, true);
  assert.equal(shortLandscape.useSideBySideWardrobe, false);
  assert.equal(shortLandscape.isShortLandscape, true);

  const narrowLandscape = resolvePlayerInventoryLayout('landscape', 660, 420);
  assert.equal(narrowLandscape.useSideBySideBackpack, false);

  const narrowPortrait = resolvePlayerInventoryLayout('portrait', 360, 740);
  assert.equal(narrowPortrait.shellMode, 'portrait-sheet');
  assert.equal(narrowPortrait.useSideBySideBackpack, false);
  assert.equal(narrowPortrait.backpackCols, 4);
  assert.equal(narrowPortrait.wardrobeCols, 3);

  const standardPortrait = resolvePlayerInventoryLayout('portrait', 430, 932);
  assert.equal(standardPortrait.backpackCols, 5);
  assert.equal(standardPortrait.wardrobeCols, 4);
});
