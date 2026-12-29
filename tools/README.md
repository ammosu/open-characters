# 重建與驗證 Build and verify

使用 Python 3.10 以上與 NumPy、SciPy，在專案根目錄執行。Use Python 3.10+ with NumPy and SciPy from the repository root.

~~~sh
python -m pip install numpy scipy
python tools/build.py --download
~~~

只需要輕量版時可加上 `--light-only`。第一次下載後可以移除 `--download` 離線重建。
Use `--light-only` to skip the full versions. Omit `--download` to rebuild offline from the cache.

- `build/source/` 保存原始 ZIP 與 GLB，以 `releases.json` 的 SHA-256 驗證。Original releases are cached and checked against pinned hashes.
- `build/repaired/light/` 與 `build/repaired/full/` 為衍生模型，每次重建會更新。Original binary payloads are preserved and tangent data appended. Checksums are listed in `build/repaired/SHA256SUMS`.
- 頭髮改為非金屬，近距離皮膚與服裝材質分離。高精細版調整皮膚、嘴唇和眉睫粗糙度。Hair is dielectric. Close-up light models have separate skin and garment materials. Full versions adjust skin, lip, brow and lash roughness.
- 只有使用法線貼圖且缺少切線的網格會補切線。蒙皮網格移至場景根層，保留骨架及拋球道具的縮放。Only missing tangent frames for normal maps are added. Skinned meshes become scene roots while joint hierarchies and prop scaling remain intact.
- 不修改原始 Blender 檔或重新雕刻網格。已知穿模請見輕量版說明。The rebuild does not edit Blender sources or resculpt geometry. See the light version notes for known clipping issues.

## 驗證 Validation

選用 Node.js 與 Khronos glTF Validator，可檢查輸出報告。Optional validation with Node.js and Khronos glTF Validator.

~~~sh
npm install --prefix build/check --ignore-scripts gltf-validator@2.0.0-dev.3.10
node tools/validate.cjs
~~~

發布衍生檔時請保留相應的來源與授權文字，並註明修改內容。Keep the relevant credits, licences and modification notes when redistributing.

## 動作驗收 Motion checks

~~~sh
python tools/motion_audit.py build/repaired/light build/motions.json
~~~

以 30 Hz 取樣手腕、十指末節、腳踝、前腳掌、頭與骨盆。循環比較首尾，單次手勢比較站立銜接，坐下與起身比較對應站姿和坐姿。這項測試不含布料碰撞或鞋底網格接觸。保存的原始二進位資料不會被覆寫，修正版追加新的動畫資料並改用新的存取索引。

Output fields per clip, in order, are the maximum hand, foot and head/pelvis boundary errors in rounded millimetres, peak hand and foot displacements per sample in millimetres, initial right and left wrist XYZ coordinates in centimetres, maximum wrist rotation between adjacent keys in degrees, hand loop error and minimum foot joint height in millimetres. Rotation samples use normalized linear interpolation. Numeric continuity does not guarantee collision-free clothing.

## 接觸檢查 Surface contacts

~~~sh
python tools/contact_check.py build/repaired/light build/contact-check.json
~~~

使用原始蒙皮權重及逆向綁定矩陣檢查鞋底、手掌與服裝、裙面與腿部。逐段報告的數值以公尺換算為毫米。跑步保留雙腳同時離地的階段。地面是水平面，座椅上緣約 0.409 公尺，距離與高度都需依角色比例縮放。

The support check evaluates the lowest shoe at 60 Hz. Triangle tests sample the hand and clothing, plus leg and skirt surfaces identified by dominant joint weights. They use every 60 Hz sample for chair transitions and locomotion, every tenth sample for Idle, Talk, Give and SitTalk, and every twentieth elsewhere, including the last frame. Hit arrays contain sample indices, not times. This does not certify all cloth self-contact, coplanar overlap, motion blends or uneven terrain.

The rebuilt GLB keeps its original animation data in the binary payload. New samplers apply a ground offset, calibrated skirt panel guides and two-link arm IK. The scene origin is now at floor height. Check asset.extras.grounded before adding an external sole offset. The soleVertices indices refer to Outfit or Character before any downstream reindexing.
