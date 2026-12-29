# 角色名稱 Character name

<!-- 放入 preview.jpg 後移除這個註解 Remove this comment once preview.jpg is added
![preview](preview.jpg)
-->

一句話介紹。
One-line description.

## 檔案 Files

下載連結請用完整網址，並把 `NAME` 換成角色名。
Use the full URL for the download link and replace `NAME` with the character name.

`https://github.com/ammosu/open-characters/releases/tag/NAME-v1.0`

| 檔案 File | 內容 Contents |
|---|---|
| `NAME.blend` | 完整角色，Blender 版本 Full character, Blender version |
| `NAME.glb` | 姿勢和三角形數量 Pose and triangle count |
| `NAME-walk.blend`, `NAME-walk.glb` | 有走路動作時才列 List only if there is a walk |

## 使用說明 Notes

- 表情名稱 Shape key names
- 走路速度，公尺/秒 Walk speed in m/s
- 測試過的 Blender 版本 Tested Blender version
- 已知問題 Known flaws

## 來源與授權 Sources and licences

| 部分 Part | 來源 Source | 授權 Licence |
|---|---|---|
| 身體與骨架 Body, rig | | |
| 臉與皮膚 Face, skin | | |
| 頭髮 Hair | | |
| 衣服 Clothes | | |
| 動作，每種來源一列 Motions, one row per source | | |

## 發布前檢查 Before release

### 來源與授權 Sources and licences

- [ ] 每個部分都有來源，而且授權允許再散布 Every part has a source whose licence allows redistribution
- [ ] 每種動作都寫明授權和適用的檔案 Every motion lists its licence and the files it applies to
- [ ] 需要的出處標示和授權聲明都已附上 Required credits and licence notices are included
- [ ] AI 生成的素材已註明 AI-generated material is stated
- [ ] 沒有品牌標誌，也不是真實人物 No brand marks, not a real person

### 模型檔案 Model files

- [ ] 檔案裡沒有本機路徑或個人資訊 No local paths or personal data inside the files
- [ ] `.blend` 重新開啟後沒有遺失貼圖 The `.blend` reopens with no missing textures
- [ ] GLB 重新匯入後看起來正常 The GLB looks right after re-import
- [ ] 表情和每種動作都播放過 Every face shape and motion has been played
- [ ] 照寫明的速度移動時腳不會滑 The feet do not slide at the stated walk speed

### 說明頁 Page

- [ ] `NAME` 和空白欄位都已填好 Every `NAME` and empty cell is filled in
- [ ] `preview.jpg` 已放入，圖片註解已移除 `preview.jpg` is added and the image comment is removed
- [ ] 中文和英文內容一致 The Chinese and English say the same thing
- [ ] 檔名、三角形數量和速度與實際檔案相符 File names, triangle counts and speeds match the actual files

### 發布 Release

- [ ] Release 標籤用 `角色名-v1.0` Release tag is `name-v1.0`
- [ ] 下載連結用完整的 GitHub 網址，發布後點過可以開啟 The download link uses the full GitHub URL and opens after release
- [ ] 根目錄 README 的高精細版表格已加一列 A row is added to the full-detail table in the root README
