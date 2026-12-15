#!/usr/bin/env python3
"""
학교군 MAP - 행정안전부 지역안전지수 지리적 통합 파이프라인
------------------------------------------------------------------
학군지 폴리곤(data/school-districts.json)과 시·군·구 법정경계 및
지역안전지수(safety_index_226.csv)를 대한민국 표준 평면직각좌표계(EPSG:5179)에서
면적 가중 공간 교차(Area-weighted Spatial Overlay)하여 경량 JSON
(data/district-safety.json)을 생성합니다.

사용법:
  pip install geopandas pandas shapely
  python integrate_safety_index.py \
    --districts data/school-districts.json \
    --sigungu sigungu_boundary.geojson \
    --safety safety_index_226.csv \
    --output data/district-safety.json
"""

import argparse
import json
import os
import pandas as pd
import geopandas as gpd

# 비자치구 및 행정구역 개편 코드 정규화 테이블
CODE_REMAP = {
    # 수원시 (41111, 41113, 41115, 41117 -> 41110)
    "41111": "41110", "41113": "41110", "41115": "41110", "41117": "41110",
    # 성남시 (41131, 41133, 41135 -> 41130)
    "41131": "41130", "41133": "41130", "41135": "41130",
    # 안양시 (41171, 41173 -> 41170)
    "41171": "41170", "41173": "41170",
    # 부천시 옛 구코드 (41192, 41194, 41196 -> 41190)
    "41192": "41190", "41194": "41190", "41196": "41190",
    # 안산시 (41271, 41273 -> 41270)
    "41271": "41270", "41273": "41270",
    # 고양시 (41281, 41285, 41287 -> 41280)
    "41281": "41280", "41285": "41280", "41287": "41280",
    # 용인시 (41461, 41463, 41465 -> 41460)
    "41461": "41460", "41463": "41460", "41465": "41460",
    # 청주시 (43111, 43112, 43113, 43114, 옛 청원군 43710 -> 43110)
    "43111": "43110", "43112": "43110", "43113": "43110", "43114": "43110", "43710": "43110",
    # 천안시 (44131, 44133 -> 44130)
    "44131": "44130", "44133": "44130",
    # 전주시 (52111, 52113, 옛 45110/45111/45113 -> 52110)
    "52111": "52110", "52113": "52110", "45110": "52110", "45111": "52110", "45113": "52110",
    # 포항시 (47111, 47113 -> 47110)
    "47111": "47110", "47113": "47110",
    # 창원시 (48121, 48123, 48125, 48127, 48129 -> 48120)
    "48121": "48120", "48123": "48120", "48125": "48120", "48127": "48120", "48129": "48120",
    # 기타 코드 개편 (남구->미추홀구, 경북 군위군->대구 군위군, 여주군->여주시, 당진군->당진시)
    "28170": "28177", "47720": "27720", "41730": "41670", "44830": "44270",
}

FIELDS = {
    "traffic": "교통사고",
    "fire": "화재",
    "crime": "범죄",
    "living": "생활안전",
    "suicide": "자살",
    "infectious": "감염병",
}


def normalize_sig_cd(code: str) -> str:
    s = str(code).strip().zfill(5)
    if s in CODE_REMAP:
        return CODE_REMAP[s]
    # 강원특별자치도(42 -> 51), 전북특별자치도(45 -> 52) 구 코드 대응
    if s.startswith("42"):
        return "51" + s[2:]
    if s.startswith("45"):
        return "52" + s[2:]
    return s


