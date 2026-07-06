# -*- coding: utf-8 -*-
"""찾아가는 학교 컨설팅 모집률 — KOSAC 실시간 데이터 연동 생성기.
흐름: ① KOSAC(공개) 실시간 fetch → ② 시도별/담당기관별 모집률 계산
      → ③ 엑셀 스냅샷(_LIVE.xlsx) 저장 → ④ 반응형 보고서 HTML 생성.
fetch 실패 시 최신 로컬 xlsx 로 폴백.
사용: python recruit_gen.py [--open]
"""
import urllib.request, ssl, re, os, sys, glob, datetime, html
sys.stdout.reconfigure(encoding="utf-8")
DIR = os.path.dirname(os.path.abspath(__file__)); os.chdir(DIR)
KOSAC = "https://dx.kosac.re.kr/dx/aply/info/menu/344"
REPORT = "찾아가는학교컨설팅_모집현황_보고슬라이드.html"
LIVE_XLSX = "찾아가는학교컨설팅_모집현황_LIVE.xlsx"

# 시도 → 담당기관 매핑 (전담지역 + 서울·경기 권역 배분: 정원 비율 추정)
ORG_MAP = [
    ("네패스",         ["인천광역시","강원특별자치도","제주특별자치도"], ("서울특별시", 58, 113)),
    ("테크빌교육(자사)", ["광주광역시","전북특별자치도","전라남도"],       ("서울특별시", 55, 113)),
    ("충남대학교",      ["대전광역시","충청북도","충청남도"],            ("경기도", 70, 210)),
    ("알파코",         ["부산광역시","울산광역시","경상남도"],          ("경기도", 70, 210)),
    ("서경대학교",      ["세종특별자치시","대구광역시","경상북도"],       ("경기도", 70, 210)),
]

# 자사(테크빌) 서울 실측 — KOSAC private 학교리스트(menu/358) 캡처 확인: 배정 55 · 잔여 12(신청 43, 원촌중·서울은명초 추가로 200→202)
# 전남·전북·광주(전담)는 KOSAC 공개에서 실측되므로 그대로 두고, 서울만 추정 대신 이 실측을 사용.
TEK_SEOUL = {"배정": 55, "잔여": 12}

# 스크래퍼 산출 _tek_actual.json 이 있으면 서울 실측을 자동 반영(수동 갱신 불필요)
try:
    import json as _json
    _taf = os.path.join(DIR, "_tek_actual.json")
    if os.path.exists(_taf):
        _ta = _json.load(open(_taf, encoding="utf-8"))
        _sa = _ta.get("배정", {}).get("서울특별시"); _ss = _ta.get("신청", {}).get("서울특별시")
        if isinstance(_sa, int) and isinstance(_ss, int):
            TEK_SEOUL = {"배정": _sa, "잔여": max(0, _sa - _ss)}
except Exception:
    pass

