export function createSitePanel(sites, onSelect) {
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
    onSelect(sites.find(site => site.id === picker.value));
  });

  function setPanelExpanded(expanded) {
    panel.toggleAttribute('data-expanded', expanded);
    panelToggle.setAttribute('aria-expanded', String(expanded));
    panelToggle.setAttribute('aria-label', expanded ? 'Hide site details' : 'Show site details');
  }

  panelToggle.addEventListener('click', () => setPanelExpanded(!panel.hasAttribute('data-expanded')));

  return function showSite(site, expand) {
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
    if (expand) setPanelExpanded(true);
  };
}
