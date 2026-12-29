# 角色排練室 · three.js 多角色載入範例

同一個場景放兩名 runner、一名 granny 和一名 student-dress。兩名 runner 共用同一份模型資料，各自保有骨架、動作與世界座標。初始距離 8 m，只讀三個 LOD1 檔，共 12,483,436 bytes。

## 1　開始使用

使用 Node.js 20 以上、curl 與支援 WebGL 2 的瀏覽器。從倉庫根目錄執行下列指令，後續指令都在 `examples/threejs/` 執行。

下載工具會檢查 GitHub Release 提供的位元組數和 SHA-256，再將預設三套造型解壓到 models/。此指令會覆寫所選造型的四個原始檔，請先另存修改版。

```sh
cd examples/threejs
npm ci
npm run assets
npm start
```

開啟 <http://127.0.0.1:8080/>。請用 HTTP 伺服器，直接雙擊 HTML 無法正常載入 ES modules 與 GLB。可用 PORT 環境變數改連接埠。按「近景／中景／遠景」或拖動滑桿。各欄可選動作、重播，暫停時仍可切換 LOD。demo 走跑到前緣時會回到後方，方便觀察。載入器本身沒有這項位置重設。

**換造型** 可只下載要用的項目，也可將 [light-v1.0](https://github.com/ammosu/open-characters/releases/tag/light-v1.0) 的 ZIP 解壓到 models/，保留例如 models/boss/boss_lod1.glb 和 models/boss/CREDITS.txt 的目錄結構。瀏覽器不必解析 ZIP。

```sh
npm run assets -- boss engineer-tee clerk
```

開啟 <http://127.0.0.1:8080/?looks=boss,engineer-tee,clerk,boss>。頁面支援一至四欄，可重複造型。載入器沒有四人上限。若需整庫，執行 npm run assets -- --all。

## 2　資料來源與檢查範圍

本範例對應 [light/README.md @ 78a11b6](https://github.com/ammosu/open-characters/blob/78a11b6487f732af8a93f85880f621b0b87314cc/light/README.md) 和 [light-v1.0](https://github.com/ammosu/open-characters/releases/tag/light-v1.0)。模型由 Release 提供。

10 個人物、17 套造型。每套三階 LOD，各檔有同名的 16 個內嵌動作。實際掃描每檔第一組 skin 有 55、59 或 61 個關節。不要固定只複製 55 根骨頭。各套檔名、LOD 和精確統計見 [usage.csv](usage.csv)，下載檔大小和雜湊見 [release.json](release.json)。

## 3　整合到自己的場景

沿用 index.html 的 import map 或透過打包工具安裝相同版本的 three。將 src/characters.js 與 src/catalog.js 一起移入專案。下例假設已建立 scene、camera 與 renderer。

```js
import { Vector3 } from 'three'
import { CharacterPool, Character } from './src/characters.js'

const pool = new CharacterPool({base: '/models/', maxIdle: 4})
const actors = [new Character(pool,'runner','Walk'), new Character(pool,'runner','Run')]
actors.forEach((actor,i) => {
  actor.root.position.set(i * 1.5, 0, 0)
  scene.add(actor.root)
})
const eye = new Vector3()
let last = performance.now()
renderer.setAnimationLoop(now => {
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.1))
  last = now
  camera.getWorldPosition(eye)
  for (const actor of actors) {
    actor.update(dt)
    actor.follow(eye) // 不等待下載，讓舊動作持續推進
  }
  renderer.render(scene, camera)
})

// 需要切換動作時呼叫 actors[0].play('Wave')
// 場景退出時執行
function unload() {
  renderer.setAnimationLoop(null)
  for (const actor of actors) actor.dispose()
  pool.trim()
}
```

- **按需與快取**　建構角色不會下載。follow 依相機與角色根節點的世界座標距離選擇檔案，也可直接 await actor.select(1)。同一 pool 以完整 URL 共用正在執行的 Promise 和已解析的 GLTF。每個造型與 LOD 各有獨立鍵。場景移除角色時呼叫 dispose，最後一位使用者釋放後才可淘汰。maxIdle 控制閒置檔**數量**，使用最久未用優先策略。設為 0 就不留閒置快取。trim() 清除當下所有閒置項，未完成的請求仍會結束並遵守 maxIdle。
- **骨架與材質**　用 SkeletonUtils.clone 複製完整場景樹，單獨建立 AnimationMixer。幾何、材質和貼圖仍共享。改單人顏色前自行複製相關材質，並負責釋放副本。切換時先釋放舊 mixer 與實例骨架，僅在快取淘汰時釋放共享資源。預設假設每個 GLB 自含資源、各 URL 間沒有外部共用貼圖。
- **距離**　初次判斷為小於 5 m 選 LOD0，5 至未滿 14 m 選 LOD1，14 m 起選 LOD2。向外跨級多留 0.5 m 避免邊界閃動，向內維持 5 和 14 m。滑桿顯示相機 Z 軸位置，實際距離還包括角色橫向位置、高度和走跑位移。LOD2 近看嘴部會破碎，進入 14 m 內若升階還沒完成會短暫隱藏該遠景模型，動作仍持續。只有 LOD0 有臉部表情形態鍵，額外手動設定的表情不會自動跨階保留。
- **動畫**　保留外層 Group 的位置與朝向。新檔抵達時才讀取當下動作和 p = 舊 action.time / 舊 clip.duration，以同名的新 clip.duration × p 設定播放時間，並以 mixer.update(0) 套用姿勢。用遞增請求序號忽略過期回應，不取消其他角色可能共用的下載。保留的是進度，沒有淡入淡出或逐頂點插值。程式以正常播放速率運作。
- **錯誤**　選取完成回傳 true。失敗或已被更新的請求取代回傳 false，實際失敗會設定 actor.error。載入失敗會移除該 Promise，停在同一距離不會每幀重試。修正路徑後呼叫 await actor.retry() 或按「重試」。pool.loads 為載入器呼叫數，pool.hits 含合併中的請求。瀏覽器 HTTP 快取可能另行減少傳輸。

## 4　動作與走跑速度

循環共 5 種，Idle、Walk、Run、Sit、SitTalk。單次共 11 種，Wave、Bow、Talk、Cheer、Nod、Shake、Point、Clap、Give、SitDown、StandUp。單次使用 LoopOnce，SitDown 結束接 Sit，其餘接 Idle。單次播放結束的銜接為本範例選擇。座椅需自行配置，高約 0.385 m，背向偏移見表。

採 1 單位 = 1 m，父節點不縮放，本地 +Z 向前。只有 Walk 和 Run 會依速度乘以 dt 秒平移。若另做角色控制器，請避免再平移一次。改播放速率時須同步縮放移動速度。Run 為上游近似值。

| 人物及造型 | Walk m/s | Run 約 m/s | 起點往後的椅距 m |
|---|---:|---:|---:|
| engineer-tee、engineer-oxford、engineer-mhoodie | 0.75 | 2.3 | 0.39 |
| student-crew、student-hoodie、student-vest、student-knit、student-pleat、student-dress | 0.78 | 2.2 | 0.30 |
| granny | 0.36 | 1.1 | 0.29 |
| boss | 0.74 | 2.0 | 0.38 |
| runner | 1.13 | 2.7 | 0.38 |
| rider | 1.09 | 2.4 | 0.43 |
| uncle | 0.66 | 1.6 | 0.36 |
| pupil | 0.80 | 2.3 | 0.30 |
| clerk | 0.84 | 1.9 | 0.33 |
| lanky | 0.98 | 2.3 | 0.49 |

## 5　資產用量

MB 以 1,000,000 bytes 計。README 每套約 14–21、4–5、2.0–2.3 MB。下表採下載後檔案長度及網格索引計數。冷啟動假設三套造型、四人同階，無 HTTP 快取或額外傳輸壓縮。三角形按可見實例加總，不含場景地面與陰影。

| 等級 | 17 套各一檔 MB | 17 套各一人三角形 | 預設四人 GLB MB | 預設四人三角形 |
|---|---:|---:|---:|---:|
| LOD0 | 265.59 | 1,915,827 | 48.28 | 517,759 |
| LOD1 | 69.16 | 464,067 | 12.48 | 119,423 |
| LOD2 | 35.36 | 172,590 | 6.33 | 41,484 |

- 上游 17 個 ZIP 共 348,453,938 bytes。解壓的 51 個 GLB 共 370,113,788 bytes。示範三套九檔合計 67,094,556 bytes。整庫磁碟預算與場景首次傳輸量要分開看。
- 任意場景先依「造型、等級」去重加總 bytes，再依每一位角色加總 triangles。預設兩名 runner 的 LOD1 合計只讀 4,215,864 bytes，仍需繪製 66,998 個三角形。冷啟動從中景到近景再到遠景會用到九檔。來回切換可能因淘汰而重讀。
- 檔案大小無法直接預測 GPU 或 RAM。骨架、mixer 和 draw calls 隨實例增加，貼圖解碼、mipmap、材質、舊新 LOD 同時存在也會影響峰值。實機可用 renderer.info.render.triangles、calls、renderer.info.memory 的資源數量與瀏覽器記憶體工具另測，這些計數本身不代表顯存位元組。

## 6　重現驗證

```sh
npm test
npm run check
# 已安裝全部 17 套時
node tools/check.js --all > measured.csv
```

1. npm test 使用合成的 SkinnedMesh 與可控制延遲的載入器，涵蓋 17 套速度、距離邊界、快取與獨立骨架、不同片長、亂序、失敗重試、釋放與淘汰。七項已通過。
2. npm run check 檢查預設九檔的 GLB 標頭、檔長、內嵌資源、關節數、完整動作清單及授權。可用 npm run check -- boss runner 指定造型。全庫輸出可和 usage.csv 比對。
3. 啟動後開啟 <http://127.0.0.1:8080/test/verify.html> 測九檔，或安裝全庫後開啟 <http://127.0.0.1:8080/test/verify.html?all>。這個測試頁會逐檔載入指定範圍。檢查兩人同時請求、骨架隔離、Walk 1→0 和 Wave 0→2 進度、單次結束、每檔各動作 25% 時間處的取樣與位移。失敗顯示 FAIL，通過顯示 DONE。
4. 在主頁開 DevTools → Network，停用 HTTP 快取、篩選 glb 後重整，應只見三筆 lod1。切近、遠各多三筆。按暫停，確認切換前後動作與百分比一致。開網路限速，快速切換，最後顯示應跟隨最後一次選擇。要看釋放後的變化可將 maxIdle 改成 0。
5. 本次在 Node 24.24.0、Chromium 138 軟體 WebGL 環境測試，17 份 ZIP 雜湊吻合，51 個 GLB 都已實際交由 GLTFLoader、SkeletonUtils 和 AnimationMixer 處理，合計 816 組取樣。紀錄見 [verification.txt](verification.txt)。主頁實際渲染四人近中遠景，確認中景初始三次請求、一次快取命中。在裝置上仍需目視檢查足部滑動、換階外觀、坐姿穿模、髮絲透明度與效能。未逐幀驗證所有動作，也未量測手機 FPS、GPU 峰值或公網下載耗時。

上游已記錄裙子、膝蓋、手與領口可能穿模。此範例沒有修改原始模型。

## 7　授權與再散布

保留隨附的 [CREDITS.txt](CREDITS.txt) 與每套資產內相同的原文，主頁頁尾亦連到全文。所有原始 GLB 都含 Walk、Wave，即使只播 Idle 仍應附上聲明。

- 模型、貼圖、基礎骨架、其餘 14 個動作等依上游標示 CC0。涉及 MakeHuman 核心素材、Poly Haven 布料及本專案原作。虛構角色的臉部貼圖源於 Google Gemini 生成的參考圖，CC0 以原作者持有的權利為限。上游另提醒使用臉部貼圖時留意 Google 關於機器學習模型開發的限制。
- Walk 改自 Ian Mason 的 [The 100STYLE Dataset](https://zenodo.org/records/8127870)，[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。上游裁成一個循環，配合角色調整步伐與姿勢。範例未更改 GLB。
- Wave 改自 Kevin Ngo 的 [Handcraft](https://github.com/kevintngo/handcraft)，MIT。CREDITS.txt 內含完整版權及許可聲明。依上游說明，從資產中實際移除這兩個動作後才可免除這兩項標示。
- three.js、fflate 各依其 MIT 許可，安裝後可查閱 node_modules/three/LICENSE 及 node_modules/fflate/LICENSE。上述資產授權與工具依賴分開處理。

## 地形與動作混合 Terrain and transitions

在本目錄啟動伺服器後，可用 `/?terrain=up&looks=clerk,student-pleat`、`/?terrain=down&looks=student-dress` 或 `/?terrain=slope&looks=engineer-oxford`。樓梯依直線行走的步距設定，建議用 Walk 檢視。切換動作時會從當下的混合權重繼續過渡。每個角色都會保存自己的姿勢，避免影響其他共用模型的角色。

The terrain demo assumes world Y up, metres and movement along +Z. Set `actor.heightAt(x,z)` to return floor height. For discrete steps, provide `actor.stairsAt(x,z)` as in `src/demo.js`. It supplies the continuous body height, signed rise, weight, right-foot phase in [0,1) and the current and next support centre for each foot. Heights are world coordinates. Distances are relative to the actor along the travel direction. Transition and leg corrections run after animation sampling. This is a bone-based clothing approximation. It cannot resolve all fabric self-intersections.

驗證與遊戲相同的修正版時，先在專案根目錄依 tools/README.md 重建 light 模型。範例的 npm run assets 會取回上游版本。要測修正版，可在本目錄執行以下 PowerShell 指令，將衍生模型放到本機的 models 目錄。這會替換同名檔案。

~~~powershell
Get-ChildItem ../../build/repaired/light/*.glb | ForEach-Object {
    $name = $_.BaseName.Split('_')[0]
    New-Item -ItemType Directory -Force "models/$name" | Out-Null
    Copy-Item $_.FullName "models/$name"
}
$env:MATRICES = '1'
node tools/terrain.js
python ../../tools/terrain_check.py
~~~

Each model gets 80 uphill, 80 downhill and 80 sloped Walk/Run samples. The JS output gives peak nearest-sole error, root height change per sample and support-foot error on stairs in mm. The slope test permits flight and rejects penetration over 1 mm. The Python step checks triangles from these same matrices and writes build/terrain/contacts.csv. It excludes GPU wind, coplanar contacts and arbitrary transitions. For macOS or Linux use `MATRICES=1 node tools/terrain.js` followed by the same Python command.
