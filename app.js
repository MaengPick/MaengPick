const map = L.map('map', { scrollWheelZoom: true }).setView([36.3, 127.8], 7);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const regionSelect = document.getElementById('region');
const officeSelect = document.getElementById('office');
const districtSelect = document.getElementById('district');
const searchInput = document.getElementById('search');
const countText = document.getElementById('count');
const detail = document.getElementById('detail');
const mapTitle = document.getElementById('map-title');

let records = [];
let filtered = [];

function uniqueSorted(items) {
  return [...new Set(items)].sort((a, b) => a.localeCompare(b, 'ko'));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;',
    '"': '&quot;', "'": '&#39;'
  })[ch]);
}

function currentRegionRows() {
  return records.filter(r =>
    regionSelect.value === 'all' ||
    r.시도교육청명 === regionSelect.value
  );
}

function currentOfficeRows() {
  return currentRegionRows().filter(r =>
    officeSelect.value === 'all' ||
    r.교육지원청명 === officeSelect.value
  );
}

function refreshOffices() {
  const offices = uniqueSorted(
    currentRegionRows().map(r => r.교육지원청명)
  );

  officeSelect.innerHTML =
    '<option value="all">전체 교육지원청</option>' +
    offices.map(v =>
      `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`
    ).join('');

  officeSelect.disabled = offices.length === 0;
  refreshDistricts();
}

function refreshDistricts() {
  const names = uniqueSorted(
    currentOfficeRows().map(r => r.학구명)
  );

  districtSelect.innerHTML =
    '<option value="">학구를 선택하세요</option>' +
    names.map(v =>
      `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`
    ).join('');

  districtSelect.disabled = names.length === 0;
  applySearch();
}

function applySearch() {
  const q = searchInput.value.trim().toLocaleLowerCase();

  filtered = currentOfficeRows().filter(r =>
    !q || [
      r.학구명,
      r.교육지원청명,
      r.시도교육청명
    ].some(v => String(v).toLocaleLowerCase().includes(q))
  );

  countText.textContent =
    `검색 결과 ${filtered.length.toLocaleString()}건 / 전체 ${records.length.toLocaleString()}건`;

  if (
    districtSelect.value &&
    !filtered.some(r => r.학구명 === districtSelect.value)
  ) {
    districtSelect.value = '';
  }

  if (districtSelect.value) {
    showDetail(filtered.find(r => r.학구명 === districtSelect.value));
  }
}

function showDetail(r) {
  if (!r) {
    detail.className = 'detail empty';
    detail.textContent = '학구를 선택하면 상세 정보가 여기에 표시됩니다.';
    mapTitle.textContent =
      regionSelect.value === 'all' ? '전국 보기' : regionSelect.value;
    return;
  }

  detail.className = 'detail';
  detail.innerHTML = `
    <h3>${escapeHtml(r.학구명)}</h3>
    <dl>
      <dt>시도교육청</dt>
      <dd>${escapeHtml(r.시도교육청명)}</dd>
      <dt>교육지원청</dt>
      <dd>${escapeHtml(r.교육지원청명)}</dd>
      <dt>학구분류 코드</dt>
      <dd>${escapeHtml(String(r.학구분류))}</dd>
      <dt>학구 ID</dt>
      <dd>${escapeHtml(r.학구ID)}</dd>
      <dt>공간객체 ID</dt>
      <dd>${escapeHtml(r.공간객체ID)}</dd>
      <dt>변경일자</dt>
      <dd>${escapeHtml(r.변경일자)}</dd>
    </dl>
    <p class="detail-note">
      분류 코드의 의미는 원본 데이터 설명을 추가 확인해야 합니다.
    </p>
  `;

  mapTitle.textContent = r.학구명;
}

regionSelect.addEventListener('change', () => {
  officeSelect.value = 'all';
  districtSelect.value = '';
  refreshOffices();
});

officeSelect.addEventListener('change', () => {
  districtSelect.value = '';
  refreshDistricts();
});

districtSelect.addEventListener('change', () => {
  showDetail(
    filtered.find(r => r.학구명 === districtSelect.value)
  );
});

searchInput.addEventListener('input', applySearch);

document.getElementById('reset').addEventListener('click', () => {
  regionSelect.value = 'all';
  officeSelect.value = 'all';
  districtSelect.value = '';
  searchInput.value = '';
  map.setView([36.3, 127.8], 7);
  refreshOffices();
  showDetail(null);
});

fetch('data/school-districts.json')
  .then(response => {
    if (!response.ok) {
      throw new Error('학교군 데이터 파일을 불러오지 못했습니다.');
    }
    return response.json();
  })
  .then(data => {
    records = data;

    const regions = uniqueSorted(
      records.map(r => r.시도교육청명)
    );

    regionSelect.innerHTML =
      '<option value="all">전국 전체</option>' +
      regions.map(v =>
        `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`
      ).join('');

    refreshOffices();
    showDetail(null);
  })
  .catch(error => {
    countText.textContent = '데이터 로딩 오류';
    detail.className = 'detail error';
    detail.textContent = error.message;
  });
