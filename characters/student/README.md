# 短髮女大學生 Short-haired student

![preview](preview.jpg)
![details](details.jpg)
![motions](motions.jpg)
![walk](walk.jpg)

及下巴的黑色短髮、薄瀏海、灰綠色連帽上衣、米色長褲和白色帆布鞋。虛構的成年人物。
Chin-length black bob with a light fringe, sage green hoodie, beige chinos and white canvas shoes. A fictional adult.

## 檔案 Files

到 Releases 下載 [student-v1.0](https://github.com/ammosu/open-characters/releases/tag/student-v1.0)。
Download [student-v1.0](https://github.com/ammosu/open-characters/releases/tag/student-v1.0) from Releases.

這是高精細版，附 Blender 原始檔和 GLB。即時場景可改用只有 GLB 的[輕量版](../../light/README.md)，女大學生有六套衣服。
This is the full-detail version, with Blender source files and GLB. For real-time scenes, the [light version](../../light/README.md) is GLB only and has six student outfits.

| 檔案 File | 內容 Contents |
|---|---|
| `student.blend` | 完整角色，真髮絲，Blender 5.3 Full character with real hair strands, Blender 5.3 |
| `student-greet.blend` | 揮手與比讚動作 Wave and thumbs up |
| `student-toss.blend` | 拋接球動作 Ball toss |
| `student-walk.blend` | 慢走循環（原地） Slow walk, loops on the spot |
| `student.glb` | 雙臂張開的靜態姿勢，約 45 萬個三角形 Static pose with arms spread, about 450k triangles |
| `student-greet.glb`, `student-toss.glb`, `student-walk.glb` | 含動畫 With animation |
| `student.mp4`, `student-walk.mp4` | 示範影片 Demo videos |

## 使用說明 Notes

- 表情 Shape keys: `blink_l`, `blink_r`, `squint_l`, `squint_r`, `smile`, `browup`, `jaw`。
- 眼睛 Eyes: 轉動 `eye_l`, `eye_r` 骨頭 rotate these bones。
- 衣服是照手臂自然垂下的樣子做的。手臂舉得很高時，腋下的布會拉緊變形。
  The hoodie was modelled with the arms hanging; the cloth under the armpits stretches when the arms go up high.
- 被衣服蓋住的皮膚已經整塊移除，所以衣服不能直接脫掉或換成更短的款式。
  Skin hidden by the clothes has been removed, so the clothes cannot simply be taken off or swapped for shorter ones.
- GLB 的頭髮是薄片，材質也比較簡單，看起來會比 Blender 版粗一點。
  The GLB uses hair ribbons and simpler materials, so it looks a little coarser than the Blender version.
- 慢走一個循環 80 格（60 fps），前進 1.08 公尺；放進場景時，每秒往前移動 0.81 公尺，腳就不會滑。
  One walk loop is 80 frames at 60 fps and covers 1.08 m: move the character 0.81 m per second to keep the feet planted.
- 這個速度只適用於 `student-walk.*`。輕量版女大學生的 `Walk` 是每秒 0.78 公尺，兩者不能互換。
  This speed applies to `student-walk.*` only. The light student's `Walk` moves at 0.78 m per second, so the two are not interchangeable.
- `.blend` 檔需要 Blender 5.3 或更新版本，只在 5.3 測試過。
  The `.blend` files need Blender 5.3 or later and have only been tested in 5.3.

## 來源與授權 Sources and licences

| 部分 Part | 來源 Source | 授權 Licence |
|---|---|---|
| 身體、骨架、眼睛、基礎皮膚、表情 Body, rig, eyes, base skin, expressions | [MakeHuman](http://www.makehumancommunity.org/) 核心素材 core assets | CC0 |
| 臉型、頭髮、衣服、鞋子 Face shape, hair, clothes, shoes | 本專案 this project | CC0 |
| 臉部貼圖 Face texture | 取自 AI 生成的參考圖 from AI-generated reference pictures (Google Gemini) | CC0，以我們擁有的權利為限 to the extent we hold rights |
| 揮手、比讚、拋接球動作 Wave, thumbs up, ball toss (`student-greet.*`, `student-toss.*`) | [Handcraft](https://github.com/kevintngo/handcraft), Kevin Ngo | [MIT](../../licenses/Handcraft-MIT.txt)，散布時要保留授權聲明 keep the notice |
| 慢走 Walk (`student-walk.*`) | 改自 adapted from [The 100STYLE Dataset - Ian Mason](https://zenodo.org/records/8127870)：剪成一個循環並套到本角色 cut to one loop and fitted to this character | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，要標示出處 credit required |

動作授權只影響上表列出的檔案。輕量版不同，每個檔案都含 `Walk` 和 `Wave`，請看[輕量版的授權說明](../../light/README.md)。
The motion licences affect only the files listed above. The light versions differ because every file contains `Walk` and `Wave`, as explained on the [light page](../../light/README.md).

Google 的條款禁止用其 AI 產生的內容開發機器學習模型；使用臉部貼圖時請自行留意。
Google's terms bar using its AI-generated content to develop machine-learning models; keep this in mind for the face texture.
