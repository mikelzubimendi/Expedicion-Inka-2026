'use strict';

// Subir APP_VERSION al cambiar app.js/styles.css (también en index.html).
// Subir DATA_VERSION al regenerar localidades.geojson.
const APP_VERSION = '20261203c';
const DATA_VERSION = '20261128c';
const DATA_URL = 'localidades.geojson?v=' + DATA_VERSION;
const STREAM_URL = 'https://www.youtube.com/watch?v=CtAJIkQDiyQ';
const THEME_KEY = 'mapa-inka-theme';

const ui = {
  panel: document.getElementById('panel'),
  toggle: document.getElementById('toggle'),
  tabs: document.getElementById('panel-tabs'),
  search: document.getElementById('search'),
  clear: document.getElementById('clear'),
  days: document.getElementById('days'),
  list: document.getElementById('list'),
  count: document.getElementById('count'),
  empty: document.getElementById('empty'),
  reset: document.getElementById('reset'),
  viewMode: document.getElementById('view-mode'),
  viewHint: document.getElementById('view-hint'),
  stats: document.getElementById('stats'),
  statsCards: document.getElementById('stats-cards'),
  statsGroups: document.getElementById('stats-groups'),
  statsTitle: document.getElementById('stats-title'),
  statsChart: document.getElementById('stats-chart'),
  statsNote: document.getElementById('stats-note'),
  words: document.getElementById('words'),
  wordsTitle: document.getElementById('words-title'),
  wordsModes: document.getElementById('words-modes'),
  wordsCloud: document.getElementById('words-cloud'),
  wordsNote: document.getElementById('words-note'),
};

/* ---------------------------------------------------------------------------
 * Tema claro / oscuro
 * ------------------------------------------------------------------------- */

const SUN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const MOON_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/></svg>';

function storedTheme() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch (error) {
    return null;
  }
}

function updateThemeButtons(theme) {
  const isLight = theme === 'light';
  document.querySelectorAll('.theme-button').forEach((button) => {
    button.innerHTML = isLight ? MOON_ICON : SUN_ICON;
    button.setAttribute('aria-label', isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro');
    button.setAttribute('title', isLight ? 'Modo oscuro' : 'Modo claro');
    button.setAttribute('aria-pressed', String(isLight));
  });
}

function applyTheme(theme, persist) {
  const next = theme === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  if (persist) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch (error) {
      /* sin almacenamiento disponible */
    }
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', next === 'light' ? '#f4efe6' : '#08080c');
  updateThemeButtons(next);
}

applyTheme(storedTheme() || 'dark', false);

/* ---------------------------------------------------------------------------
 * Mapa base
 * ------------------------------------------------------------------------- */

const map = L.map('map', {
  zoomControl: false,
  minZoom: 1,
  maxZoom: 18,
  worldCopyJump: true,
}).setView([-38.4, -63.6], 4);

L.control.zoom({ position: 'bottomright' }).addTo(map);
L.control.scale({ position: 'bottomleft', imperial: false }).addTo(map);

const BASE_KEY = 'mapa-inka-base';
const BASE_PARAM = new URLSearchParams(location.search).get('base');
let storedBase = null;
try {
  storedBase = localStorage.getItem(BASE_KEY);
} catch (error) {
  /* sin almacenamiento disponible */
}
const initialBase = ['ign', 'osm', 'sat'].includes(BASE_PARAM)
  ? BASE_PARAM
  : (['ign', 'osm', 'sat'].includes(storedBase) ? storedBase : 'ign');

map.createPane('malvinasPane');
map.getPane('malvinasPane').style.zIndex = 350;
map.getPane('malvinasPane').style.pointerEvents = 'none';

// Opción 2: mapa oficial del IGN. Muestra "Islas Malvinas (Arg.)" y la
// toponimia oficial argentina.
const ignBase = L.tileLayer(
  'https://wms.ign.gob.ar/geoserver/gwc/service/tms/1.0.0/capabaseargenmap@EPSG:3857@png/{z}/{x}/{y}.png',
  {
    tms: true,
    maxZoom: 18,
    maxNativeZoom: 18,
    className: 'dark-tiles',
    attribution: '&copy; <a href="https://www.ign.gob.ar/" target="_blank" rel="noopener">Argenmap v2 · IGN</a>',
  }
);

// Opción 4: OpenStreetMap + etiqueta propia sobre las islas. La etiqueta tapa
// el rótulo "Falkland Islands" de las teselas base.
const osmBase = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  className: 'dark-tiles',
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
});

const MALVINAS_LABELS = {
  3: { lat: -50.4, lon: -58.8, width: 92, height: 44 },
  4: { lat: -50.8, lon: -58.8, width: 112, height: 52 },
  5: { lat: -51.6, lon: -58.8, width: 132, height: 64 },
  6: { lat: -51.6, lon: -58.8, width: 164, height: 78 },
  7: { lat: -51.7, lon: -58.8, width: 200, height: 96 },
  8: { lat: -51.7, lon: -58.8, width: 238, height: 114 },
  9: { lat: -51.7, lon: -58.8, width: 276, height: 132 },
  10: { lat: -51.7, lon: -58.8, width: 300, height: 144 },
};

const malvinasOverlay = L.marker([-51.7, -59.0], {
  pane: 'malvinasPane',
  interactive: false,
  keyboard: false,
  icon: L.divIcon({
    className: 'malvinas-marker',
    html: '<div class="malvinas-panel"><strong>Islas Malvinas</strong><span>Argentina</span></div>',
    iconSize: [0, 0],
  }),
});

function updateMalvinasOverlay() {
  const panel = malvinasOverlay.getElement()?.querySelector('.malvinas-panel');
  if (!panel) return;
  const config = MALVINAS_LABELS[map.getZoom()];
  if (!config) {
    panel.style.display = 'none';
    return;
  }
  panel.style.display = 'flex';
  panel.style.width = config.width + 'px';
  panel.style.height = config.height + 'px';
  malvinasOverlay.setLatLng([config.lat, config.lon]);
}

malvinasOverlay.on('add', updateMalvinasOverlay);
map.on('zoomend', updateMalvinasOverlay);

const osmBaseWithLabel = L.layerGroup([osmBase, malvinasOverlay]);

const satellite = L.tileLayer(
  'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
  {
    maxZoom: 18,
    attribution: 'Imágenes &copy; <a href="https://www.esri.com" target="_blank" rel="noopener">Esri</a>, Maxar, Earthstar Geographics',
  }
);

const bases = { ign: ignBase, osm: osmBaseWithLabel, sat: satellite };
bases[initialBase].addTo(map);

L.control.layers({
  'IGN (oficial)': ignBase,
  'OSM (etiqueta)': osmBaseWithLabel,
  'Satélite': satellite,
}, null, {
  position: 'topright',
  collapsed: true,
}).addTo(map);

map.on('baselayerchange', (event) => {
  const key = event.layer === ignBase ? 'ign' : event.layer === osmBaseWithLabel ? 'osm' : 'sat';
  try {
    localStorage.setItem(BASE_KEY, key);
  } catch (error) {
    /* sin almacenamiento disponible */
  }
});

// El caché del IGN tiene problemas por encima de z8 en la zona de Malvinas.
// Al acercarse a las islas se usan teselas z8 ampliadas para no mostrar
// teselas de otra región.
function updateIgnNativeZoom() {
  const nearFalklands = map.getCenter().distanceTo(L.latLng(-51.7, -59.0)) < 900000;
  const nativeZoom = nearFalklands ? 8 : 18;
  if (ignBase.options.maxNativeZoom !== nativeZoom) {
    ignBase.options.maxNativeZoom = nativeZoom;
    if (map.hasLayer(ignBase)) ignBase.redraw();
  }
}

map.on('moveend zoomend', updateIgnNativeZoom);
updateIgnNativeZoom();

const ThemeToggle = L.Control.extend({
  options: { position: 'topright' },
  onAdd() {
    const container = L.DomUtil.create('div', 'leaflet-bar theme-control');
    const button = L.DomUtil.create('button', 'theme-button', container);
    button.type = 'button';
    updateThemeButtons(document.documentElement.dataset.theme);
    button.addEventListener('click', () => {
      applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light', true);
    });
    L.DomEvent.disableClickPropagation(container);
    L.DomEvent.disableScrollPropagation(container);
    return container;
  },
});

new ThemeToggle().addTo(map);
updateThemeButtons(document.documentElement.dataset.theme);

/* ---------------------------------------------------------------------------
 * Capa de marcadores
 * ------------------------------------------------------------------------- */

