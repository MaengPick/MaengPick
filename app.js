// 학교군 MAP - GeoJSON 경계 표시 및 학군 선택
// 데이터: data/school-districts.json (GeoJSON, EPSG:4326)

const map = L.map('map', {
  scrollWheelZoom: true,
  tap: true
}).setView([36.3, 127.8], 7);

// 밝고 절제된 지도 바탕
L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors &copy; CARTO'
}).addTo(map);

const regionSelect = document.getElementById('region');
const officeSelect = document.getElementById('office');
const districtSelect = document.getElementById('district');
const searchInput = document.getElementById('search');
const countText = document.getElementById('count');
const detail = document.getElementById('detail');
const mapTitle = document.getElementById('map-title');
const resetButton = document.getElementById('reset');

let features = [];
let filtered = [];
let districtLayer = null;
let selectedLayer = null;
let selectedId = null;

const normalStyle = {
  color: '#8b806f',
  weight: 1,
  opacity: 0.85,
  fillColor: '#e8dfce',
  fillOpacity: 0.48
};

const selectedStyle = {
  color: '#8b4d2e',
  weight: 2.5,
  opacity: 1,
  fillColor: '#d6a56f',
  fillOpacity: 0.78
};

function props(feature) {
  return feature.properties || {};
}

function field(feature, key) {
  return props(feature)[key] ?? '';
}

