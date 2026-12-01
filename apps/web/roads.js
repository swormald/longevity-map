import { VectorTile } from '@mapbox/vector-tile';
import { PbfReader } from 'pbf';
import { BufferAttribute, BufferGeometry, LineBasicMaterial, LineSegments } from 'three';

const tileJsonUrl = 'https://tiles.openfreemap.org/planet/latest';
const maxLatitude = 85.051129;
const roadClasses = new Set(['motorway', 'trunk', 'primary', 'secondary']);

function mercatorY(latitude) {
  const radians = Math.max(-maxLatitude, Math.min(maxLatitude, latitude)) * Math.PI / 180;
  return (1 - Math.asinh(Math.tan(radians)) / Math.PI) / 2;
}

function tilesForView({ lat, lng, altitude }, camera) {
  if (altitude > 0.075) return [];

  // Estimate the view on the globe's surface and pad it for curvature and camera tilt.
  const vertical = altitude * Math.tan(camera.getEffectiveFOV() * Math.PI / 360) * 180 / Math.PI * 1.3;
  if (Math.abs(lat) - vertical >= maxLatitude) return [];
  const horizontal = Math.min(180, vertical * camera.aspect / Math.cos(Math.min(Math.abs(lat) + vertical, maxLatitude) * Math.PI / 180));
  const west = (lng - horizontal + 180) / 360;
  const east = (lng + horizontal + 180) / 360;
  const north = mercatorY(lat + vertical);
  const south = mercatorY(lat - vertical);
  const zoom = Math.max(0, Math.min(14, Math.ceil(Math.log2(2 / Math.max(east - west, south - north)))));
  const size = 2 ** zoom;
  const tiles = [];

  for (let y = Math.max(0, Math.floor(north * size)); y <= Math.min(size - 1, Math.floor(south * size)); y++) {
    for (let x = Math.floor(west * size); x <= Math.floor(east * size); x++) {
      tiles.push({ x: (x % size + size) % size, y, zoom });
    }
  }
  return tiles;
}

async function fetchTile(template, { x, y, zoom }) {
  const url = template.replace('{z}', zoom).replace('{x}', x).replace('{y}', y);
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Road tile returned ${response.status}`);
  const layer = new VectorTile(new PbfReader(await response.arrayBuffer())).layers.transportation;
  if (!layer) return [];

  const opacity = Math.min(0.76, 0.22 + Math.max(0, zoom - 7) * 0.08);
  const roads = [];
  for (let index = 0; index < layer.length; index++) {
    const feature = layer.feature(index);
    const roadClass = feature.properties.class;
    if (feature.type !== 2 || !roadClasses.has(roadClass)) continue;
    if (roadClass === 'primary' && zoom < 9) continue;
    if (roadClass === 'secondary' && zoom < 11) continue;
    const { geometry } = feature.toGeoJSON(x, y, zoom);
    const lines = geometry.type === 'LineString' ? [geometry.coordinates] : geometry.coordinates;
    const alpha = roadClass === 'secondary' ? opacity * 0.58 : opacity;
    for (const coordinates of lines) {
      if (coordinates.length > 1) roads.push({ coordinates, alpha });
    }
  }
  return roads;
}

export function createRoadOverlay(globe, setVisible) {
  const layer = new LineSegments(new BufferGeometry(), new LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
  }));
  layer.visible = false;
  globe.scene().add(layer);

  function render(roads) {
    const positions = [];
    const colors = [];
    for (const { coordinates, alpha } of roads) {
      const [firstLng, firstLat] = coordinates[0];
      let start = globe.getCoords(firstLat, firstLng, 0.00043);
      for (let index = 1; index < coordinates.length; index++) {
        const [fromLng, fromLat] = coordinates[index - 1];
        const [lng, lat] = coordinates[index];
        // Subdivide long segments so their chords follow the globe's surface.
        const steps = Math.max(1, Math.ceil(Math.hypot(lng - fromLng, lat - fromLat) / 0.3));
        for (let step = 1; step <= steps; step++) {
          const fraction = step / steps;
          const end = globe.getCoords(fromLat + (lat - fromLat) * fraction, fromLng + (lng - fromLng) * fraction, 0.00043);
          positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
          colors.push(1, 1, 1, alpha, 1, 1, 1, alpha);
          start = end;
        }
      }
    }

    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(colors), 4));
    layer.geometry.dispose();
    layer.geometry = geometry;
    layer.visible = positions.length > 0;
    setVisible(layer.visible);
  }

  const cache = new Map();
  let template;
  let viewKey = '';
  let timer;

  return (view, camera) => {
    const tiles = tilesForView(view, camera);
    const keys = tiles.map(({ x, y, zoom }) => `${zoom}/${x}/${y}`);
    const key = keys.join(',');
    if (viewKey === key) return;
    viewKey = key;
    clearTimeout(timer);
    if (!tiles.length) {
      render([]);
      return;
    }

    timer = setTimeout(async () => {
      try {
        if (!template) {
          const response = await fetch(tileJsonUrl, { signal: AbortSignal.timeout(8000) });
          if (!response.ok) throw new Error(`Road catalog returned ${response.status}`);
          template = (await response.json()).tiles[0];
        }
        if (viewKey !== key) return;
        const results = await Promise.allSettled(tiles.map((tile, index) => {
          const tileKey = keys[index];
          if (!cache.has(tileKey)) {
            if (cache.size >= 64) cache.delete(cache.keys().next().value);
            const promise = fetchTile(template, tile);
            cache.set(tileKey, promise);
            promise.catch(() => {
              if (cache.get(tileKey) === promise) cache.delete(tileKey);
            });
          }
          return cache.get(tileKey);
        }));
        if (viewKey === key) render(results.flatMap(result => result.status === 'fulfilled' ? result.value : []));
      } catch {
        if (viewKey === key) render([]);
      }
    }, 220);
  };
}