def main():
    parser = argparse.ArgumentParser(description="학군지-지역안전지수 면적 가중 공간 통합 스크립트")
    parser.add_argument("--districts", default="data/school-districts.json", help="학군지 경계 GeoJSON 경로")
    parser.add_argument("--sigungu", required=True, help="시군구 행정경계 GeoJSON 또는 SHP 경로")
    parser.add_argument("--safety", default="safety_index_226.csv", help="정제된 226개 시군구 안전지수 CSV 경로")
    parser.add_argument("--output", default="data/district-safety.json", help="출력 경량 JSON 경로")
    args = parser.parse_args()

    # 1. 데이터 로드
    gdf_dist = gpd.read_file(args.districts)
    gdf_sig = gpd.read_file(args.sigungu)
    df_safety = pd.read_csv(args.safety, dtype={"SIG_CD": str})
    df_safety["SIG_CD"] = df_safety["SIG_CD"].apply(normalize_sig_cd)

    # 시군구 경계 코드 컬럼 탐지
    sig_col = next((c for c in ["SIG_CD", "sig_cd", "ADM_SECT_C", "SGG_CD", "code"] if c in gdf_sig.columns), None)
    if not sig_col:
        raise ValueError(f"시군구 경계 파일에서 행정코드 컬럼을 찾을 수 없습니다: {list(gdf_sig.columns)}")

    gdf_sig["SIG_CD"] = gdf_sig[sig_col].apply(normalize_sig_cd)
    # 비자치구 폴리곤을 기초자치단체(시) 단위로 병합(Dissolve)
    gdf_sig = gdf_sig[["SIG_CD", "geometry"]].dissolve(by="SIG_CD", as_index=False)
    gdf_sig = gdf_sig.merge(df_safety, on="SIG_CD", how="inner")

    # 2. EPSG:5179 (Korea 2000 / Unified CS) 좌표계 투영 및 유효성 보정
    if gdf_dist.crs is None:
        gdf_dist = gdf_dist.set_crs("EPSG:4326")
    if gdf_sig.crs is None:
        gdf_sig = gdf_sig.set_crs("EPSG:4326")

    gdf_dist_5179 = gdf_dist.to_crs("EPSG:5179")
    gdf_sig_5179 = gdf_sig.to_crs("EPSG:5179")
    gdf_dist_5179["geometry"] = gdf_dist_5179["geometry"].buffer(0)
    gdf_sig_5179["geometry"] = gdf_sig_5179["geometry"].buffer(0)

    # 학군지 고유 ID 컬럼 확인
    id_col = next((c for c in ["HAKGUDO_ID", "id", "ID", "hakgudo_id"] if c in gdf_dist_5179.columns), None)
    if not id_col:
        gdf_dist_5179["HAKGUDO_ID"] = [f"DIST_{i}" for i in range(len(gdf_dist_5179))]
        id_col = "HAKGUDO_ID"

    gdf_dist_5179["dist_area"] = gdf_dist_5179.geometry.area

    # 3. 공간 교차(Intersection) 및 면적 비율 가중 계산
    inter = gpd.overlay(
        gdf_dist_5179[[id_col, "dist_area", "geometry"]],
        gdf_sig_5179,
        how="intersection",
        keep_geom_type=False,
    )
    inter["inter_area"] = inter.geometry.area
    inter["weight"] = inter["inter_area"] / inter["dist_area"]

    result = {}
    for dist_id, grp in inter.groupby(id_col):
        grp = grp[grp["weight"] > 0.005].sort_values("weight", ascending=False)
        if grp.empty:
            continue
        w_sum = grp["weight"].sum()
        grades = {}
        for eng_k, kor_col in FIELDS.items():
            val = (grp[kor_col] * grp["weight"]).sum() / w_sum
            grades[eng_k] = round(float(val), 2)

        avg_grade = round(sum(grades.values()) / 6.0, 2)
        composition = [
            {
                "sig_cd": row["SIG_CD"],
                "name": f"{row['시도']} {row['시군구']}",
                "ratio": round(float(row["weight"] / w_sum), 3),
                "avg": round(float(sum(row[c] for c in FIELDS.values()) / 6.0), 2),
            }
            for _, row in grp.iterrows()
        ]
        result[str(dist_id)] = {
            "avg": avg_grade,
            "grades": grades,
            "composition": composition,
        }

    os.makedirs(os.path.dirname(args.output) or ".", exist_ok=True)
    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False, separators=(",", ":"))

    print(f"완료: 총 {len(result)}개 학군지의 공간 통합 안전지수 생성 -> {args.output}")


if __name__ == "__main__":
    main()