function uniqueSorted(items) {
  return [...new Set(items.filter(v => v !== '' && v != null))]
    .sort((a, b) => String(a).localeCompare(String(b), 'ko'));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function idOf(feature) {
  return String(field(feature, 'HAKGUDO_ID'));
}

function nameOf(feature) {
  return String(field(feature, 'HAKGUDO_NM') || '이름 미상 학군');
}

function regionOf(feature) {
  return String(field(feature, 'EDU_UP_NM') || '');
}

function officeOf(feature) {
  return String(field(feature, 'EDU_NM') || '');
}

function featureStyle(feature) {
  return idOf(feature) === selectedId ? selectedStyle : normalStyle;
}

function currentRegionRows() {
  return features.filter(f =>
    regionSelect.value === 'all' || regionOf(f) === regionSelect.value
  );
}

function currentOfficeRows() {
  return currentRegionRows().filter(f =>
    officeSelect.value === 'all' || officeOf(f) === officeSelect.value
  );
}

function refreshOffices() {
  const offices = uniqueSorted(currentRegionRows().map(officeOf));
  officeSelect.innerHTML =
    '<option value="all">전체 교육지원청</option>' +
    offices.map(v =>
      `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`
    ).join('');
  officeSelect.disabled = offices.length === 0;
  refreshDistricts();
}

function refreshDistricts() {
  const rows = currentOfficeRows();
  const q = searchInput.value.trim().toLocaleLowerCase();
  filtered = rows.filter(f =>
    !q || [nameOf(f), officeOf(f), regionOf(f), idOf(f)]
      .some(v => String(v).toLocaleLowerCase().includes(q))
  );

  districtSelect.innerHTML =
    '<option value="">학군을 선택하세요</option>' +
    filtered.map(f =>
      `<option value="${escapeHtml(idOf(f))}">${escapeHtml(nameOf(f))}</option>`
    ).join('');

  districtSelect.disabled = filtered.length === 0;

  if (selectedId && !filtered.some(f => idOf(f) === selectedId)) {
    clearSelection(false);
  } else if (selectedId) {
    districtSelect.value = selectedId;
  }

  updateCount();
  renderVisibleDistricts();
}

function applySearch() {
  refreshDistricts();
}

function updateCount() {
  countText.textContent =
    `검색 결과 ${filtered.length.toLocaleString()}개 / 전체 ${features.length.toLocaleString()}개`;
}

function renderVisibleDistricts() {
  if (!districtLayer) return;
  const visibleIds = new Set(filtered.map(idOf));
  districtLayer.eachLayer(layer => {
    const id = idOf(layer.feature);
    const visible = visibleIds.has(id);
    if (visible) {
      layer.setStyle(featureStyle(layer.feature));
      layer.setStyle({ opacity: 1, fillOpacity: id === selectedId ? 0.78 : 0.48 });
      if (!map.hasLayer(layer)) layer.addTo(map);
    } else if (map.hasLayer(layer)) {
      map.removeLayer(layer);
    }
  });
}

function showDetail(feature) {
  if (!feature) {
    detail.className = 'detail empty';
    detail.textContent = '지도에서 학군을 누르거나 목록에서 선택하면 상세 정보가 표시됩니다.';
    mapTitle.textContent =
      regionSelect.value === 'all' ? '전국 학군 지도' : regionSelect.value;
    return;
  }

  const p = props(feature);
  detail.className = 'detail';
  detail.innerHTML = `
    <h3>${escapeHtml(nameOf(feature))}</h3>
    <dl>
      <dt>시도교육청</dt><dd>${escapeHtml(regionOf(feature) || '-')}</dd>
      <dt>교육지원청</dt><dd>${escapeHtml(officeOf(feature) || '-')}</dd>
      <dt>학군 ID</dt><dd>${escapeHtml(field(feature, 'HAKGUDO_ID') || '-')}</dd>
      <dt>학군 구분</dt><dd>${escapeHtml(field(feature, 'HAKGUDO_GB') || '-')}</dd>
      <dt>기준일</dt><dd>${escapeHtml(field(feature, 'BASE_DT') || '-')}</dd>
    </dl>
    <p class="detail-note">학군 경계는 제공된 공간정보를 기반으로 표시합니다. 학군 점수는 추후 데이터 연결 시 반영됩니다.</p>
  `;
  mapTitle.textContent = nameOf(feature);
}

function selectFeature(feature, layer, zoomTo = false) {
  selectedId = idOf(feature);

  if (selectedLayer && districtLayer) {
    districtLayer.resetStyle(selectedLayer);
  }
  selectedLayer = layer || null;

  if (selectedLayer) selectedLayer.setStyle(selectedStyle);
  districtSelect.value = selectedId;
  showDetail(feature);

  if (zoomTo && selectedLayer) {
    map.fitBounds(selectedLayer.getBounds(), { padding: [24, 24], maxZoom: 13 });
  }
}

function clearSelection(updateMap = true) {
  selectedId = null;
  if (selectedLayer && districtLayer) {
    districtLayer.resetStyle(selectedLayer);
  }
  selectedLayer = null;
  districtSelect.value = '';
  showDetail(null);
  if (updateMap) renderVisibleDistricts();
}

function onEachDistrict(feature, layer) {
  layer.on({
    click: () => {
      selectFeature(feature, layer, false);
    },
    mouseover: () => {
      if (idOf(feature) !== selectedId) {
        layer.setStyle({ weight: 2, color: '#6f6659', fillOpacity: 0.68 });
      }
    },
    mouseout: () => {
      if (idOf(feature) !== selectedId && districtLayer) {
        districtLayer.resetStyle(layer);
      }
    }
  });
}

regionSelect.addEventListener('change', () => {
  officeSelect.value = 'all';
  clearSelection(false);
  refreshOffices();
});

officeSelect.addEventListener('change', () => {
  clearSelection(false);
  refreshDistricts();
});

districtSelect.addEventListener('change', () => {
  const feature = filtered.find(f => idOf(f) === districtSelect.value);
  if (!feature) {
    clearSelection();
    return;
  }
  const layer = districtLayer.getLayers().find(l => idOf(l.feature) === idOf(feature));
  if (layer && !map.hasLayer(layer)) layer.addTo(map);
  selectFeature(feature, layer, true);
});

searchInput.addEventListener('input', applySearch);

resetButton.addEventListener('click', () => {
  regionSelect.value = 'all';
  officeSelect.value = 'all';
  searchInput.value = '';
  clearSelection(false);
  map.setView([36.3, 127.8], 7);
  refreshOffices();
});

fetch('data/school-districts.json')
  .then(response => {
    if (!response.ok) throw new Error('학교군 경계 데이터 파일을 불러오지 못했습니다.');
    return response.json();
  })
  .then(data => {
    if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features)) {
      throw new Error('GeoJSON 형식이 올바르지 않습니다.');
    }

    features = data.features.filter(f => f && f.geometry && f.properties);
    districtLayer = L.geoJSON(data, {
      style: featureStyle,
      onEachFeature: onEachDistrict
    }).addTo(map);

    regionSelect.innerHTML =
      '<option value="all">전국 전체</option>' +
      uniqueSorted(features.map(regionOf)).map(v =>
        `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`
      ).join('');

    refreshOffices();
    showDetail(null);

    const bounds = districtLayer.getBounds();
    if (bounds.isValid()) map.fitBounds(bounds, { padding: [12, 12] });
  })
  .catch(error => {
    countText.textContent = '데이터 로딩 오류';
    detail.className = 'detail error';
    detail.textContent = error.message;
    console.error(error);
  });
