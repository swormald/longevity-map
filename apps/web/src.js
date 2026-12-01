import Globe from 'globe.gl';
import { feature, mesh } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import sites from './sites.json';
import './style.css';

const globeColors = {
  ocean: '#212E21',
  land: '#3D523D',
  atmosphere: '#597659',
  countryBorder: '#749974',
  regionBorder: '#597659',
  marker: '#93C193',
  selectedMarker: '#FA9631',
};

const container = document.querySelector('#globe');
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
  }
}

function pointColor(site) {
  return site.id === selectedSite.id ? globeColors.selectedMarker : globeColors.marker;
}

function pointRadius(site) {
  return site.id === selectedSite.id ? 0.72 : 0.48;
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
    .atmosphereColor(globeColors.atmosphere)
    .atmosphereAltitude(0.12)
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
    .pointAltitude(0.006)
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
    });

  globe.globeMaterial().color.set(globeColors.ocean);
  globe.controls().minDistance = globe.getGlobeRadius() * 1.22;
  globe.pointerEventsFilter((_object, data) => sites.includes(data));
  const resize = () => globe.width(container.clientWidth).height(container.clientHeight);
  resize();
  new ResizeObserver(resize).observe(container);
  globe.pointOfView({ lat: 27, lng: -40, altitude: 2.15 });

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
  console.error(error);
  showStatus('The globe could not load. You can still explore sites in the details panel.');
});
