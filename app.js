// Initial UI only. No school or school-district records are fabricated here.
const map = L.map('map', { scrollWheelZoom: true }).setView([36.3, 127.8], 7);

L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
}).addTo(map);

document.getElementById('reset').addEventListener('click', () => {
  map.setView([36.3, 127.8], 7);
});

// Next milestone: load verified GeoJSON and school CSV-derived data.
