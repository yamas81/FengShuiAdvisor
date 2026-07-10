# Password-protected PDFs — pending passwords

Recorded 2026-07-09 from the Phase 0 manifest crawl (`data/manifest.db`, `source_files`
where `is_pdf_encrypted = 1`). 36 files total, all within the four scoped course folders.
Revisit once the owner has supplied passwords (or decides to skip specific ones) —
until then these are parked, not blocking the rest of the pipeline.

To re-generate this list: `.venv/Scripts/python.exe -c "import sqlite3; conn = sqlite3.connect('data/manifest.db'); [print(r) for r in conn.execute(\"SELECT root_course, rel_path FROM source_files WHERE is_pdf_encrypted=1 ORDER BY root_course, rel_path\")]"`

## Life Momentum (1)
- `2025/丰盛人生讲义_易经六十四卦 yijing2025.pdf`

## 八字 (21)
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday1.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday2.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday3.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday4.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday5.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday6.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday8.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday9.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday10.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday11.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday12.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday13.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday15.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday16.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday17.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday18.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday19.pdf`
- `2022 21天創造財富的八字課程 USD997/讲义/讲义 bzday20.pdf`
- `2022 超越命运和终极班 USD2197/超越命运八字班/超越命運八字2022_Part 1 cybz133888.pdf`
- `2022 超越命运和终极班 USD2197/超越命运八字班/超越命運八字2022_Part 2 cybz133888.pdf`
- `2022 超越命运和终极班 USD2197/超越命運終極班 2023讲义 bzav133888.pdf`

(21 listed above: 18 numbered "讲义" day-handouts — day 7/14 appear genuinely absent
from the source, not a crawl gap — plus 3 additional course PDFs.)

## 奇门遁甲 (6)
- `2022 2022 高级奇门会 USD3500/兵家奇门/兵家奇門 2022_aow133888.pdf`
- `2022 2022 高级奇门会 USD3500/奇門風水/奇門風水講義 qmfs133888.pdf`
- `2022 2022 高级奇门会 USD3500/奇门易经/奇門高級班_易經_2022_qmayj133888.pdf`
- `2022 2022 高级奇门会 USD3500/高级奇門策略/高级奇門策略2023 qmstg133888.pdf`
- `2022 奇門遁甲預測班 USD997/奇門預測 基本符號_2022 qm133888.pdf`
- `2022 奇門遁甲預測班 USD997/奇門預測2022 qmfc133888.pdf`

## 风水 (8)
- `一眼断 $1297/風水一眼斷 2023yyd133888.pdf`
- `五鬼运财/五鬼運財 wgyc2023.pdf`
- `人生赢家顶级理气风水班 $1997/人生贏家理氣風水班/人生贏家理氣風水班 add133888.pdf`
- `人生赢家顶级理气风水班 $1997/人生贏家理氣風水班/人生贏家理氣風水班_2023 liqi133888.pdf`
- `人生赢家顶级理气风水班 $1997/人生贏家理氣風水班/人生贏家理氣_峦头風水_2023 liqi133888.pdf`
- `人生赢家顶级理气风水班 $1997/人生贏家頂級理氣風水班/人生贏家頂級理氣_2023 liqiad133888.pdf`
- `人生赢家顶级理气风水班 $1997/人生贏家頂級理氣風水班/人生贏家頂級理氣_additional 2023 liqiadd133888.pdf`
- `人生赢家顶级理气风水班 $1997/人生贏家頂級理氣風水班/人生贏家頂級理氣_玄空大卦卦解 lcadd133888.pdf`

All `rel_path` values are relative to their `root_course` folder under
`C:\Users\Yama\Google Drive\My Drive\00. Courses\羅一鳴\`.