const canCluster = typeof L.markerClusterGroup === 'function';
const canHeat = typeof L.heatLayer === 'function';
const VIEW_KEY = 'mapa-inka-view';

const clusterLayer = canCluster
  ? L.markerClusterGroup({
      showCoverageOnHover: false,
      spiderfyOnMaxZoom: true,
      maxClusterRadius: 48,
      iconCreateFunction(cluster) {
        const count = cluster.getChildCount();
        const size = count < 10 ? 34 : count < 50 ? 40 : 46;
        return L.divIcon({
          html: '<span>' + count + '</span>',
          className: 'cluster',
          iconSize: L.point(size, size),
        });
      },
    })
  : null;

const plainLayer = L.layerGroup();

const heatLayer = canHeat
  ? L.heatLayer([], {
      radius: 26,
      blur: 20,
      // Leaflet.heat atenúa los puntos a medida que se aleja el mapa. Con un
      // maxZoom alto, la vista inicial (zoom ~5) y "Ver todo" (zoom ~2) quedan
      // todas con la opacidad mínima y el mapa deja de distinguir densidades.
      maxZoom: 2,
      minOpacity: 0.2,
      gradient: {
        0.0: '#2b6cff',
        0.3: '#00d4ff',
        0.5: '#2bff88',
        0.7: '#ffd24a',
        0.9: '#ff7a2e',
        1.0: '#ff2e63',
      },
    })
  : null;

function storedView() {
  try {
    const value = localStorage.getItem(VIEW_KEY);
    return value === 'cluster' || value === 'points' || value === 'heat' ? value : null;
  } catch (error) {
    return null;
  }
}

function defaultView() {
  if (canCluster) return 'cluster';
  return canHeat ? 'heat' : 'points';
}

let viewMode = storedView();
if (viewMode === 'cluster' && !canCluster) viewMode = canHeat ? 'heat' : 'points';
if (viewMode === 'heat' && !canHeat) viewMode = canCluster ? 'cluster' : 'points';
if (!viewMode) viewMode = defaultView();
let markers = viewMode === 'cluster' ? clusterLayer : plainLayer;
if (viewMode === 'heat') {
  heatLayer.addTo(map);
} else {
  markers.addTo(map);
}

/* ---------------------------------------------------------------------------
 * Utilidades
 * ------------------------------------------------------------------------- */

