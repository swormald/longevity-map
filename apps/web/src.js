import Globe from 'globe.gl';
import { feature, mesh } from 'topojson-client';
import world from 'world-atlas/countries-110m.json';
import sites from './sites.json';
import { createBoundaryLayers } from './boundaries.js';
import { addLandLayer } from './land.js';
import { createRoadOverlay } from './roads.js';
import { surfaceOverlayAltitude } from './surface-geometry.js';
import './style.css';

const minimumAltitude = 0.0008;
const closeZoomAltitude = 0.08;
const maximumWheelDelta = 240;
const siteFocusAltitude = 0.008;
const autoRotationSpeed = -0.55;

const globeColors = {
  ocean: '#F6F5F0',
  land: '#3D523D',
};
const markers = new Map();

const container = document.querySelector('#globe');
const stage = container.parentElement;
const loader = stage.querySelector('.map-loader');
const rotationToggle = document.querySelector('#rotation-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const status = document.querySelector('#map-status');
const picker = document.querySelector('#site-picker');
const panel = document.querySelector('.site-panel');
const panelToggle = document.querySelector('.panel-toggle');
const details = {
  name: document.querySelector('#site-name'),
  location: document.querySelector('#site-location'),
  addressRow: document.querySelector('#site-address-row'),
  address: document.querySelector('#site-address'),
  focus: document.querySelector('#site-focus'),
  type: document.querySelector('#site-type'),
  website: document.querySelector('#site-website'),
  websiteDomain: document.querySelector('#site-website-domain'),
};

let globe;
let selectedSite;

function setRotation(rotating) {
  const controls = globe.controls();
  controls.autoRotate = rotating;
  controls.enableDamping = !rotating;
  rotationToggle.setAttribute('aria-label', rotating ? 'Pause rotation' : 'Play rotation');
  rotationToggle.toggleAttribute('data-playing', rotating);
}

function pauseRotation() {
  if (globe.controls().autoRotate) setRotation(false);
}

function clearOrbitMomentum() {
  const controls = globe.controls();
  const position = globe.camera().position.clone();
  controls.enableDamping = false;
  controls.update();
  globe.camera().position.copy(position);
  controls.enableDamping = true;
  controls.update();
}

function selectSite(site, moveCamera = false) {
  const sameSite = selectedSite === site;
  selectedSite = site;
  picker.value = site.id;
  details.name.textContent = site.name;
  details.location.textContent = site.location;
  details.address.textContent = site.address ?? '';
  details.addressRow.hidden = !site.address;
  details.focus.textContent = site.focus;
  details.type.textContent = site.type;
  details.website.href = site.website;
  details.websiteDomain.textContent = new URL(site.website).hostname.replace(/^www\./, '');
  details.website.setAttribute('aria-label', `Visit ${site.name} website (opens in a new tab)`);
  if (moveCamera) setPanelExpanded(true);

  for (const [id, marker] of markers) {
    marker.setAttribute('aria-pressed', String(id === site.id));
  }

  if (globe) {
    pauseRotation();
    if (moveCamera) {
      clearOrbitMomentum();
      const altitude = sameSite ? Math.min(globe.pointOfView().altitude, siteFocusAltitude) : siteFocusAltitude;
      globe.pointOfView({ lat: site.lat, lng: site.lng, altitude }, reducedMotion.matches ? 0 : 650);
    }
  }
}

function createSiteMarker(site) {
  const marker = document.createElement('button');
  marker.type = 'button';
  marker.className = 'site-marker';
  marker.tabIndex = -1;
  marker.title = site.name;
  marker.setAttribute('aria-label', site.name);
  marker.setAttribute('aria-pressed', String(site === selectedSite));
  marker.addEventListener('click', () => selectSite(site, true));
  marker.addEventListener('wheel', event => {
    event.preventDefault();
    // Marker buttons sit above the canvas, which owns the orbit controls.
    globe.renderer().domElement.dispatchEvent(new WheelEvent('wheel', event));
  }, { passive: false });
  markers.set(site.id, marker);
  return marker;
}

function updateGlobeDiameter() {
  if (!globe) return;
  const camera = globe.camera();
  const radius = globe.getGlobeRadius();

  // The sphere's outline is the cone of rays tangent to its surface.
  const distanceToRim = Math.sqrt(camera.position.lengthSq() - radius ** 2);
  // Cull geometry beyond the horizon rather than submitting the back of the globe.
  const far = distanceToRim + radius * 0.05;
  if (Math.abs(camera.far - far) > 0.25) {
    camera.far = far;
    camera.updateProjectionMatrix();
  }
  const diameter = globe.height() * radius / (distanceToRim * Math.tan(camera.getEffectiveFOV() * Math.PI / 360));
  stage.style.setProperty('--globe-diameter', `${diameter.toFixed(2)}px`);
}

function showStatus(message) {
  status.textContent = message;
  status.hidden = false;
}

const locations = new Map();
const sortedSites = [...sites].sort((left, right) =>
  left.location.localeCompare(right.location) || left.name.localeCompare(right.name)
);
for (const site of sortedSites) {
  if (!locations.has(site.location)) {
    const group = document.createElement('optgroup');
    group.label = site.location;
    picker.append(group);
    locations.set(site.location, group);
  }
  locations.get(site.location).append(new Option(site.name, site.id));
}
picker.addEventListener('change', () => {
  selectSite(sites.find(site => site.id === picker.value), true);
});

function setPanelExpanded(expanded) {
  panel.toggleAttribute('data-expanded', expanded);
  panelToggle.setAttribute('aria-expanded', String(expanded));
  panelToggle.setAttribute('aria-label', expanded ? 'Hide site details' : 'Show site details');
}

panelToggle.addEventListener('click', () => setPanelExpanded(!panel.hasAttribute('data-expanded')));
rotationToggle.addEventListener('click', () => {
  setRotation(!globe.controls().autoRotate);
});
reducedMotion.addEventListener('change', event => {
  if (event.matches && globe) pauseRotation();
});
selectSite(sites[0]);

async function initializeGlobe() {
  const land = feature(world, world.objects.land).features;
  const countryLines = mesh(world, world.objects.countries, (left, right) => left !== right).coordinates;
  const map = stage.closest('.map');
  const roadAttribution = document.querySelector('#road-attribution');

  globe = new Globe(container, {
    animateIn: false,
    rendererConfig: { logarithmicDepthBuffer: true },
  })
    .backgroundColor('rgba(0,0,0,0)')
    .showAtmosphere(false)
    .enablePointerInteraction(false)
    .htmlElementsData(sites)
    // Use the same globe radius as the road lines so zoom does not shift their alignment.
    .htmlAltitude(surfaceOverlayAltitude)
    .htmlElement(datum => {
      if (!datum.placeName) return createSiteMarker(datum);
      const label = document.createElement('span');
      label.className = 'place-label';
      label.textContent = datum.placeName;
      label.toggleAttribute('data-city', datum.isCity);
      label.setAttribute('aria-hidden', 'true');
      return label;
    })
    .htmlTransitionDuration(0)
    .onZoom(view => {
      // OrbitControls scales the distance to the center, so compensate for the surface radius.
      const clearance = Math.max(0, view.altitude - surfaceOverlayAltitude);
      controls.zoomSpeed = Math.min(1.7, 2.4 * clearance / (1 + view.altitude));
      controls.zoomToCursor = view.altitude >= closeZoomAltitude;
      controls.autoRotateSpeed = autoRotationSpeed * Math.min(1, view.altitude / 0.2);
      map.toggleAttribute('data-close', view.altitude < 0.2);
      updateBoundaries(view.altitude);
      updateGlobeDiameter();
      updateRoads(view, globe.camera());
    });

  addLandLayer(globe, land, globeColors.land);
  const updateBoundaries = createBoundaryLayers(globe, countryLines, showStatus);
  const updateRoads = createRoadOverlay(globe, (visible, places) => {
    roadAttribution.hidden = !visible;
    globe.htmlElementsData(sites.concat(places));
  });
  const ocean = globe.globeMaterial();
  ocean.color.setScalar(0);
  ocean.specular.setScalar(0);
  ocean.emissive.set(globeColors.ocean);
  // Keep the ocean mesh below the triangulated land, including at globe scale.
  globe.scene().traverse(object => {
    if (object.material === ocean) object.scale.setScalar(0.9985);
  });
  const controls = globe.controls();
  controls.minDistance = globe.getGlobeRadius() * (1 + minimumAltitude);
  controls.autoRotateSpeed = autoRotationSpeed;
  controls.addEventListener('start', pauseRotation);
  controls.domElement.addEventListener('wheel', event => {
    const { altitude } = globe.pointOfView();
    if (!controls.enabled || !controls.enableZoom) return;

    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? container.clientHeight : 1;
    const delta = event.deltaY * unit;
    // Route large inputs through the bounded zoom before they can overshoot the close range.
    if (altitude >= closeZoomAltitude && Math.abs(delta) <= maximumWheelDelta && !event.ctrlKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();

    const boundedDelta = Math.max(-maximumWheelDelta, Math.min(maximumWheelDelta, delta));
    const clearance = altitude - surfaceOverlayAltitude;
    const desiredAltitude = surfaceOverlayAltitude + clearance * Math.exp(boundedDelta * 0.0013);
    const maximumAltitude = controls.maxDistance / globe.getGlobeRadius() - 1;
    const nextAltitude = Math.max(minimumAltitude, Math.min(maximumAltitude, desiredAltitude));
    pauseRotation();
    if (Math.abs(altitude - nextAltitude) < 1e-10) return;
    clearOrbitMomentum();
    globe.pointOfView({ altitude: nextAltitude });
  }, { capture: true, passive: false });
  const renderer = globe.renderer();
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio));
  const camera = globe.camera();
  camera.near = 0.025;
  const defaultHalfFov = camera.fov * Math.PI / 360;
  const resize = () => {
    const width = container.clientWidth;
    const height = container.clientHeight;
    if (!width || !height) return;
    camera.aspect = width / height;
    camera.fov = Math.atan(Math.tan(defaultHalfFov) * Math.max(1, height / width)) * 360 / Math.PI;
    camera.updateProjectionMatrix();
    globe.width(width).height(height);
    requestAnimationFrame(updateGlobeDiameter);
    updateRoads(globe.pointOfView(), camera);
  };
  globe.pointOfView({ lat: 27, lng: -77, altitude: 1.75 });
  new ResizeObserver(resize).observe(container);
  // Let the renderer paint the land and ocean before revealing the globe and halo.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    stage.dataset.ready = '';
    loader.hidden = true;
    setRotation(!reducedMotion.matches);
    rotationToggle.hidden = false;
  }));
}

initializeGlobe().catch(error => {
  globe = undefined;
  stage.style.removeProperty('--globe-diameter');
  rotationToggle.hidden = true;
  loader.hidden = true;
  console.error(error);
  showStatus('The globe could not load. You can still explore sites in the details panel.');
});