def fetch_live():
    ctx = ssl.create_default_context(); ctx.check_hostname=False; ctx.verify_mode=ssl.CERT_NONE
    req = urllib.request.Request(KOSAC, headers={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64)"})
    htmltext = urllib.request.urlopen(req, context=ctx, timeout=30).read().decode("utf-8","replace")
    sd = {}
    for t in re.findall(r'(?is)<table.*?</table>', htmltext):
        for r in re.findall(r'(?is)<tr.*?</tr>', t):
            cells = [re.sub(r'\s+',' ', re.sub(r'(?is)<[^>]+>',' ', c)).strip()
                     for c in re.findall(r'(?is)<t[dh][^>]*>(.*?)</t[dh]>', r)]
            if not cells or not cells[0].endswith(("시","도")): continue
            fr = [c for c in cells if re.match(r'^\d+\s*/\s*\d+$', c)]
            if len(fr) != 2: continue            # 단일 시도 행(잔여/정원 2개)만
            name = cells[0]
            (gj, gd), (nj, nd) = [tuple(int(x) for x in re.split(r'\s*/\s*', f)) for f in fr]
            jeong = gd + nd; jan = gj + nj; sin = jeong - jan
            sd[name] = {"정원": jeong, "잔여": jan, "신청": sin, "률": (sin/jeong if jeong else 0)}
    if len(sd) < 15: raise RuntimeError(f"KOSAC 파싱 행 부족({len(sd)})")
    return sd

def org_stats(by):
    out = []
    for name, excl, (region, alloc, regtot) in ORG_MAP:
        jeong = sin = jan = 0
        for s in excl:
            d = by.get(s)
            if d: jeong += d["정원"]; sin += d["신청"]; jan += d["잔여"]
        if name.startswith("테크빌"):                       # 자사 서울은 private 실측 사용(추정 대신)
            a = TEK_SEOUL["배정"]; jn = TEK_SEOUL["잔여"]; ss = a - jn
            jeong += a; sin += ss; jan += jn
        else:
            rd = by.get(region, {"신청": 0})
            ss = round(rd["신청"] * alloc / regtot)
            jeong += alloc; sin += ss; jan += (alloc - ss)
        out.append((name, jeong, sin, jan, (sin/jeong if jeong else 0)))
    return out

def tek_breakdown(by):
    """테크빌교육(자사) 담당 시·도별 현황.
    전담(전남·전북·광주)은 KOSAC 공개 실측, 서울은 private 학교리스트 실측(TEK_SEOUL)."""
    SHORT = {"전라남도": "전남", "전북특별자치도": "전북", "광주광역시": "광주"}
    rows = []
    for s in ["전라남도", "전북특별자치도", "광주광역시"]:
        d = by.get(s)
        if d: rows.append((SHORT[s], d["정원"], d["신청"], d["잔여"], d["률"]))
    a = TEK_SEOUL["배정"]; jn = TEK_SEOUL["잔여"]; ss = a - jn   # private 학교리스트 실측(2026-06-23)
    rows.append(("서울(배정55·실측)", a, ss, jn, ss/a if a else 0))
    return sorted(rows, key=lambda x: -x[3])  # 잔여 많은 순(집중처 우선)

def write_excel(kpi, orgs, sd, src_label):
    try:
        import openpyxl
    except ImportError:
        return None
    wb = openpyxl.Workbook(); ws = wb.active; ws.title = "모집현황(LIVE)"
    ws.append(["찾아가는 학교 컨설팅 · 실시간 모집현황"]); ws.append([src_label]); ws.append([])
    ws.append(["전국 배정", "신청완료", "잔여", "전체 모집률"])
    ws.append([kpi["정원"], kpi["신청"], kpi["잔여"], round(kpi["률"], 4)]); ws.append([])
    ws.append(["담당기관", "배정", "신청", "잔여", "모집률"])
    for n, b, s, j, r in orgs: ws.append([n, b, s, j, round(r, 4)])
    ws.append([])
    ws.append(["시·도", "배정", "신청", "잔여", "모집률"])
    for n in sd:
        d = sd[n]; ws.append([n, d["정원"], d["신청"], d["잔여"], round(d["률"], 4)])
    wb.save(LIVE_XLSX); return LIVE_XLSX

# ===== 데이터 수집 =====
live = True
try:
    sd = fetch_live()
    src_label = f"KOSAC 실시간 (dx.kosac.re.kr) · 수집 {datetime.datetime.now():%Y-%m-%d %H:%M}"
except Exception as ex:
    live = False
    import openpyxl
    fs = sorted(glob.glob("*모집현황분석*.xlsx")); fs = [x for x in fs if "최신" in x] or fs
    wb = openpyxl.load_workbook(fs[-1], data_only=True); sd = {}
    for r in wb["시도별 현황"].iter_rows(values_only=True):
        nm = str(r[0]).strip() if r and r[0] else ""
        if nm.endswith(("시", "도")) and len(r) >= 12 and isinstance(r[11], (int, float)) and isinstance(r[8], (int, float)):
            sd[nm] = {"정원": int(r[8]), "잔여": int(r[9] or 0), "신청": int(r[10] or 0), "률": float(r[11])}
    src_label = f"로컬 엑셀 폴백({os.path.basename(fs[-1])}) · KOSAC 연결 실패: {ex}"

kpi = {"정원": sum(d["정원"] for d in sd.values()),
       "신청": sum(d["신청"] for d in sd.values()),
       "잔여": sum(d["잔여"] for d in sd.values())}
kpi["률"] = kpi["신청"]/kpi["정원"] if kpi["정원"] else 0
orgs = org_stats(sd)
ts = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
xlsx_made = write_excel(kpi, orgs, sd, src_label)

# ===== HTML =====
e = lambda s: html.escape(str(s), quote=True)
def pct(x): return f"{x*100:.1f}%"
def bar(name, b, s, j, rate, hi=False):
    w = max(2, min(100, rate*100)); col = "#ff7a00" if hi else "#0a84c2"
    return ('    <div class="row' + (" hi" if hi else "") + '">\n'
        '      <div class="rn">' + e(name) + '</div>\n'
        '      <div class="rt"><div class="track"><div class="fill" style="width:' + f"{w:.1f}" + '%;background:' + col + '"></div></div></div>\n'
        '      <div class="rv">' + pct(rate) + '</div>\n'
        '      <div class="rd">' + f"{s}/{b}" + '<span>잔여 ' + str(j) + '</span></div>\n    </div>\n')

org_rows = "".join(bar(n, b, s, j, r, hi=("테크빌" in n)) for (n, b, s, j, r) in sorted(orgs, key=lambda x: -x[4]))
sd_rows = "".join(bar(n, sd[n]["정원"], sd[n]["신청"], sd[n]["잔여"], sd[n]["률"])
                  for n in sorted(sd, key=lambda k: -sd[k]["률"]))
tek = tek_breakdown(sd)
tek_rows = "".join(bar(n, b, s, j, r, hi=(j > 0 and n.startswith("서울"))) for (n, b, s, j, r) in tek)
tek_jan = sum(x[3] for x in tek)
tek_detail = " · ".join(f"{n.split('(')[0]} {j}교" for (n, b, s, j, r) in tek if j > 0)
badge = ('<span class="live on">🟢 LIVE · KOSAC 실시간</span>' if live
         else '<span class="live off">⚠ 로컬 폴백</span>')

CSS = """  :root{--bg:#f5f5f7;--surface:#fff;--ink:#1d1d1f;--muted:#86868b;--muted2:#6e6e73;--accent:#0071e3;--tek:#ff7a00;--shadow:0 1px 2px rgba(0,0,0,.04),0 8px 26px rgba(0,0,0,.05);}
  *{box-sizing:border-box;-webkit-font-smoothing:antialiased;}
  body{margin:0;background:var(--bg);color:var(--ink);font-family:-apple-system,BlinkMacSystemFont,"Pretendard","Apple SD Gothic Neo",system-ui,sans-serif;letter-spacing:-.012em;}
  .wrap{max-width:920px;margin:0 auto;padding:0 22px 60px;}
  .top{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;padding:28px 0 6px;}
  h1{font-size:clamp(23px,4.5vw,36px);font-weight:600;letter-spacing:-.03em;margin:0;}
  .live{font-size:11.5px;font-weight:700;padding:3px 9px;border-radius:999px;margin-left:8px;vertical-align:middle;white-space:nowrap;}
  .live.on{background:#e7f8ee;color:#138a4e;} .live.off{background:#fff4e5;color:#b45309;}
  .meta{color:var(--muted);font-size:13px;margin-top:7px;line-height:1.5;}
  .refresh{font-family:inherit;font-size:13px;font-weight:600;color:#fff;background:var(--accent);border:none;border-radius:999px;padding:9px 16px;cursor:pointer;white-space:nowrap;box-shadow:0 4px 12px rgba(0,113,227,.3);}
  .refresh:active{transform:scale(.96)}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:13px;margin:20px 0 8px;}
  .kpi{background:var(--surface);border-radius:16px;box-shadow:var(--shadow);padding:17px 14px;text-align:center;}
  .kpi .v{font-size:26px;font-weight:700;letter-spacing:-.02em;} .kpi .l{font-size:12px;color:var(--muted);margin-top:4px;}
  .kpi.big .v{color:var(--accent);font-size:29px;}
  .sec{font-size:13px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin:30px 2px 11px;}
  .card{background:var(--surface);border-radius:18px;box-shadow:var(--shadow);padding:8px 20px;}
  .row{display:grid;grid-template-columns:150px 1fr 58px 92px;gap:12px;align-items:center;padding:10px 0;border-top:1px solid #f0f0f2;}
  .row:first-child{border-top:none;}
  .rn{font-size:13.5px;font-weight:600;} .row.hi .rn{color:var(--tek);}
  .track{height:9px;border-radius:6px;background:#eef0f3;overflow:hidden;} .fill{height:100%;border-radius:6px;}
  .rv{font-size:13.5px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums;}
  .rd{font-size:11px;color:var(--muted);text-align:right;font-variant-numeric:tabular-nums;} .rd span{display:block;color:#b8b8bd;}
  .tip{background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:10px;padding:9px 13px;font-size:12.5px;margin-top:16px;line-height:1.55;}
  footer{text-align:center;color:var(--muted);font-size:11.5px;line-height:1.7;padding:32px 0 0;}
  @media (max-width:640px){
    .wrap{padding:0 14px 46px;}
    .top{flex-direction:column;gap:10px;}
    .kpis{grid-template-columns:repeat(2,1fr);gap:10px;}
    .kpi .v{font-size:22px;} .kpi.big .v{font-size:24px;}
    .card{padding:6px 15px;}
    .row{grid-template-columns:92px 1fr 48px;gap:9px;padding:9px 0;}
    .rd{display:none;} .rn{font-size:12.5px;} .rv{font-size:12.5px;}
  }"""

doc = ('<!DOCTYPE html>\n<html lang="ko"><head><meta charset="UTF-8">'
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">'
    '<title>찾아가는 학교 컨설팅 · 모집현황 (실시간)</title>\n<style>\n' + CSS + '\n</style></head>\n<body>\n<div class="wrap">\n'
    '  <div class="top">\n    <div>\n      <h1>찾아가는 학교 컨설팅 · 모집현황' + badge + '</h1>\n'
    '      <div class="meta">' + e(src_label) + '<br>신청기간 2026.3.9~6.30 · 리포트 생성 ' + ts + (' · 엑셀: ' + e(xlsx_made) if xlsx_made else '') + '</div>\n'
    '    </div>\n    <button class="refresh" onclick="location.reload()">🔄 새로고침</button>\n  </div>\n'
    '  <div class="kpis">\n'
    '    <div class="kpi"><div class="v">' + f"{kpi['정원']:,}" + '</div><div class="l">배정(정원)</div></div>\n'
    '    <div class="kpi"><div class="v">' + f"{kpi['신청']:,}" + '</div><div class="l">신청완료</div></div>\n'
    '    <div class="kpi"><div class="v">' + f"{kpi['잔여']:,}" + '</div><div class="l">잔여(미충원)</div></div>\n'
    '    <div class="kpi big"><div class="v">' + pct(kpi["률"]) + '</div><div class="l">전체 모집률</div></div>\n'
    '  </div>\n'
    '  <div class="sec">담당기관별 모집률 (테크빌교육 강조)</div>\n  <div class="card">\n' + org_rows + '  </div>\n'
    '  <div class="sec">테크빌교육(자사) 담당 시·도별 현황</div>\n  <div class="card">\n' + tek_rows + '  </div>\n'
    '  <div class="tip" style="background:#fff3e6;border-color:#ffc98a;color:#9a3412;">🎯 <b>자사 잔여 ' + str(tek_jan) + '교</b> = ' + e(tek_detail) + ' (전남·전북 완료). 전담지역(전남·전북·광주)은 KOSAC 공개 실측, 서울은 private 학교리스트 실측(2026-06-23). 마감 6/30까지 집중 신청독려 대상.</div>\n'
    '  <div class="sec">17개 시·도별 모집률 (높은 순) · KOSAC 실시간</div>\n  <div class="card">\n' + sd_rows + '  </div>\n'
    '  <div class="tip">🟢 <b>실시간 연동</b>: 전국·시·도 모집률은 KOSAC(dx.kosac.re.kr) 공개 데이터를 즉시 가져옵니다. 담당기관별은 시·도 데이터에 권역 배분(타 기관 서울·경기는 정원비율 추정, 자사 서울은 private 실측)을 적용해 산출. 최신화하려면 같은 폴더의 <b>모집률_새로고침.cmd</b> 더블클릭(자동 fetch 후 이 페이지 열림). 페이지 🔄는 파일을 다시 읽습니다.</div>\n'
    '  <footer>출처: 한국과학창의재단 「찾아가는 학교 컨설팅」 · 모집률=신청완료/배정정원 · 자동 생성 ' + ts + '</footer>\n'
    '</div></body></html>')

open(REPORT, "w", encoding="utf-8").write(doc)
print(f"생성 완료 | {'LIVE' if live else 'FALLBACK'} | 전국 {pct(kpi['률'])} (신청 {kpi['신청']}/{kpi['정원']}) | 기관 {len(orgs)} · 시도 {len(sd)} | 엑셀 {xlsx_made}")
if "--open" in sys.argv:
    try: os.startfile(os.path.abspath(REPORT))
    except Exception as ex: print("open skip:", ex)