function normalize(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function formatCoords(lat, lng) {
  return lat.toFixed(4) + ', ' + lng.toFixed(4);
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesSearch(key, query) {
  const tokens = normalize(query).split(/\s+/).filter(Boolean);
  return tokens.every((token) => {
    const pattern = new RegExp('(^|[\\s@.,;:()\\-])' + escapeRegExp(token));
    return pattern.test(key);
  });
}

function searchScore(place, query) {
  const needle = normalize(query);
  const bareNeedle = needle.replace(/^@/, '');
  const name = normalize(place.name);
  if (name === needle) return 0;
  if (name.startsWith(needle)) return 1;
  if (name.split(/\s+/).some((word) => word.startsWith(needle))) return 2;
  if (normalize(place.province).startsWith(needle)) return 3;
  if (normalize(place.country).startsWith(needle)) return 4;
  if (place.people.some((person) => normalize(person.usuario).replace(/^@/, '').startsWith(bareNeedle))) return 5;
  return 6;
}

function mapPadding() {
  const desktop = window.matchMedia('(min-width: 900px)').matches;
  const panel = ui.panel.getBoundingClientRect();

  if (desktop) {
    return {
      paddingTopLeft: L.point(Math.min(panel.width + 40, window.innerWidth * 0.5), 24),
      paddingBottomRight: L.point(24, 24),
    };
  }

  const panelHeight = ui.panel.classList.contains('is-collapsed')
    ? panel.height
    : Math.min(panel.height, window.innerHeight * 0.55);

  return {
    paddingTopLeft: L.point(16, 16),
    paddingBottomRight: L.point(16, panelHeight + 20),
  };
}

function popupPadding() {
  const desktop = window.matchMedia('(min-width: 900px)').matches;
  if (desktop) {
    return {
      topLeft: L.point(24, 24),
      bottomRight: L.point(24, 24),
    };
  }
  const sheet = ui.panel.getBoundingClientRect().height;
  return {
    topLeft: L.point(16, 70),
    bottomRight: L.point(16, sheet + 24),
  };
}

function updatePopupPaddings() {
  const padding = popupPadding();
  for (const place of places) {
    const popup = place.marker && place.marker.getPopup();
    if (!popup) continue;
    popup.options.autoPanPaddingTopLeft = padding.topLeft;
    popup.options.autoPanPaddingBottomRight = padding.bottomRight;
  }
}

const HOME_BOUNDS = L.latLngBounds([-56.5, -76], [-20, -50]);

function homePlaces() {
  const inside = places.filter((place) => HOME_BOUNDS.contains([place.lat, place.lng]));
  return inside.length >= places.length * 0.8 ? inside : places;
}

function fitPlaces(target, animate) {
  if (!target.length) return;
  const bounds = L.latLngBounds(target.map((place) => [place.lat, place.lng]));
  const options = Object.assign({ maxZoom: 10 }, mapPadding());
  if (animate) {
    map.flyToBounds(bounds, Object.assign({ duration: 0.9 }, options));
  } else {
    map.fitBounds(bounds, options);
  }
}

function fitHomePlaces(animate) {
  fitPlaces(homePlaces(), animate);
}

function fitAllPlaces(animate) {
  const visible = places.filter((place) => place.onMap);
  fitPlaces(visible.length ? visible : places, animate);
}

function zoomForPlace(place) {
  if (place.tipo === 'pais') return 4;
  if (place.tipo === 'provincia' || place.tipo === 'region') return 5;
  return 12;
}

/* ---------------------------------------------------------------------------
 * Estado
 * ------------------------------------------------------------------------- */

let places = [];
let activePlace = null;
let totalPeople = 0;
let activeDay = '';
let activeTab = 'map';
let statsGroup = 'provincia';
let wordsMode = 'all';
let wordCountsByLabel = new Map();
let wordsResizeTimer = 0;
let dataError = '';
let locationWords = new Set();
let usernameWords = new Set();

function personHasDay(person, day) {
  if (!day) return true;
  if (Array.isArray(person.dias) && person.dias.length) return person.dias.includes(day);
  if (person.dia) return person.dia === day;
  // Datos antiguos sin día: se muestran en todos los filtros.
  return true;
}

function placePeople(place) {
  return place.people.filter((person) => personHasDay(person, activeDay));
}

function placeKeyForDay(place, day) {
  if (!day) return place.key;
  const parts = [place.name, place.province, place.country];
  for (const person of place.people) {
    if (!personHasDay(person, day)) continue;
    parts.push(person.usuario);
    const comments = person.comentariosPorDia && person.comentariosPorDia[day];
    if (comments && comments.length) {
      parts.push(...comments);
    } else {
      parts.push(person.mensaje, ...person.comentarios);
    }
  }
  return normalize(parts.join(' '));
}

function personComments(person) {
  if (activeDay && person.comentariosPorDia && person.comentariosPorDia[activeDay]) {
    return person.comentariosPorDia[activeDay];
  }
  return person.mensaje ? [person.mensaje, ...person.comentarios] : person.comentarios;
}

/* ---------------------------------------------------------------------------
 * Mapa de densidad
 * ------------------------------------------------------------------------- */

function heatPoints() {
  const rows = [];
  let max = 0;
  for (const place of places) {
    if (!place.onMap) continue;
    const count = placePeople(place).length;
    if (!count) continue;
    rows.push([place.lat, place.lng, count]);
    if (count > max) max = count;
  }
  // Escala logarítmica: la mayoría de los lugares tiene un solo oyente y con
  // una escala lineal quedarían casi al mismo peso que las ciudades grandes.
  const scale = Math.log1p(max || 1);
  return rows.map(([lat, lng, count]) => [lat, lng, Math.log1p(count) / scale]);
}

function updateHeat() {
  if (!heatLayer) return;
  heatLayer.setLatLngs(heatPoints());
}

/* ---------------------------------------------------------------------------
 * Datos de oyentes
 * ------------------------------------------------------------------------- */

function normalizePerson(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const usuario = typeof raw.Usuario === 'string' ? raw.Usuario.trim() : '';
  const mensaje = typeof raw.Mensaje === 'string' ? raw.Mensaje.trim() : '';
  const comentarios = Array.isArray(raw.Comentarios)
    ? raw.Comentarios.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim())
    : [];
  const dia = typeof raw.Dia === 'string' ? raw.Dia.trim() : '';
  const dias = Array.isArray(raw.Dias)
    ? raw.Dias.filter((item) => typeof item === 'string' && item.trim()).map((item) => item.trim())
    : [];
  const comentariosPorDia = {};
  if (raw.ComentariosPorDia && typeof raw.ComentariosPorDia === 'object') {
    for (const [key, value] of Object.entries(raw.ComentariosPorDia)) {
      if (!Array.isArray(value)) continue;
      const items = value
        .filter((item) => typeof item === 'string' && item.trim())
        .map((item) => item.trim());
      if (items.length) comentariosPorDia[key] = items;
    }
  }
  if (!usuario && !mensaje && comentarios.length === 0) return null;
  return { usuario, mensaje, comentarios, dia, dias, comentariosPorDia };
}

function readPeople(properties) {
  if (Array.isArray(properties.Oyentes)) {
    return properties.Oyentes.map(normalizePerson).filter(Boolean);
  }

  // Compatibilidad con el formato anterior (un usuario por feature).
  const legacy = [];
  if (properties.Usuario || properties.Comentario) {
    legacy.push({
      usuario: typeof properties.Usuario === 'string' ? properties.Usuario : '',
      mensaje: typeof properties.Comentario === 'string' ? properties.Comentario : '',
      comentarios: [],
      dia: '',
      dias: [],
      comentariosPorDia: {},
    });
  }
  return legacy;
}

/* ---------------------------------------------------------------------------
 * Popups y filas de la lista
 * ------------------------------------------------------------------------- */

function buildPopup(place) {
  const root = document.createElement('div');
  root.className = 'popup';
  const peopleList = placePeople(place);

  const title = document.createElement('h2');
  title.className = 'popup__title';
  title.textContent = place.name;

  const subtitleParts = [];
  if (place.tipo === 'pais') {
    subtitleParts.push('País');
  } else if (place.tipo === 'provincia') {
    subtitleParts.push('Provincia');
    if (place.country) subtitleParts.push(place.country);
  } else {
    if (place.province && normalize(place.province) !== normalize(place.name)) subtitleParts.push(place.province);
    if (place.country && normalize(place.country) !== normalize(place.name)) subtitleParts.push(place.country);
  }

  const subtitle = document.createElement('p');
  subtitle.className = 'popup__subtitle';
  subtitle.textContent = subtitleParts.join(', ') || 'Argentina';

  const meta = document.createElement('p');
  meta.className = 'popup__meta';
  if (peopleList.length === 0) {
    meta.textContent = activeDay ? 'Sin oyentes ese día' : 'Sin oyentes registrados';
  } else {
    meta.textContent = peopleList.length + (peopleList.length === 1 ? ' oyente del stream' : ' oyentes del stream') +
      (activeDay ? ' · ' + activeDay : '');
  }

  const people = document.createElement('div');
  people.className = 'popup__people';
  for (const person of peopleList) {
    const block = document.createElement('div');
    block.className = 'person';

    const user = document.createElement('p');
    user.className = 'person__user';
    user.textContent = person.usuario || 'Anónimo';
    block.appendChild(user);

    if (activeDay) {
      for (const comment of personComments(person)) {
        const paragraph = document.createElement('p');
        paragraph.className = 'person__comment';
        paragraph.textContent = comment;
        block.appendChild(paragraph);
      }
    } else {
      const dayKeys = (person.dias && person.dias.length)
        ? person.dias
        : Object.keys(person.comentariosPorDia || {});
      const grouped = dayKeys.length > 1 && Object.keys(person.comentariosPorDia || {}).length > 0;

      if (grouped) {
        for (const day of dayKeys) {
          const comments = person.comentariosPorDia[day] || [];
          if (!comments.length) continue;
          const heading = document.createElement('p');
          heading.className = 'person__day';
          heading.textContent = day;
          block.appendChild(heading);
          for (const comment of comments) {
            const paragraph = document.createElement('p');
            paragraph.className = 'person__comment';
            paragraph.textContent = comment;
            block.appendChild(paragraph);
          }
        }
      } else {
        if (person.mensaje) {
          const message = document.createElement('p');
          message.className = 'person__message';
          message.textContent = person.mensaje;
          block.appendChild(message);
        }

        for (const comment of person.comentarios) {
          const paragraph = document.createElement('p');
          paragraph.className = 'person__comment';
          paragraph.textContent = comment;
          block.appendChild(paragraph);
        }
      }
    }

    people.appendChild(block);
  }

  const coords = document.createElement('p');
  coords.className = 'popup__coords';
  coords.textContent = formatCoords(place.lat, place.lng);

  const links = document.createElement('p');
  links.className = 'popup__links';

  const google = document.createElement('a');
  google.href = 'https://www.google.com/maps/search/?api=1&query=' + place.lat + ',' + place.lng;
  google.target = '_blank';
  google.rel = 'noopener';
  google.textContent = 'Google Maps';

  const osmLink = document.createElement('a');
  osmLink.href = 'https://www.openstreetmap.org/?mlat=' + place.lat + '&mlon=' + place.lng +
    '#map=12/' + place.lat + '/' + place.lng;
  osmLink.target = '_blank';
  osmLink.rel = 'noopener';
  osmLink.textContent = 'OpenStreetMap';

  links.append(google, document.createTextNode(' · '), osmLink);

  root.append(title, subtitle, meta);
  if (peopleList.length) root.appendChild(people);
  root.append(coords, links);
  return root;
}

function peopleSummary(place) {
  const peopleList = placePeople(place);
  if (!peopleList.length) return activeDay ? 'Sin oyentes ese día' : 'Sin oyentes';
  if (peopleList.length <= 2) {
    return peopleList.map((person) => person.usuario || 'Anónimo').join(', ');
  }
  return peopleList.length + ' oyentes';
}

function createRow(place) {
  const item = document.createElement('li');

  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'place';
  button.title = place.name;

  const dot = document.createElement('span');
  dot.className = 'place__dot';
  dot.setAttribute('aria-hidden', 'true');

  const body = document.createElement('span');
  body.className = 'place__body';

  const name = document.createElement('span');
  name.className = 'place__name';
  name.textContent = place.name;

  const meta = document.createElement('span');
  meta.className = 'place__meta';
  const metaParts = [];
  if (place.tipo === 'pais') {
    metaParts.push('País');
  } else if (place.tipo === 'provincia') {
    metaParts.push('Provincia');
  } else if (place.province && normalize(place.province) !== normalize(place.name)) {
    metaParts.push(place.province);
  } else if (place.country && normalize(place.country) !== normalize(place.name)) {
    metaParts.push(place.country);
  }
  metaParts.push(peopleSummary(place));
  meta.textContent = metaParts.join(' · ');
  place.metaParts = metaParts.slice(0, -1);
  place.metaEl = meta;

  body.append(name, meta);
  button.append(dot, body);

  button.addEventListener('click', () => {
    setActive(place);
    focusPlace(place);
  });

  button.addEventListener('mouseenter', () => highlight(place, true));
  button.addEventListener('mouseleave', () => highlight(place, false));
  button.addEventListener('focus', () => highlight(place, true));
  button.addEventListener('blur', () => highlight(place, false));

  item.appendChild(button);
  place.row = item;
  place.button = button;
  return item;
}

function updateRow(place) {
  if (!place.metaEl) return;
  const parts = (place.metaParts || []).concat(peopleSummary(place));
  place.metaEl.textContent = parts.join(' · ');
}

/* ---------------------------------------------------------------------------
 * Interacciones
 * ------------------------------------------------------------------------- */

function highlight(place, on) {
  place.button.classList.toggle('is-hover', on);
  if (!place.onMap) return;
  place.marker.setStyle({ weight: on ? 3 : 1.5 });
  place.marker.setRadius(on ? 9 : 6);
}

function setActive(place) {
  if (activePlace && activePlace !== place) {
    activePlace.button.classList.remove('is-active');
  }
  activePlace = place;
  place.button.classList.add('is-active');
  place.row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

let pendingPopup = null;

function collapsePanelOnMobile() {
  if (window.matchMedia('(min-width: 900px)').matches) return;
  if (ui.panel.classList.contains('is-collapsed')) return;
  ui.panel.classList.add('is-collapsed');
  ui.toggle.setAttribute('aria-expanded', 'false');
  ui.toggle.setAttribute('aria-label', 'Mostrar la lista de localidades');
  updatePopupPaddings();
  updateSheetOffset();
}

function focusPlace(place) {
  collapsePanelOnMobile();
  // En el mapa de densidad no hay marcadores: volvemos a puntos para abrir el
  // popup, sin pisar la preferencia de vista guardada por el usuario.
  if (viewMode === 'heat') setViewMode('points', false);
  if (pendingPopup) {
    map.off('moveend', pendingPopup);
    pendingPopup = null;
  }

  const zoom = Math.max(map.getZoom(), zoomForPlace(place));
  const target = [place.lat, place.lng];
  let center = L.latLng(target);

  if (!window.matchMedia('(min-width: 900px)').matches) {
    // En celular el panel tapa la mitad inferior: centramos el punto un poco
    // más arriba para que el popup no quede debajo de la hoja.
    const sheet = ui.panel.getBoundingClientRect().height;
    center = map.unproject(map.project(target, zoom).add([0, sheet / 2]), zoom);
  }

  const openPopup = () => {
    pendingPopup = null;
    place.marker.openPopup();
  };

  const openWhenReady = () => {
    const current = map.getCenter();
    const sameCenter = Math.abs(current.lat - center.lat) < 0.000001 &&
      Math.abs(current.lng - center.lng) < 0.000001;
    if (sameCenter && map.getZoom() === zoom) {
      openPopup();
      return;
    }
    // Abrimos el popup cuando termina el movimiento para que Leaflet calcule
    // bien el auto-pan, sobre todo con listas largas de oyentes.
    pendingPopup = openPopup;
    map.once('moveend', openPopup);
    map.flyTo(center, zoom, { duration: 0.7 });
  };

  if (typeof markers.zoomToShowLayer === 'function') {
    markers.zoomToShowLayer(place.marker, openWhenReady);
  } else {
    openWhenReady();
  }
}

function setViewMode(mode, persist) {
  let nextMode = mode;
  if (nextMode === 'cluster' && !canCluster) nextMode = canHeat ? 'heat' : 'points';
  if (nextMode === 'heat' && !canHeat) nextMode = canCluster ? 'cluster' : 'points';
  if (nextMode !== 'cluster' && nextMode !== 'points' && nextMode !== 'heat') nextMode = 'points';

  const nextLayer = nextMode === 'cluster' ? clusterLayer : nextMode === 'points' ? plainLayer : null;

  if (nextLayer && nextLayer !== markers) {
    for (const place of places) {
      if (!place.marker) continue;
      if (clusterLayer) clusterLayer.removeLayer(place.marker);
      plainLayer.removeLayer(place.marker);
      if (place.onMap) nextLayer.addLayer(place.marker);
    }
    if (map.hasLayer(markers)) map.removeLayer(markers);
    nextLayer.addTo(map);
    markers = nextLayer;
  } else if (nextLayer && nextLayer === markers && !map.hasLayer(markers)) {
    markers.addTo(map);
  }

  if (nextMode === 'heat') {
    if (map.hasLayer(markers)) map.removeLayer(markers);
    updateHeat();
    if (heatLayer && !map.hasLayer(heatLayer)) heatLayer.addTo(map);
  } else if (heatLayer && map.hasLayer(heatLayer)) {
    map.removeLayer(heatLayer);
  }

  viewMode = nextMode;

  if (ui.viewMode) {
    ui.viewMode.querySelectorAll('.view-mode__btn').forEach((button) => {
      const on = button.dataset.mode === viewMode;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
      if (button.dataset.mode === 'cluster') {
        button.disabled = !canCluster;
        if (!canCluster) button.title = 'El agrupamiento no está disponible';
      }
      if (button.dataset.mode === 'heat') {
        button.disabled = !canHeat;
        if (!canHeat) button.title = 'El mapa de densidad no está disponible';
      }
    });
  }
  if (ui.viewHint) ui.viewHint.hidden = viewMode !== 'heat';

  if (persist) {
    try {
      localStorage.setItem(VIEW_KEY, viewMode);
    } catch (error) {
      /* sin almacenamiento disponible */
    }
  }
}

function applyFilter(query) {
  const needle = normalize(query);
  let visible = 0;
  let visiblePeople = 0;

  for (const place of places) {
    const dayMatches = !activeDay || placePeople(place).length > 0;
    const searchKey = activeDay ? placeKeyForDay(place, activeDay) : place.key;
    const matches = dayMatches && (needle === '' || matchesSearch(searchKey, query));
    place.row.hidden = !matches;
    place.score = (matches && needle !== '') ? searchScore(place, query) : 0;
    updateRow(place);

    if (matches) {
      if (!place.onMap) {
        markers.addLayer(place.marker);
        place.onMap = true;
      }
      visible += 1;
      visiblePeople += placePeople(place).length;
    } else if (place.onMap) {
      markers.removeLayer(place.marker);
      place.onMap = false;
      if (activePlace === place) {
        place.button.classList.remove('is-active');
        activePlace = null;
      }
    }
  }

  if (needle === '' && !activeDay) {
    ui.count.textContent = places.length + ' lugares · ' + totalPeople + ' oyentes';
  } else if (needle === '') {
    ui.count.textContent = visible + ' lugares · ' + visiblePeople + ' oyentes · ' + activeDay;
  } else {
    ui.count.textContent = visible + ' de ' + places.length + ' lugares';
  }

  const ordered = places.slice().sort((a, b) => {
    if (a.row.hidden !== b.row.hidden) return a.row.hidden ? 1 : -1;
    return (a.score - b.score) || a.name.localeCompare(b.name, 'es');
  });
  for (const place of ordered) ui.list.appendChild(place.row);

  ui.empty.hidden = visible !== 0;
  ui.clear.hidden = needle === '';
  if (viewMode === 'heat') updateHeat();
}

function clearFilter() {
  ui.search.value = '';
  applyFilter('');
}

function setDay(day) {
  activeDay = day;
  ui.days.querySelectorAll('.day').forEach((button) => {
    const on = button.dataset.day === day;
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', String(on));
  });
  applyFilter(ui.search.value);
  if (activeTab === 'stats') renderStats();
  if (activeTab === 'words') renderWords();
  if (activePlace && activePlace.onMap && viewMode !== 'heat') {
    activePlace.marker.closePopup();
    activePlace.marker.openPopup();
  }
}

function collectDays() {
  const seen = new Set();
  for (const place of places) {
    for (const person of place.people) {
      for (const day of (person.dias && person.dias.length ? person.dias : [person.dia])) {
        if (day) seen.add(day);
      }
    }
  }
  return Array.from(seen).sort((a, b) => {
    const na = Number((a.match(/\d+/) || [99])[0]);
    const nb = Number((b.match(/\d+/) || [99])[0]);
    return na - nb || a.localeCompare(b, 'es');
  });
}

function buildDayFilter(days, videos) {
  const titles = {};
  for (const video of videos || []) {
    if (video && video.dia && video.titulo) titles[video.dia] = video.titulo;
  }

  ui.days.textContent = '';
  for (const day of [''].concat(days)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day';
    button.dataset.day = day;
    button.textContent = day || 'Todos';
    if (day && titles[day]) {
      button.title = titles[day];
      button.setAttribute('aria-label', 'Filtrar por ' + titles[day]);
    }
    const on = day === activeDay;
    button.classList.toggle('is-active', on);
    button.setAttribute('aria-pressed', String(on));
    button.addEventListener('click', () => setDay(day));
    ui.days.appendChild(button);
  }
}

/* ---------------------------------------------------------------------------
 * Estadísticas
 * ------------------------------------------------------------------------- */

const STAT_GROUPS = {
  provincia: 'Oyentes por provincia',
  localidad: 'Oyentes por localidad',
  pais: 'Oyentes por país',
  dia: 'Oyentes por día',
};
const STAT_PLACE_LIMIT = 15;

function personDayList(person) {
  if (Array.isArray(person.dias) && person.dias.length) return person.dias;
  return person.dia ? [person.dia] : [];
}

function statsProvince(place) {
  if (place.country !== 'Argentina') return null;
  if (place.tipo === 'provincia') return place.name || place.province || null;
  return place.province || 'Sin provincia';
}

function statsLabel(place, group) {
  if (group === 'provincia') return statsProvince(place);
  if (group === 'localidad') {
    return place.tipo === 'pais' || place.tipo === 'provincia' ? null : place.name;
  }
  if (group === 'pais') return place.country || 'Sin país';
  return null;
}

function statsBuckets(group) {
  if (group === 'dia') {
    const counts = new Map();
    for (const place of places) {
      for (const person of place.people) {
        for (const day of personDayList(person)) {
          counts.set(day, (counts.get(day) || 0) + 1);
        }
      }
    }
    const entries = [];
    for (const day of collectDays()) {
      if (counts.has(day)) entries.push([day, counts.get(day)]);
    }
    return { entries, total: entries.length };
  }

  const counts = new Map();
  for (const place of places) {
    const label = statsLabel(place, group);
    if (!label) continue;
    const count = placePeople(place).length;
    if (!count) continue;
    counts.set(label, (counts.get(label) || 0) + count);
  }

  const all = Array.from(counts.entries()).sort((a, b) => {
    return (b[1] - a[1]) || a[0].localeCompare(b[0], 'es');
  });
  const entries = group === 'localidad' ? all.slice(0, STAT_PLACE_LIMIT) : all;
  return { entries, total: all.length };
}

function renderStatsCards() {
  let people = 0;
  let placeCount = 0;
  const provinces = new Set();
  const countries = new Set();

  for (const place of places) {
    const count = placePeople(place).length;
    if (!count) continue;
    people += count;
    placeCount += 1;
    if (place.country) countries.add(place.country);
    const province = statsProvince(place);
    if (province) provinces.add(province);
  }

  const cards = [
    { value: people, label: 'Oyentes' },
    { value: placeCount, label: 'Lugares' },
    { value: provinces.size, label: 'Provincias' },
    { value: countries.size, label: 'Países' },
  ];

  ui.statsCards.textContent = '';
  for (const card of cards) {
    const el = document.createElement('div');
    el.className = 'stat-card';
    const value = document.createElement('span');
    value.className = 'stat-card__value';
    value.textContent = card.value.toLocaleString('es-AR');
    const label = document.createElement('span');
    label.className = 'stat-card__label';
    label.textContent = card.label;
    el.append(value, label);
    ui.statsCards.appendChild(el);
  }
}

function statsNoteText(total, shown) {
  const notes = [];
  if (statsGroup === 'provincia') {
    notes.push('Solo se cuentan los lugares de Argentina.');
  } else if (statsGroup === 'localidad') {
    notes.push(shown < total
      ? 'Se muestran los ' + shown + ' lugares con más oyentes de ' + total + '.'
      : 'Se muestran los ' + total + ' lugares con oyentes.');
    notes.push('No se incluyen las menciones que solo indicaron una provincia.');
  } else if (statsGroup === 'pais') {
    notes.push('Países con oyentes registrados.');
  } else if (statsGroup === 'dia') {
    notes.push('Cada oyente cuenta en cada día en que participó.');
    if (activeDay) notes.push('El día seleccionado está resaltado.');
  }
  if (activeDay && statsGroup !== 'dia') notes.push('Filtro activo: ' + activeDay + '.');
  return notes.join(' ');
}

function renderStats() {
  if (!ui.statsChart) return;
  renderStatsCards();

  ui.statsTitle.textContent = STAT_GROUPS[statsGroup] || STAT_GROUPS.provincia;
  if (activeDay && statsGroup !== 'dia') {
    const suffix = document.createElement('span');
    suffix.textContent = ' · ' + activeDay;
    ui.statsTitle.appendChild(suffix);
  }

  const buckets = statsBuckets(statsGroup);
  ui.statsChart.textContent = '';

  if (!buckets.entries.length) {
    const empty = document.createElement('p');
    empty.className = 'stats__empty';
    empty.textContent = dataError
      ? 'No se pudieron cargar los datos.'
      : places.length
        ? 'No hay oyentes para este filtro.'
        : 'Cargando estadísticas…';
    ui.statsChart.appendChild(empty);
    ui.statsNote.textContent = '';
    return;
  }

  const max = buckets.entries.reduce((top, entry) => Math.max(top, entry[1]), 0) || 1;
  const fragment = document.createDocumentFragment();

  for (const [label, value] of buckets.entries) {
    const row = document.createElement('div');
    row.className = 'bar';
    row.setAttribute('role', 'listitem');
    row.setAttribute('aria-label', label + ': ' + value + (value === 1 ? ' oyente' : ' oyentes'));
    if (statsGroup === 'dia' && label === activeDay) row.classList.add('is-active');

    const name = document.createElement('span');
    name.className = 'bar__label';
    name.textContent = label;
    name.title = label;

    const track = document.createElement('span');
    track.className = 'bar__track';
    track.setAttribute('aria-hidden', 'true');
    const fill = document.createElement('span');
    fill.className = 'bar__fill';
    fill.style.width = Math.max(2, Math.round((value / max) * 100)) + '%';
    track.appendChild(fill);

    const amount = document.createElement('span');
    amount.className = 'bar__value';
    amount.textContent = value.toLocaleString('es-AR');

    row.append(name, track, amount);
    fragment.appendChild(row);
  }

  ui.statsChart.appendChild(fragment);
  ui.statsNote.textContent = statsNoteText(buckets.total, buckets.entries.length);
}

function setTab(tab) {
  activeTab = tab === 'stats' ? 'stats' : tab === 'words' ? 'words' : 'map';

  if (ui.tabs) {
    ui.tabs.querySelectorAll('.panel__tab').forEach((button) => {
      const on = button.dataset.tab === activeTab;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
  }

  if (ui.panel) ui.panel.classList.toggle('is-secondary', activeTab !== 'map');
  if (ui.stats) ui.stats.hidden = activeTab !== 'stats';
  if (ui.words) ui.words.hidden = activeTab !== 'words';
  if (activeTab === 'stats') renderStats();
  else if (activeTab === 'words') renderWords();
  updateSheetOffset();
}

function setStatsGroup(group) {
  statsGroup = STAT_GROUPS[group] ? group : 'provincia';

  if (ui.statsGroups) {
    ui.statsGroups.querySelectorAll('.stats__group-btn').forEach((button) => {
      const on = button.dataset.group === statsGroup;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
  }

  renderStats();
}

/* ---------------------------------------------------------------------------
 * Nube de palabras
 * ------------------------------------------------------------------------- */

const WORD_LIMIT = 50;
const WORD_CONCEPT_LIMIT = 40;
const WORD_COLORS = 8;
const WORD_MIN_LENGTH = 4;
const WORD_MAX_LENGTH = 24;

// Palabras vacías, conectores, saludos y términos genéricos del chat. Se
// comparan sin acentos y en minúsculas.
const STOPWORDS = new Set(`
a al algo algun alguna algunas alguno algunos ante antes aqui asi aun bajo bien cada como con contra cual cuales cuando de del desde donde dos el ella ellas ello ellos en entre era eramos eran eras eres es esa esas ese eso esos esta estaba estado estais estamos estan estar estas este esto estos estoy fue fueron ha habia han has hasta hay la las le les lo los mas me mi mis mucho mucha muchas muchos muy nada ni no nos nosotros o os otra otras otro otros para pero poco por porque que quien quienes se sea segun ser si sin sobre sois somos son soy su sus tal tambien tan te tengo ti tiene tienen todo toda todos todas tu tus un una uno unos vos vosotros y ya yo
dia dias buenas buenos buen buena bueno hola holaa holis saludo saludos gracias felicitaciones felicidades aguante vamos vamo equipo genio genia genios grande grandes abrazo abrazos beso besos fuerza excelente exelente increible hermoso hermosa lindo linda emocion emocionante orgullo presente aca ahi alli alla hoy manana ayer ahora siempre nunca gente chicos chicas amigos familia casa ver viendo visto mirando escuchando escucho escucha audio sonido senal transmision streaming stream youtube vivo viva vivan dale jaja jajaja jajajaja jeje ok buenisimo espectacular maravilloso precioso tremendo capo capos crack idolo idola idolos comparto compartiendo acompanando acompanamos seguimos siguiendo conectado conectados trabajo trabajando trabajan hacer hacen hace haciendo hice hizo conocer conociendo quiero queremos puedo pueden podemos poder saber saben decir dice dicen comentario comentarios mensaje mensajes pregunta preguntas respuesta respuestas video videos canal programa entrevista hablar hablando contar contando mostrar mostrando pasar pasando lugar lugares sitio sitios parte cosa cosas momento vez veces forma manera tema temas gran pcia caba cute like yellow ciw ipp guille guillermo fede federico mayra maira aylen paula luis jose flor dario maria martin esposito guillermina emilio mili nancy carlos daniel diego laura sofia lucia valentina nicolas nico santi ramiro joaquin agustin agustina camila julieta martina saludame saludamefede interesante encanta genial exitos compartir puede ustedes nuestra nuestros nuestro tanto pasion experiencia esperando verlos sigan nacional gratuita explicacion fundacion microfono ano anos veo van amo importante mejor solo total totales justo paso encontrar cerca mientras cuanto tiempo muestren seguir maravilla super campana negro metal estudiar cuantos profe estudiantes felicito impresionante gusta viendolos arriba ojala aprender primer profesional profesionales escuchar ultimo jornada estuve valle espero habla sigo pongan porfa conocimiento pasado miro hagan suerte usan azara favor encontraron encuentran laburo bravo mira remera capital hicieron pasa vemos despues tener conoce cuenten personas seria tierra provincia pais ciudad pueblo localidad zona region fuerte amar amor conductora manden monton sabe termine vida viene clase corto dios encontrado ipem jajajaja poner quimivil visitar
`.trim().split(/\s+/));

// Variantes que se agrupan en un mismo concepto.
const CONCEPT_ALIASES = {
  arqueologia: 'arqueologia',
  arqueologico: 'arqueologia',
  arqueologica: 'arqueologia',
  arqueologos: 'arqueologia',
  arqueologas: 'arqueologia',
  arqueologo: 'arqueologia',
  arqueologa: 'arqueologia',
  aribalo: 'aribalo',
  aribalos: 'aribalo',
  ciencia: 'ciencia',
  ciencias: 'ciencia',
  cientifico: 'cientifico',
  cientifica: 'cientifico',
  cientificos: 'cientifico',
  cientificas: 'cientifico',
  universidad: 'universidad',
  universidades: 'universidad',
  historia: 'historia',
  historico: 'historia',
  historica: 'historia',
  historicos: 'historia',
  historicas: 'historia',
  inca: 'inca',
  incas: 'inca',
  inka: 'inca',
  inkas: 'inca',
  incaico: 'inca',
  incaica: 'inca',
  excavacion: 'excavacion',
  excavaciones: 'excavacion',
  excavar: 'excavar',
  excavando: 'excavar',
  excavaron: 'excavar',
  excava: 'excavar',
  museo: 'museo',
  museos: 'museo',
  investigacion: 'investigacion',
  investigaciones: 'investigacion',
  antropologia: 'antropologia',
  antropologo: 'antropologia',
  antropologa: 'antropologia',
  antropologos: 'antropologia',
  ceramica: 'ceramica',
  ceramico: 'ceramica',
  ceramicos: 'ceramica',
  ceramicas: 'ceramica',
  textil: 'textil',
  textiles: 'textil',
  momia: 'momia',
  momias: 'momia',
  fardo: 'fardo',
  fardos: 'fardo',
  shincal: 'shincal',
  shinkal: 'shincal',
  astronomia: 'astronomia',
  astronomico: 'astronomia',
  astronomica: 'astronomia',
  ritual: 'ritual',
  rituales: 'ritual',
  cultura: 'cultura',
  cultural: 'cultura',
  culturales: 'cultura',
  ancestro: 'ancestro',
  ancestros: 'ancestro',
  ancestral: 'ancestro',
  ancestrales: 'ancestro',
  yacimiento: 'yacimiento',
  yacimientos: 'yacimiento',
  expedicion: 'expedicion',
  expediciones: 'expedicion',
  hallazgo: 'hallazgo',
  hallazgos: 'hallazgo',
  escuela: 'escuela',
  escuelas: 'escuela',
  publica: 'publica',
  publicas: 'publica',
  pucara: 'pucara',
  pucaras: 'pucara',
  quipu: 'quipu',
  quipus: 'quipu',
  resto: 'resto',
  restos: 'resto',
  cuadricula: 'cuadricula',
  cuadriculas: 'cuadricula',
  dron: 'dron',
  drones: 'dron',
  camara: 'camara',
  camaras: 'camara',
  plano: 'plano',
  planos: 'plano',
  muro: 'muro',
  muros: 'muro',
  recinto: 'recinto',
  recintos: 'recinto',
  piedra: 'piedra',
  piedras: 'piedra',
  adobe: 'adobe',
  adobes: 'adobe',
  vasija: 'vasija',
  vasijas: 'vasija',
  fragmento: 'fragmento',
  fragmentos: 'fragmento',
  hueso: 'hueso',
  huesos: 'hueso',
  litico: 'litico',
  liticos: 'litico',
  metalurgia: 'metalurgia',
  orfebreria: 'orfebreria',
  textileria: 'textileria',
  cesteria: 'cesteria',
  pintura: 'pintura',
  grabado: 'grabado',
  petroglifo: 'petroglifo',
  geoglifo: 'geoglifo',
  andeneria: 'andeneria',
  terraza: 'terraza',
  terrazas: 'terraza',
  acequia: 'acequia',
  acequias: 'acequia',
  solsticio: 'solsticio',
  equinoccio: 'equinoccio',
  arqueoastronomia: 'arqueoastronomia',
  conservacion: 'conservacion',
  restauracion: 'restauracion',
  comunidad: 'comunidad',
  comunidades: 'comunidad',
  territorio: 'territorio',
  territorios: 'territorio',
  originario: 'originario',
  originarios: 'originario',
  originaria: 'originario',
  originarias: 'originario',
  derecho: 'derecho',
  derechos: 'derecho',
  tumba: 'tumba',
  tumbas: 'tumba',
  entierro: 'entierro',
  entierros: 'entierro',
  ofrenda: 'ofrenda',
  ofrendas: 'ofrenda',
  vivienda: 'vivienda',
  viviendas: 'vivienda',
  cantera: 'cantera',
  canteras: 'cantera',
  camino: 'camino',
  caminos: 'camino',
  profundidad: 'profundidad',
  colegio: 'colegio',
  colegios: 'colegio',
  becario: 'becario',
  becaria: 'becario',
  becarios: 'becario',
  doctor: 'doctor',
  doctora: 'doctor',
};

const CONCEPT_LABELS = {
  arqueologia: 'arqueología',
  aribalo: 'aríbalo',
  belen: 'Belén',
  ciencia: 'ciencia',
  cientifico: 'científicos',
  universidad: 'universidad',
  conicet: 'CONICET',
  historia: 'historia',
  inca: 'incas',
  quechua: 'quechua',
  andino: 'andino',
  andes: 'Andes',
  excavacion: 'excavación',
  excavar: 'excavar',
  patrimonio: 'patrimonio',
  museo: 'museo',
  investigacion: 'investigación',
  antropologia: 'antropología',
  ceramica: 'cerámica',
  textil: 'textil',
  momia: 'momias',
  fardo: 'fardos',
  shincal: 'Shincal',
  arquitectura: 'arquitectura',
  astronomia: 'astronomía',
  calendario: 'calendario',
  ritual: 'ritual',
  cultura: 'cultura',
  identidad: 'identidad',
  memoria: 'memoria',
  legado: 'legado',
  ancestro: 'ancestros',
  origen: 'origen',
  evidencia: 'evidencia',
  datacion: 'datación',
  carbono: 'carbono',
  estratigrafia: 'estratigrafía',
  yacimiento: 'yacimiento',
  expedicion: 'expedición',
  hallazgo: 'hallazgo',
  educacion: 'educación',
  escuela: 'escuela',
  publica: 'pública',
  quilmes: 'Quilmes',
  londres: 'Londres',
  catamarca: 'Catamarca',
  rioja: 'La Rioja',
  pucara: 'pucará',
  quipu: 'quipu',
  unlp: 'UNLP',
  resto: 'restos',
  cuadricula: 'cuadrícula',
  dron: 'dron',
  camara: 'cámara',
  lidar: 'LiDAR',
  plano: 'plano',
  muro: 'muros',
  recinto: 'recinto',
  piedra: 'piedras',
  adobe: 'adobe',
  vasija: 'vasijas',
  fragmento: 'fragmento',
  hueso: 'huesos',
  litico: 'lítico',
  obsidiana: 'obsidiana',
  metalurgia: 'metalurgia',
  orfebreria: 'orfebrería',
  textileria: 'textilería',
  cesteria: 'cestería',
  pintura: 'pintura',
  grabado: 'grabado',
  petroglifo: 'petroglifo',
  geoglifo: 'geoglifo',
  andeneria: 'andenería',
  terraza: 'terrazas',
  acequia: 'acequia',
  solsticio: 'solsticio',
  equinoccio: 'equinoccio',
  arqueoastronomia: 'arqueoastronomía',
  conservacion: 'conservación',
  restauracion: 'restauración',
  comunidad: 'comunidad',
  territorio: 'territorio',
  originario: 'originarios',
  derecho: 'derechos',
  tumba: 'tumba',
  entierro: 'entierro',
  ofrenda: 'ofrenda',
  vivienda: 'vivienda',
  cantera: 'cantera',
  camino: 'camino',
  profundidad: 'profundidad',
  colegio: 'colegio',
  becario: 'becarios',
  doctor: 'doctor',
};

const CONCEPTS = new Set(Object.keys(CONCEPT_LABELS));

function wordTokens(text) {
  return String(text).match(/\p{L}+/gu) || [];
}

function normalizeWord(raw) {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function collapseRepeats(word) {
  return word.replace(/(.)\1{2,}/g, '$1');
}

function cleanCommentText(text) {
  return String(text)
    .replace(/https?:\/\/\S+|www\.\S+/gi, ' ')
    .replace(/@[\w.-]+/g, ' ')
    .replace(/UC[\w-]{10,}\/(?:(?!UC)[\w-])+/g, ' ')
    .replace(/[\w-]{28,}/g, ' ');
}

function collectWordVocabulary() {
  const locations = new Set();
  const usernames = new Set();

  const addWords = (set, text, minLength) => {
    for (const raw of wordTokens(text)) {
      const word = collapseRepeats(normalizeWord(raw));
      if (word.length >= minLength) set.add(word);
    }
  };

  for (const place of places) {
    addWords(locations, place.name, 3);
    addWords(locations, place.province, 3);
    addWords(locations, place.country, 3);
    for (const person of place.people) {
      addWords(usernames, person.usuario.replace(/^@/, ''), 4);
    }
  }

  locationWords = locations;
  usernameWords = usernames;
}

function personWordComments(person) {
  const message = (person.mensaje || '').trim();
  const result = [];
  const seen = new Set();

  const add = (text) => {
    const value = typeof text === 'string' ? text.trim() : '';
    if (!value || value === message || seen.has(value)) return;
    seen.add(value);
    result.push(value);
  };

  if (activeDay) {
    if (person.comentariosPorDia && person.comentariosPorDia[activeDay]) {
      for (const comment of person.comentariosPorDia[activeDay]) add(comment);
      return result;
    }
    if (!personHasDay(person, activeDay)) return result;
    for (const comment of person.comentarios) add(comment);
    return result;
  }

  if (person.comentariosPorDia) {
    for (const comments of Object.values(person.comentariosPorDia)) {
      for (const comment of comments) add(comment);
    }
  }
  for (const comment of person.comentarios) add(comment);
  return result;
}

function buildWords() {
  const counts = new Map();
  const displays = new Map();
  let commentCount = 0;

  for (const place of places) {
    for (const person of place.people) {
      if (activeDay && !personHasDay(person, activeDay)) continue;
      for (const comment of personWordComments(person)) {
        commentCount += 1;
        const cleaned = cleanCommentText(comment);

        for (const raw of wordTokens(cleaned)) {
          const word = collapseRepeats(normalizeWord(raw));
          if (word.length < WORD_MIN_LENGTH || word.length > WORD_MAX_LENGTH) continue;
          if (STOPWORDS.has(word)) continue;
          if (word.startsWith('saluda')) continue;
          if (/^(ja|je|ji|jo|ju)+$/.test(word)) continue;

          const canonical = CONCEPT_ALIASES[word] || word;
          const concept = CONCEPTS.has(canonical);

          if (!concept) {
            if (usernameWords.has(word) || locationWords.has(word)) continue;
            if (!/[aeiou]/.test(word)) continue;
            if (/[bcdfghjklmnpqrstvwxyz]{4,}/.test(word)) continue;
            if (/[wkxz]/.test(word)) continue;
          }

          counts.set(canonical, (counts.get(canonical) || 0) + 1);
          if (!displays.has(canonical)) displays.set(canonical, raw.toLowerCase());
        }
      }
    }
  }

  return { counts, displays, commentCount };
}

// El tamaño de cada palabra depende solo de sus menciones: las más repetidas
// ocupan más espacio. La escala con raíz cuadrada evita que una palabra muy
// frecuente opaque al resto.
function wordSize(count, min, max) {
  if (max <= min) return 24;
  const ratio = Math.sqrt(Math.max(0, count - min) / (max - min));
  return 12 + ratio * 30;
}

function wordColorIndex(key) {
  let hash = 0;
  const text = String(key);
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  }
  return hash % WORD_COLORS;
}

function wordColor(key) {
  return 'var(--cloud-' + (wordColorIndex(key) + 1) + ')';
}

function wordsCloudHeight(width) {
  return Math.round(Math.min(600, Math.max(420, width * 1.65)));
}

function decorateWordSpans() {
  if (!ui.wordsCloud) return;

  for (const span of ui.wordsCloud.querySelectorAll('span.word')) {
    const count = wordCountsByLabel.get(span.textContent);
    span.setAttribute('role', 'listitem');
    if (count == null) continue;

    const title = span.textContent + ' · ' + count + (count === 1 ? ' mención' : ' menciones');
    span.title = title;
    span.setAttribute('aria-label', title);
  }
}

function renderWordsFallback(selected, min, max) {
  ui.wordsCloud.classList.add('is-fallback');
  ui.wordsCloud.style.height = '';
  ui.wordsCloud.textContent = '';

  const fragment = document.createDocumentFragment();
  selected.forEach((item, index) => {
    const word = document.createElement('span');
    word.className = 'word' + (item.concept ? ' word--concept' : '');
    word.textContent = item.label;
    word.style.fontSize = wordSize(item.count, min, max).toFixed(1) + 'px';
    word.style.color = wordColor(item.key);
    if (index >= 3 && item.key.length <= 9 && wordColorIndex(item.key) % 3 === 0) {
      word.classList.add('word--vertical');
    }

    const title = item.label + ' · ' + item.count + (item.count === 1 ? ' mención' : ' menciones');
    word.title = title;
    word.setAttribute('role', 'listitem');
    word.setAttribute('aria-label', title);
    fragment.appendChild(word);
  });

  ui.wordsCloud.appendChild(fragment);
}

function renderWords() {
  if (!ui.wordsCloud) return;

  const { counts, displays, commentCount } = buildWords();
  const conceptOnly = wordsMode === 'concepts';

  const entries = Array.from(counts.entries())
    .map(([key, count]) => {
      const concept = CONCEPTS.has(key);
      return {
        key,
        count,
        concept,
        label: concept ? (CONCEPT_LABELS[key] || key) : (displays.get(key) || key),
      };
    })
    .filter((item) => !conceptOnly || item.concept)
    .sort((a, b) => (b.count - a.count) || a.label.localeCompare(b.label, 'es'));

  const selected = entries.slice(0, conceptOnly ? WORD_CONCEPT_LIMIT : WORD_LIMIT);

  ui.wordsTitle.textContent = conceptOnly ? 'Conceptos más mencionados' : 'Palabras más mencionadas';
  if (activeDay) {
    const suffix = document.createElement('span');
    suffix.textContent = ' · ' + activeDay;
    ui.wordsTitle.appendChild(suffix);
  }

  const notes = [];
  notes.push(commentCount + (commentCount === 1 ? ' comentario analizado' : ' comentarios analizados'));
  notes.push(activeDay ? 'de ' + activeDay + '.' : 'de todos los días.');
  notes.push('El tamaño refleja la cantidad de menciones.');
  notes.push('Se quitaron artículos, conectores, saludos y palabras genéricas.');
  if (conceptOnly) {
    notes.push('Solo se muestran términos de arqueología, ciencia, historia y la expedición.');
  }
  ui.wordsNote.textContent = notes.join(' ');

  ui.wordsCloud.classList.remove('is-fallback', 'is-empty');
  ui.wordsCloud.textContent = '';

  if (!selected.length) {
    ui.wordsCloud.classList.add('is-empty');
    ui.wordsCloud.style.height = '';
    const empty = document.createElement('p');
    empty.className = 'stats__empty';
    empty.textContent = dataError
      ? 'No se pudieron cargar los datos.'
      : places.length
        ? 'No hay palabras para este filtro.'
        : 'Cargando nube de palabras…';
    ui.wordsCloud.appendChild(empty);
    return;
  }

  const max = selected[0].count || 1;
  const min = selected[selected.length - 1].count || 1;
  const width = ui.wordsCloud.clientWidth || 340;
  const height = wordsCloudHeight(width);

  wordCountsByLabel = new Map(selected.map((item) => [item.label, item.count]));
  ui.wordsCloud.style.height = height + 'px';

  if (typeof WordCloud !== 'function' || !WordCloud.isSupported) {
    renderWordsFallback(selected, min, max);
    return;
  }

  if (WordCloud.stop) WordCloud.stop();

  WordCloud(ui.wordsCloud, {
    list: selected.map((item) => [item.label, item.count, item.key, item.concept ? 1 : 0]),
    fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
    weightFactor: (count) => wordSize(count, min, max),
    color: (word, weight, fontSize, distance, theta, extra) => {
      return wordColor(extra && extra[0] ? extra[0] : word);
    },
    fontWeight: (word, weight, fontSize, extra) => (extra && extra[1] ? 800 : 600),
    classes: (word, weight, fontSize, extra) => {
      return 'word' + (extra && extra[1] ? ' word--concept' : '');
    },
    gridSize: 7,
    minSize: 0,
    rotateRatio: 0.34,
    minRotation: -Math.PI / 2,
    maxRotation: -Math.PI / 2,
    rotationSteps: 1,
    shape: 'circle',
    ellipticity: Math.min(1.65, Math.max(1, height / width)),
    shuffle: false,
    drawOutOfBound: false,
    // No conviene activar shrinkToFit: con una función de tamaño mínimo puede
    // reintentar sin fin y colgar la pestaña. Las palabras que no entran se
    // omiten, y el límite de palabras mantiene la nube despejada.
    shrinkToFit: false,
    clearCanvas: true,
    backgroundColor: 'transparent',
  });

  // La librería pinta el fondo del contenedor; se restaura para que siga
  // viéndose el fondo suave definido en la hoja de estilos.
  ui.wordsCloud.style.backgroundColor = '';
}

function setWordsMode(mode) {
  wordsMode = mode === 'concepts' ? 'concepts' : 'all';

  if (ui.wordsModes) {
    ui.wordsModes.querySelectorAll('.words__mode').forEach((button) => {
      const on = button.dataset.mode === wordsMode;
      button.classList.toggle('is-active', on);
      button.setAttribute('aria-pressed', String(on));
    });
  }

  renderWords();
}

// Mantiene los controles de Leaflet por encima de la hoja inferior en celulares.
function updateSheetOffset() {
  document.documentElement.style.setProperty('--sheet-offset', ui.panel.offsetHeight + 16 + 'px');
}

if ('ResizeObserver' in window) {
  new ResizeObserver(updateSheetOffset).observe(ui.panel);
}
window.addEventListener('resize', updateSheetOffset);
updateSheetOffset();

/* ---------------------------------------------------------------------------
 * Carga de datos
 * ------------------------------------------------------------------------- */

function showError(message) {
  dataError = message;
  ui.count.textContent = 'No se pudieron cargar los datos';
  ui.empty.hidden = false;
  ui.empty.textContent = message;
  ui.list.hidden = true;
  if (activeTab === 'stats') renderStats();
  if (activeTab === 'words') renderWords();
}

function init(data) {
  dataError = '';
  const features = Array.isArray(data.features) ? data.features : [];

  const points = features.filter((feature) => {
    return feature &&
      feature.geometry &&
      feature.geometry.type === 'Point' &&
      Array.isArray(feature.geometry.coordinates) &&
      feature.geometry.coordinates.length >= 2;
  });

  if (!points.length) {
    showError('El archivo localidades.geojson no contiene puntos para mostrar.');
    return;
  }

  const fragment = document.createDocumentFragment();

  places = points
    .map((feature) => {
      const lng = Number(feature.geometry.coordinates[0]);
      const lat = Number(feature.geometry.coordinates[1]);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

      const properties = feature.properties || {};
      const name = String(
        properties.Lugar || properties.Nombre || properties.name || 'Lugar sin nombre'
      ).trim();
      const province = String(properties.Provincia || properties.provincia || '').trim();
      const country = String(properties.Pais || properties.pais || 'Argentina').trim();
      const tipo = String(properties.Tipo || properties.tipo || 'localidad').trim();
      const people = readPeople(properties);

      const key = normalize([
        name,
        province,
        country,
        ...people.flatMap((person) => [
          person.usuario,
          person.mensaje,
          ...person.comentarios,
        ]),
      ].join(' '));

      return { name, province, country, tipo, people, lat, lng, key, onMap: false };
    })
    .filter(Boolean)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  totalPeople = places.reduce((total, place) => total + place.people.length, 0);
  collectWordVocabulary();

  const metadata = data.metadata && typeof data.metadata === 'object' ? data.metadata : {};
  const days = Array.isArray(metadata.dias) && metadata.dias.length ? metadata.dias : collectDays();
  buildDayFilter(days, metadata.videos);

  for (const place of places) {
    place.marker = L.circleMarker([place.lat, place.lng], {
      className: 'dot',
      radius: 6,
      color: '#ffc7b8',
      weight: 1.5,
      fillColor: '#ff4d2e',
      fillOpacity: 0.95,
    });

    const padding = popupPadding();
    place.marker.bindPopup(() => buildPopup(place), {
      closeButton: true,
      maxWidth: 330,
      autoPanPaddingTopLeft: padding.topLeft,
      autoPanPaddingBottomRight: padding.bottomRight,
    });

    place.marker.on('click', () => {
      setActive(place);
      collapsePanelOnMobile();
    });
    place.marker.on('mouseover', () => highlight(place, true));
    place.marker.on('mouseout', () => highlight(place, false));

    markers.addLayer(place.marker);
    place.onMap = true;

    fragment.appendChild(createRow(place));
  }

  ui.list.appendChild(fragment);
  ui.count.textContent = places.length + ' lugares · ' + totalPeople + ' oyentes';
  updatePopupPaddings();
  updateHeat();
  fitHomePlaces(false);
  if (activeTab === 'stats') renderStats();
  if (activeTab === 'words') renderWords();
}

/* ---------------------------------------------------------------------------
 * Eventos de la interfaz
 * ------------------------------------------------------------------------- */

ui.search.addEventListener('input', (event) => applyFilter(event.target.value));

ui.search.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    const first = places.find((place) => !place.row.hidden);
    if (first) {
      setActive(first);
      focusPlace(first);
    }
  } else if (event.key === 'Escape') {
    clearFilter();
  }
});

ui.clear.addEventListener('click', () => {
  clearFilter();
  ui.search.focus();
});

ui.reset.addEventListener('click', () => {
  clearFilter();
  fitAllPlaces(true);
});

ui.toggle.addEventListener('click', () => {
  const collapsed = ui.panel.classList.toggle('is-collapsed');
  ui.toggle.setAttribute('aria-expanded', String(!collapsed));
  ui.toggle.setAttribute('aria-label', collapsed ? 'Mostrar la lista de localidades' : 'Ocultar la lista de localidades');
  updatePopupPaddings();
});

if (ui.viewMode) {
  ui.viewMode.querySelectorAll('.view-mode__btn').forEach((button) => {
    button.addEventListener('click', () => setViewMode(button.dataset.mode, true));
  });
}
setViewMode(viewMode, false);

if (ui.tabs) {
  ui.tabs.querySelectorAll('.panel__tab').forEach((button) => {
    button.addEventListener('click', () => setTab(button.dataset.tab));
  });
}

if (ui.statsGroups) {
  ui.statsGroups.querySelectorAll('.stats__group-btn').forEach((button) => {
    button.addEventListener('click', () => setStatsGroup(button.dataset.group));
  });
}

if (ui.wordsModes) {
  ui.wordsModes.querySelectorAll('.words__mode').forEach((button) => {
    button.addEventListener('click', () => setWordsMode(button.dataset.mode));
  });
}

if (ui.wordsCloud) {
  ui.wordsCloud.addEventListener('wordclouddrawn', decorateWordSpans);
  ui.wordsCloud.addEventListener('wordcloudstop', decorateWordSpans);
}

window.addEventListener('resize', () => {
  if (activeTab !== 'words') return;
  window.clearTimeout(wordsResizeTimer);
  wordsResizeTimer = window.setTimeout(() => {
    if (activeTab === 'words') renderWords();
  }, 180);
});

/* ---------------------------------------------------------------------------
 * Arranque
 * ------------------------------------------------------------------------- */

if (location.protocol === 'file:') {
  showError('Abrí el sitio desde un servidor local (por ejemplo: python3 -m http.server) o publicalo en GitHub Pages.');
} else {
  fetch(DATA_URL)
    .then((response) => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.json();
    })
    .then(init)
    .catch(() => {
      showError('No se pudo leer localidades.geojson. Verificá que el archivo esté junto a index.html.');
    });
}
