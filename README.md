# 학교군 MAP

전국 중학교 학교군 GeoJSON을 Leaflet 지도에 표시하는 GitHub Pages용 정적 웹앱입니다.

## 배포
1. GitHub 저장소 `MaengPick`의 기존 `index.html`, `style.css`, `app.js`를 이 패키지의 파일로 교체합니다.
2. 저장소 루트에 `data` 폴더가 있는지 확인하고, 그 안의 `school-districts.json`도 함께 올립니다.
3. 모든 파일을 커밋한 뒤 GitHub Pages 주소에서 강력 새로고침(Ctrl+Shift+R)합니다.

## 기능
- 모바일 지도 중심형 화면 및 접기/펼치기 가능한 하단 패널
- 전국 시도교육청, 교육지원청, 학교군 필터
- 학교군 이름/ID 검색 및 지도 경계 선택
- 데스크톱에서는 지도와 정보 패널을 나란히 표시

## 데이터 및 유의사항
- `data/school-districts.json`: 제공된 GeoJSON 원본 변환본을 그대로 포함합니다.
- 점수 데이터는 포함되어 있지 않으며 점수나 등급을 임의로 생성하지 않습니다.
- Leaflet 및 CARTO 타일은 외부 인터넷 연결이 필요합니다.
