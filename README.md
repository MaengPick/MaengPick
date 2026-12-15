# 학교군 MAP

## 구성 파일
- `index.html`: 웹페이지 구조
- `style.css`: 반응형 UI 및 모바일 스타일
- `app.js`: Leaflet 지도, GeoJSON 경계 표시, 학군 검색·선택 기능
- `data/school-districts.json`: 전국 중학교 학교군 경계 GeoJSON

## 실행 및 GitHub Pages 배포
1. 압축을 풉니다.
2. 저장소 루트에 `index.html`, `app.js`, `style.css`를 올립니다.
3. 저장소 루트에 `data` 폴더를 만들고 그 안에 `school-districts.json`을 올립니다.
4. 기존 파일과 같은 이름이면 덮어씁니다.
5. GitHub Pages 사이트에서 강력 새로고침합니다.

## 주의
- Leaflet과 CARTO 타일은 인터넷 연결이 필요합니다.
- 점수 데이터는 아직 연결되어 있지 않습니다. 현재 학군 경계는 동일한 기본 색상으로 표시됩니다.
- 원본 Shapefile은 별도 보관하십시오. GeoJSON은 웹 표시를 위해 변환·단순화된 배포용 파일입니다.
