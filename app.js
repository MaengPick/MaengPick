/* 학교군 MAP: 전국 학교군 GeoJSON 지도 및 모바일 지도 중심 UI */
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const mapElement = $('map');
  const regionSelect = $('region');
  const officeSelect = $('office');
  const districtSelect = $('district');
  const searchInput = $('search');
  const countText = $('count');
  const detail = $('detail');
  const mapTitle = $('map-title');
  const resetButton = $('reset');
  const statusText = $('map-status');
  const sheet = $('bottom-sheet');
  const sheetToggle = $('sheet-toggle');
  const sheetContent = $('sheet-content');
  const sheetTitle = $('sheet-title');
  const tabDistrict = $('tab-district');
  const tabPlaceholder = $('tab-placeholder');
  const placeholderTitle = $('placeholder-title');
  const placeholderDescription = $('placeholder-description');
  const placeholderIcon = $('placeholder-icon');
  const navItems = [...document.querySelectorAll('.nav-item')];

  if (!window.L || !mapElement) {
    if (countText) countText.textContent = '지도 라이브러리를 불러오지 못했습니다.';
    if (detail) detail.textContent = '인터넷 연결 후 새로고침해 주세요.';
    return;
  }

  const map = L.map('map', { scrollWheelZoom: true, tap: true, zoomControl: true })
    .setView([36.3, 127.8], 7);
  // API 키가 필요 없는 OpenStreetMap 기본 타일을 사용한다.
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  const normalStyle = { color:'#8b806f', weight:1, opacity:.9, fillColor:'#e8dfce', fillOpacity:.40 };
  const selectedStyle = { color:'#8b4d2e', weight:2.5, opacity:1, fillColor:'#d6a56f', fillOpacity:.78 };
  let features = [];
  let filtered = [];
  let districtLayer = null;
  let selectedLayer = null;
  let selectedId = null;
  let layerById = new Map();
  let pinLayer = null;
  let activeTab = 'district';

  const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const props = (feature) => feature && feature.properties ? feature.properties : {};
  const field = (feature, key) => clean(props(feature)[key]);
  const idOf = (feature) => field(feature, 'HAKGUDO_ID');
  const nameOf = (feature) => field(feature, 'HAKGUDO_NM') || '이름 미상 학군';
  // 데이터의 실제 필드명은 EDU_UP_NM이며, 구버전 별칭도 안전하게 지원한다.
  const regionOf = (feature) => field(feature, 'EDU_UP_NM') || field(feature, '시도교육청명') || field(feature, '시도교육청');
  const officeOf = (feature) => field(feature, 'EDU_NM') || field(feature, '교육지원청명') || field(feature, '교육지원청');
  const uniqueSorted = (values) => [...new Set(values.map(clean).filter(Boolean))]
    .sort((a,b) => a.localeCompare(b, 'ko'));
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, ch => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  })[ch]);
  const setStatus = (message, good = true) => {
    statusText.innerHTML = `<span class="status-dot" style="background:${good ? '#6e9a75' : '#bd765d'}"></span>${escapeHtml(message)}`;
  };

  function rowsForRegion() {
    const selected = regionSelect.value;
    return features.filter(f => selected === 'all' || regionOf(f) === selected);
  }
  function rowsForOffice() {
    const selected = officeSelect.value;
    return rowsForRegion().filter(f => selected === 'all' || officeOf(f) === selected);
  }
  function visibleFeatures() {
    const q = clean(searchInput.value).toLocaleLowerCase('ko');
    return rowsForOffice().filter(f => !q || [nameOf(f), officeOf(f), regionOf(f), idOf(f)]
      .some(v => v.toLocaleLowerCase('ko').includes(q)));
  }
  function refreshOffices() {
    const offices = uniqueSorted(rowsForRegion().map(officeOf));
    officeSelect.innerHTML = '<option value="all">전체 교육지원청</option>' + offices.map(v =>
      `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
    officeSelect.disabled = offices.length === 0;
    refreshDistricts();
  }
  function refreshDistricts() {
    filtered = visibleFeatures();
    districtSelect.innerHTML = '<option value="">학교군을 선택하세요</option>' + filtered.map(f =>
      `<option value="${escapeHtml(idOf(f))}">${escapeHtml(nameOf(f))} · ${escapeHtml(officeOf(f))}</option>`).join('');
    districtSelect.disabled = filtered.length === 0;
    // 필터는 목록만 좁힌다. 지도 경계와 현재 선택은 유지한다.
    if (selectedId && filtered.some(f => idOf(f) === selectedId)) districtSelect.value = selectedId;
    else districtSelect.value = '';
    countText.textContent = `${filtered.length.toLocaleString('ko-KR')}개 표시 / 전국 ${features.length.toLocaleString('ko-KR')}개`;
    renderVisibleDistricts();
  }
  function renderVisibleDistricts() {
    // 중요: 시도/교육지원청 필터로 지도 레이어를 제거하지 않는다.
    // 전국 모든 학군은 계속 보이고 클릭할 수 있으며 선택한 학군만 강조한다.
    if (!districtLayer) return;
    districtLayer.eachLayer(layer => {
      layer.setStyle(idOf(layer.feature) === selectedId ? selectedStyle : normalStyle);
    });
  }
  function zoomToRows(rows, maxZoom = 10) {
    const layers = rows.map(f => layerById.get(idOf(f))).filter(Boolean);
    if (!layers.length) return;
    const group = L.featureGroup(layers);
    const bounds = group.getBounds();
    if (bounds.isValid()) map.fitBounds(bounds, { padding:[28,28], maxZoom });
  }
  function showDetail(feature) {
    if (!feature) {
      detail.className = 'detail empty';
      detail.textContent = '지도에서 학교군 경계를 누르거나 목록에서 선택해 주세요.';
      mapTitle.textContent = regionSelect.value === 'all' ? '선택한 학군' : regionSelect.value;
      return;
    }
    detail.className = 'detail';
    detail.innerHTML = `<h3>${escapeHtml(nameOf(feature))}</h3><dl>
      <dt>시도교육청</dt><dd>${escapeHtml(regionOf(feature) || '-')}</dd>
      <dt>교육지원청</dt><dd>${escapeHtml(officeOf(feature) || '-')}</dd>
      <dt>학군 ID</dt><dd>${escapeHtml(field(feature,'HAKGUDO_ID') || '-')}</dd>
      <dt>학군 구분</dt><dd>${escapeHtml(field(feature,'HAKGUDO_GB') || '-')}</dd>
      <dt>기준일</dt><dd>${escapeHtml(field(feature,'BASE_DT') || '-')}</dd></dl>
      <p class="detail-note">제공된 공간정보의 경계를 표시합니다. 학군 점수는 아직 연결되지 않았습니다.</p>`;
    mapTitle.textContent = nameOf(feature);
  }
  function selectFeature(feature, layer, zoomTo, syncFilters = false) {
    if (syncFilters) {
      // 지도에서 다른 지역 학군을 누르면 선택 목록의 시도/교육지원청도 해당 지역으로 맞춘다.
      const region = regionOf(feature);
      const office = officeOf(feature);
      if (region && regionSelect.value !== region) {
        regionSelect.value = region;
        officeSelect.value = 'all';
        refreshOffices();
      }
      if (office && officeSelect.value !== office) {
        officeSelect.value = office;
        refreshDistricts();
      }
    }
    if (selectedLayer) selectedLayer.setStyle(normalStyle);
    selectedId = idOf(feature);
    selectedLayer = layer || layerById.get(selectedId) || null;
    if (selectedLayer) selectedLayer.setStyle(selectedStyle);
    districtSelect.value = selectedId;
    showDetail(feature);
    if (zoomTo && selectedLayer) map.fitBounds(selectedLayer.getBounds(), { padding:[30,30], maxZoom:13 });
    if (window.matchMedia('(max-width: 799px)').matches && sheet.classList.contains('collapsed')) setSheetExpanded(true);
  }
  function clearSelection(updateMap = true) {
    if (selectedLayer) selectedLayer.setStyle(normalStyle);
    selectedLayer = null;
    selectedId = null;
    districtSelect.value = '';
    showDetail(null);
    if (updateMap) renderVisibleDistricts();
  }
  function setActiveTab(tab) {
    activeTab = tab;
    const labels = { district:'학군지', school:'학교', academy:'학원과외', community:'커뮤니티', ai:'AI코디' };
    const descriptions = { school:'학군지별 학교 정보를 확인하는 화면을 준비하고 있습니다.', academy:'주변 학원과 과외 정보를 확인하는 화면을 준비하고 있습니다.', community:'학군지별 소통 공간을 준비하고 있습니다.', ai:'학군지와 교육 정보를 바탕으로 한 AI 코디 기능을 준비하고 있습니다.' };
    navItems.forEach(button => {
      const active = button.dataset.tab === tab;
      button.classList.toggle('active', active);
      if (active) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    });
    tabDistrict.hidden = tab !== 'district';
    tabPlaceholder.hidden = tab === 'district';
    sheetTitle.textContent = tab === 'district' ? '학군지 찾기' : labels[tab];
    if (tab !== 'district') {
      placeholderTitle.textContent = labels[tab];
      placeholderDescription.textContent = descriptions[tab];
      placeholderIcon.textContent = ({school:'▤',academy:'▧',community:'♡',ai:'✧'})[tab];
      setSheetExpanded(true);
    }
  }
  navItems.forEach(button => button.addEventListener('click', () => setActiveTab(button.dataset.tab)));

  function setSheetExpanded(expanded) {
    sheet.classList.toggle('collapsed', !expanded);
    sheetToggle.setAttribute('aria-expanded', String(expanded));
  }

  sheetToggle.addEventListener('click', () => setSheetExpanded(sheet.classList.contains('collapsed')));
  regionSelect.addEventListener('change', () => { clearSelection(false); officeSelect.value = 'all'; refreshOffices(); zoomToRows(rowsForRegion(), 9); });
  officeSelect.addEventListener('change', () => { clearSelection(false); refreshDistricts(); zoomToRows(rowsForOffice(), 11); });
  searchInput.addEventListener('input', () => { refreshDistricts(); });
  districtSelect.addEventListener('change', () => {
    const feature = filtered.find(f => idOf(f) === districtSelect.value);
    if (!feature) { clearSelection(); return; }
    const layer = layerById.get(idOf(feature));
    if (layer && !map.hasLayer(layer)) layer.addTo(map);
    selectFeature(feature, layer, true);
  });
  resetButton.addEventListener('click', () => {
    regionSelect.value = 'all'; officeSelect.value = 'all'; searchInput.value = '';
    clearSelection(false); refreshOffices();
    const bounds = districtLayer && districtLayer.getBounds();
    if (bounds && bounds.isValid()) map.fitBounds(bounds, { padding:[20,20] });
  });

  async function loadData() {
    try {
      // GitHub Pages의 /MaengPick/ 하위 경로에서도 안정적으로 데이터 URL을 계산한다.
      const dataUrl = new URL('data/school-districts.json', document.baseURI);
      const response = await fetch(dataUrl.href, { cache:'no-cache' });
      if (!response.ok) throw new Error(`데이터 파일 요청 실패 (${response.status})`);
      const data = await response.json();
      if (!data || data.type !== 'FeatureCollection' || !Array.isArray(data.features))
        throw new Error('GeoJSON FeatureCollection 형식이 아닙니다.');

      features = data.features.filter(f => f && f.geometry && f.properties && idOf(f));
      if (!features.length) throw new Error('유효한 학교군 데이터가 없습니다.');

      const missingRegion = features.filter(f => !regionOf(f)).length;
      const regions = uniqueSorted(features.map(regionOf));
      if (!regions.length) throw new Error('시도교육청 정보(EDU_UP_NM)가 데이터에 없습니다.');

      layerById = new Map();
      districtLayer = L.geoJSON({ type:'FeatureCollection', features }, {
        style: feature => idOf(feature) === selectedId ? selectedStyle : normalStyle,
        onEachFeature: (feature, layer) => {
          layerById.set(idOf(feature), layer);
          layer.on({
            click: () => selectFeature(feature, layer, false, true),
            mouseover: () => { if (idOf(feature) !== selectedId) layer.setStyle({ weight:2, color:'#6f6659', fillOpacity:.62 }); },
            mouseout: () => { if (idOf(feature) !== selectedId) layer.setStyle(normalStyle); }
          });
        }
      }).addTo(map);

      // 학군별 핀: 각 실제 경계 도형의 bounds 중심에 표시한다.
      // 전국 화면에서는 핀이 겹치지 않도록 확대했을 때만 노출한다.
      pinLayer = L.layerGroup();
      features.forEach(feature => {
        const districtId = idOf(feature);
        const boundary = layerById.get(districtId);
        if (!boundary) return;
        const center = boundary.getBounds().getCenter();
        const icon = L.divIcon({ className:'district-pin-wrap', html:`<span class="district-pin"><span>⌖</span></span>`, iconSize:[30,36], iconAnchor:[15,34] });
        const marker = L.marker(center, { icon, keyboard:true, title:nameOf(feature), riseOnHover:true });
        marker.on('click', () => selectFeature(feature, boundary, true, true));
        pinLayer.addLayer(marker);
      });
      function updatePinVisibility() {
        if (map.getZoom() >= 9) { if (!map.hasLayer(pinLayer)) pinLayer.addTo(map); }
        else if (map.hasLayer(pinLayer)) map.removeLayer(pinLayer);
      }
      map.on('zoomend', updatePinVisibility);
      updatePinVisibility();

      regionSelect.innerHTML = '<option value="all">전국 전체</option>' + regions.map(v =>
        `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join('');
      refreshOffices();
      showDetail(null);
      const bounds = districtLayer.getBounds();
      if (bounds.isValid()) map.fitBounds(bounds, { padding:[18,18] });
      setStatus(`전국 경계 표시 · ${features.length.toLocaleString('ko-KR')}개`, true);
      if (missingRegion) console.warn(`시도교육청 값이 없는 객체 ${missingRegion}개`);
      console.info('학교군 데이터 로딩 완료', { featureCount:features.length, regionCount:regions.length, regions });
      // 모바일 최초 진입에서는 검색 패널을 열어두고, 사용자가 접을 수 있게 한다.
      setSheetExpanded(true);
      setActiveTab('district');
      setTimeout(() => map.invalidateSize(), 150);
    } catch (error) {
      console.error('학교군 데이터 로딩 오류:', error);
      countText.textContent = '데이터 로딩 오류';
      detail.className = 'detail error';
      detail.textContent = `${error.message} 새로고침 후에도 계속되면 개발자 도구 Console을 확인해 주세요.`;
      setStatus('데이터 연결 오류', false);
    }
  }
  loadData();
})();
