import Globe from 'globe.gl';
import { feature, mesh } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import sites from './sites.json';
import './style.css';

const globeColors = {
  ocean: '#F6F5F0',
  land: 'rgba(147, 193, 147, 0.24)',
  countryBorder: 'rgba(116, 153, 116, 0.60)',
  regionBorder: 'rgba(116, 153, 116, 0.40)',
  marker: '#597659',
  selectedMarker: '#C87620',
};
const markerAltitude = 0.006;

const container = document.querySelector('#globe');
const outline = document.querySelector('#globe-outline');
const connector = document.querySelector('#site-connector');
const status = document.querySelector('#map-status');
const picker = document.querySelector('#site-picker');
const details = {
  name: document.querySelector('#site-name'),
  location: document.querySelector('#site-location'),
  focus: document.querySelector('#site-focus'),
  type: document.querySelector('#site-type'),
  coordinates: document.querySelector('#site-coordinates'),
};

let globe;
let selectedSite;

function selectSite(site, moveCamera = false) {
  selectedSite = site;
  picker.value = site.id;
  details.name.textContent = site.name;
  details.location.textContent = site.location;
  details.focus.textContent = site.focus;
  details.type.textContent = site.type;
  details.coordinates.textContent = `${site.lat.toFixed(2)}°, ${site.lng.toFixed(2)}°`;

  if (globe) {
    globe.pointColor(pointColor);
    globe.pointRadius(pointRadius);
    if (moveCamera) {
      const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
      globe.pointOfView({ lat: site.lat, lng: site.lng }, duration);
    }
    updateMapOverlay();
  }
}

function pointColor(site) {
  return site.id === selectedSite.id ? globeColors.selectedMarker : globeColors.marker;
}

function pointRadius(site) {
  return site.id === selectedSite.id ? 0.98 : 0.65;
}

function updateMapOverlay() {
  if (!globe) return;
  const width = globe.width();
  const height = globe.height();
  const camera = globe.camera();
  camera.updateMatrixWorld();
  const position = camera.position;
  const radius = globe.getGlobeRadius();

  // The sphere's outline is the cone of rays tangent to its surface.
  const distanceToRim = Math.sqrt(position.lengthSq() - radius ** 2);
  const diameter = height * radius / (distanceToRim * Math.tan(camera.getEffectiveFOV() * Math.PI / 360));
  outline.style.setProperty('--globe-diameter', `${diameter}px`);
  outline.hidden = false;

  const { lat, lng } = selectedSite;
  const point = globe.getCoords(lat, lng);
  const facesCamera = position.x * point.x + position.y * point.y + position.z * point.z > radius ** 2;
  const { x, y } = globe.getScreenCoords(lat, lng, markerAltitude);
  connector.hidden = !facesCamera || x < 0 || x >= width - 24 || y < 0 || y >= height;

  if (!connector.hidden) {
    connector.style.setProperty('--site-x', `${x}px`);
    connector.style.setProperty('--site-y', `${y}px`);
  }
}

function showStatus(message) {
  status.textContent = message;
  status.hidden = false;
}

for (const site of sites) {
  picker.add(new Option(site.name, site.id));
}
picker.addEventListener('change', () => {
  selectSite(sites.find(site => site.id === picker.value), true);
});
selectSite(sites[0]);

async function initializeGlobe() {
  const land = feature(world, world.objects.land).features;
  const countryLines = mesh(world, world.objects.countries, (left, right) => left !== right).coordinates;
  const countryPaths = countryLines.map(coordinates => ({ coordinates, region: false }));
  let regionPaths = [];
  let showingRegions = false;

  globe = new Globe(container, { animateIn: false })
    .backgroundColor('rgba(0,0,0,0)')
    .showAtmosphere(false)
    .polygonsData(land)
    .polygonCapColor(() => globeColors.land)
    .polygonSideColor(() => globeColors.land)
    .polygonAltitude(0.002)
    .polygonCapCurvatureResolution(1)
    .pathsData(countryPaths)
    .pathPoints('coordinates')
    .pathPointLng(point => point[0])
    .pathPointLat(point => point[1])
    .pathPointAlt(0.005)
    .pathColor(path => path.region ? globeColors.regionBorder : globeColors.countryBorder)
    .pathTransitionDuration(0)
    .pointsData(sites)
    .pointColor(pointColor)
    .pointRadius(pointRadius)
    .pointAltitude(markerAltitude)
    .pointResolution(20)
    .pointLabel('name')
    .pointsTransitionDuration(0)
    .onPointClick(site => selectSite(site))
    .onZoom(({ altitude }) => {
      const shouldShowRegions = altitude < 0.9;
      if (shouldShowRegions !== showingRegions) {
        showingRegions = shouldShowRegions;
        globe.pathsData(showingRegions ? countryPaths.concat(regionPaths) : countryPaths);
      }
      updateMapOverlay();
    });

  const ocean = globe.globeMaterial();
  ocean.color.setScalar(0);
  ocean.specular.setScalar(0);
  ocean.emissive.set(globeColors.ocean);
  globe.controls().minDistance = globe.getGlobeRadius() * 1.22;
  globe.pointerEventsFilter((_object, data) => sites.includes(data));
  const camera = globe.camera();
  const defaultHalfFov = camera.fov * Math.PI / 360;
  const resize = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = Math.atan(Math.tan(defaultHalfFov) * Math.max(1, height / width)) * 360 / Math.PI;
    camera.updateProjectionMatrix();
    globe.width(width).height(height);
    requestAnimationFrame(updateMapOverlay);
  };
  globe.pointOfView({ lat: 27, lng: -40, altitude: 1.75 });
  new ResizeObserver(resize).observe(container);

  try {
    const response = await fetch(`${import.meta.env.BASE_URL}data/regions.json`);
    if (!response.ok) throw new Error(`Boundary request returned ${response.status}`);
    const lines = await response.json();
    regionPaths = lines.map(coordinates => ({ coordinates, region: true }));
    if (showingRegions) globe.pathsData(countryPaths.concat(regionPaths));
  } catch (error) {
    console.error(error);
    showStatus('State and province outlines are unavailable.');
  }
}

initializeGlobe().catch(error => {
  globe = undefined;
  outline.hidden = true;
  connector.hidden = true;
  console.error(error);
  showStatus('The globe could not load. You can still explore sites in the details panel.');
});
