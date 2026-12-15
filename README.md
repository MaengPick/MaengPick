# 학교군 MAP · 생활안전지수 통합 (GitHub Pages)

정적 웹앱(`index.html`)과 GeoJSON 데이터만으로 구동되는 **학군지 + 행정안전부 지역안전지수(226개 시·군·구)** 통합 지도입니다.

## 저장소 구조
```text
├── index.html                  # GitHub Pages 메인 단일 파일 (226개 시군구 안전지수 내장)
├── safety_index_226.csv        # 별표 제거 및 5자리 SIG_CD 매핑 완료 원본 CSV
├── integrate_safety_index.py   # EPSG:5179 면적 가중 공간 통합 스크립트 (선택 실행)
├── README.md
└── data/
    ├── school-districts.json   # 기존 전국 학군지 경계 GeoJSON
    └── district-safety.json    # (선택) 면적 가중 공간 통합 결과 파일
```

## GitHub Pages 배포 방법
1. 저장소 루트에 `index.html`을 업로드(커밋)합니다.
2. 기존 `data/school-districts.json`이 같은 저장소 경로에 있으면 별도 빌드 없이 즉시 전국 학군지 폴리곤에 226개 시·군·구 안전지수가 연동됩니다.
3. GitHub 저장소 **Settings → Pages → Build and deployment**에서 `main` 브랜치 루트(`/`)를 선택해 배포합니다.
