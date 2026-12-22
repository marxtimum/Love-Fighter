// Project Love Fighter V2-M7 (V2.0-Gold) – Frozen Overworld Map Geometry Manifest
// Serves as the single immutable geometry source for V3 Three.js city block & coastal generation.

export const MAP_SCHEMA_VERSION = '2.0.0-gold';

export const MAP_DIMENSIONS = Object.freeze({
  width: 38,
  height: 24,
  tilePixels: 140,
  worldWidthPx: 38 * 140,
  worldHeightPx: 24 * 140,
});

// Frozen 38x24 ASCII map grid matching src/legacyGame.js `H` verbatim
export const FROZEN_MAP_GRID = Object.freeze([
  '^^^^....................~~~.........~~',
  '^^..#####..#######.....~~~....#####.~~',
  '^...#...#..#.....#....~~~.....#.A.#.~~',
  '....##HHHHHHHHHHHHHHHH===HHHH######.~~',
  '....#.H.#..#...#.#...~~~....H.#...#.~~',
  '..####H#U#######.#..~~~.....H.#...#.~~',
  '..#...H.#..#...#.#..~~~.....H.#...#.,~',
  '..####H#############===#####H######.,~',
  '..#...H.#..#...#.#.~~~......H....,~~~~',
  '..#...H.#..#...#.#.~~~......H...,,~~~~',
  '..#...H.#..#...#.#~~~.......H..,,,~~~~',
  '..#...HHHHHHHHHHHH====HHHHHHH.,,~~~~~~',
  '..#....#...#...U..~~~..#....#.,~~~~~~~',
  '..#....#...#####..~~~..######.,~~~~~~~',
  '..##########.A....~~~....#...,~~~~~~~~',
  '~~~~~=~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~',
  '~~~~~=~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~',
  '~~~~~=~~~~~~~~~~~~~~~~~~~=~~~~~~~~~~~~',
  '~~~,,#,,,,,,,,,,,,,,,,,,,#,,,,,,,,~~~~',
  '~~~,,#########################,,,,~~~~',
  '~~~,,,,,,,,,,,,,,,,,,,,A,,,,,,,,,,~~~~',
  '~~~~~,,,,,,,,,,,,,,,,,,,,,,,,,~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
  '~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~',
]);

export const FROZEN_REGIONS = Object.freeze({
  munich: { label: 'München', xMin: 0, xMax: 29, yMin: 0, yMax: 14 },
  heidelberg: { label: 'Heidelberg / West', xMin: 0, xMax: 6, yMin: 0, yMax: 4 },
  deggendorf_wald: { label: 'Bayerischer Wald / Ost', xMin: 28, xMax: 37, yMin: 0, yMax: 10 },
  algarve: { label: 'Praia do Barranco (Algarve)', xMin: 0, xMax: 37, yMin: 18, yMax: 23 },
});

export function buildFrozenMapManifest(namedBuildings = [], residentialHouses = []) {
  return {
    version: MAP_SCHEMA_VERSION,
    dimensions: MAP_DIMENSIONS,
    regions: FROZEN_REGIONS,
    gridRowCount: FROZEN_MAP_GRID.length,
    gridColCount: FROZEN_MAP_GRID[0].length,
    namedBuildingCount: namedBuildings.length,
    residentialHouseCount: residentialHouses.length,
    namedBuildings: namedBuildings.map((b) => ({
      id: b.id,
      name: b.name,
      tileX: b.tileX,
      tileY: b.tileY,
      district: b.district || '',
      archRegion: b.archRegion || 'munich',
    })),
    residentialHouses: residentialHouses.map((h) => ({
      houseId: h.houseId,
      tileX: h.tileX,
      tileY: h.tileY,
      region: h.region,
      tier: h.tier,
      layoutId: h.layoutId,
    })),
  };
}
