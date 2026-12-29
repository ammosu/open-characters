# 輕量版角色 Light characters

![all](all.jpg)

給 3D 場景用的 10 個人物、17 套造型。女大學生有六套衣服，工程師有三套，同一人物的各套造型共用一張臉。每套都有三種精細度和同樣的 16 種動作。
Ten people in seventeen looks for 3D scenes. The student has six outfits and the engineer three, and the looks of one person share a face. Each look has three levels of detail and the same 16 motions.

**輕量版只有 GLB，不含 Blender 原始檔。** 需要 `.blend` 檔時，請用高精細版的[工程師](../characters/engineer/README.md)或[女大學生](../characters/student/README.md)。其他人物沒有高精細版。
**Light versions are GLB only, with no Blender source files.** For `.blend` files, use the full-detail [engineer](../characters/engineer/README.md) or [student](../characters/student/README.md). The other people have no full-detail version.

**下載 Download** [light-v1.0](https://github.com/ammosu/open-characters/releases/tag/light-v1.0)

每套造型一個 zip。
One zip per look.

## 角色 Characters

![faces](faces.jpg)

| 檔名 Name | 角色 Character |
|---|---|
| `engineer-tee`, `engineer-oxford`, `engineer-mhoodie` | 不修邊幅的工程師，三套衣服 Unkempt engineer, three outfits |
| `student-crew`, `student-hoodie`, `student-vest`, `student-knit`, `student-pleat`, `student-dress` | 短髮女大學生（成年），六套衣服 Short-haired university student (adult), six outfits |
| `granny` | 捲髮阿嬤 Grandmother with curly grey hair |
| `boss` | 圍裙餐廳老闆 Restaurant owner in an apron |
| `runner` | 運動女生 Runner |
| `rider` | 外送員 Delivery rider |
| `uncle` | 上班族大叔 Middle-aged office worker |
| `pupil` | 穿運動校服的國中生 Junior high school student in a school tracksuit |
| `clerk` | 長髮上班族 Office worker with long hair |
| `lanky` | 戴眼鏡的瘦高大學生（成年） Tall, slim university student with glasses (adult) |

全部都是虛構人物。All characters are fictional.

## 精細度 Levels of detail

| 檔案 File | 三角形 Triangles | 大小 Size | 建議距離 Use from |
|---|---|---|---|
| `NAME_lod0.glb` | 92k–186k | 14–21 MB | 近看 close up |
| `NAME_lod1.glb` | 24k–39k | 4–5 MB | 約 5 公尺 about 5 m |
| `NAME_lod2.glb` | 10k–12k | 2.0–2.3 MB | 約 14 公尺 about 14 m |

同一套骨架（55 根主要骨頭；裙子和圍裙另有輔助骨頭）。`lod2` 靠近看時嘴部會破碎，請只用在遠處。
All share one skeleton (55 main bones; skirts and the apron add helper bones). `lod2` breaks up around the mouth when seen close, so keep it for the distance.

## 本機修正版 Local motion build

接觸修正版使用鞋底定位，請不要再固定抬高模型。座椅上緣設為 0.409 公尺，再套用角色比例。原始下載版的已知問題保留在下方供對照。手掌與裙面使用針對現有造型和動作的校正，若新增骨架或衣服，請重新進行[接觸檢查](../tools/README.md)。

The local build places the supporting sole on the ground and uses a 0.409 m seat before scaling. The original release notes below still describe the upstream files. New outfits or rigs need another contact pass.

以下是 [建置工具](../tools/README.md) 輸出的差異。上游原始 ZIP 保持不變。

- 待機保留重心變化與整理眼鏡的動作，手臂改用同一角色的放鬆姿勢作為起點。坐下、坐姿、坐著說話和起身都以站立起點定位。請將椅面放在起點後方 `asset.extras.seatBehindMetres` 公尺，模型縮放時距離跟著縮放，無須再移動角色根節點。
- 走路轉跑步時，將目前的步態週期比例加上 `asset.extras.runPhaseOffset` 後對 1 取餘數。反向切換則減掉這個值。數值由兩腳前後距離最大的時間估算。
- 原版動作秒數與長版揮手保留。遊戲中招呼另用短版。下方角色速度表列出原始版本的近似距離。

The optional local build rebases idle arms while preserving weight shifts and gestures. All four seated clips share the standing origin. Place the chair behind that origin by the model-scaled seatBehindMetres value. Add runPhaseOffset to the walk phase modulo one when starting a run, or subtract it in reverse. Distances below refer to the upstream release. The GLBs retain the long wave.

## 動作 Motions

- 循環 Loops: `Idle`, `Walk`, `Run`, `Sit`, `SitTalk`
- 單次 One-shots: `Wave`, `Bow`, `Talk`, `Cheer`, `Nod`, `Shake`, `Point`, `Clap`, `Give`, `SitDown`, `StandUp`

動作都在原地。移動角色時用下面的速度，腳才不會滑；`SitDown` 從站立位置往後坐到約 0.385 公尺高的椅子。
Motions stay on the spot. Move the character at these speeds to keep the feet planted; `SitDown` moves back onto a seat about 0.385 m high.

| 角色 Character | `Walk` 公尺/秒 m/s | `Run` 約 公尺/秒 about m/s | 坐下時往後 公尺 seat behind start, m |
|---|---|---|---|
| engineer | 0.75 | 2.3 | 0.39 |
| student | 0.78 | 2.2 | 0.30 |
| granny | 0.36 | 1.1 | 0.29 |
| boss | 0.74 | 2.0 | 0.38 |
| runner | 1.13 | 2.7 | 0.38 |
| rider | 1.09 | 2.4 | 0.43 |
| uncle | 0.66 | 1.6 | 0.36 |
| pupil | 0.80 | 2.3 | 0.30 |
| clerk | 0.84 | 1.9 | 0.33 |
| lanky | 0.98 | 2.3 | 0.49 |

同一人物的各套造型速度相同。這些速度只適用於輕量版。高精細版的慢走是另外調整的，工程師每秒 0.87 公尺，女大學生每秒 0.81 公尺。
All looks of one person use the same speed. These speeds apply to the light versions only. The full-detail slow walks were fitted separately and move at 0.87 m/s for the engineer and 0.81 m/s for the student.

## 表情 Face shapes

只有 `lod0` 有 `lod0` only: `blink_l`, `blink_r`, `squint_l`, `squint_r`, `smile`, `browup`, `jaw`, `viseme_aa`, `viseme_E`, `viseme_I`, `viseme_O`, `viseme_U`, `viseme_PP`, `viseme_FF`, `angry`, `sad`, `surprise`.

## 使用說明 Notes

- **Godot 4.8、three.js** 測過可以用。Unity、Unreal 還沒測試。 Tested in Godot 4.8 and three.js; Unity and Unreal are untested.
- **Godot:** 動作匯入後預設不循環，要自己設定。頭髮材質設成 `TRANSPARENCY_ALPHA_DEPTH_PRE_PASS`，邊緣會比較柔和。
  Imported motions do not loop until you set them to. Set the hair material to `TRANSPARENCY_ALPHA_DEPTH_PRE_PASS` for softer edges.
- 被衣服蓋住的皮膚已經移除，衣服不能脫下或更換。 Skin hidden by clothes has been removed, so clothes cannot be taken off or swapped.
- 已知小問題 Known flaws: 坐下和起身時，手會稍微陷進裙子；`lod1`、`lod2` 坐著時裙子會露出一點腿；大叔轉頭時領口旁會露出一點皮膚；長髮上班族坐下途中膝蓋會短暫穿出裙子。 Hands sink slightly into skirts while sitting down and standing up; in `lod1` and `lod2` a little leg shows through seated skirts; a little skin shows beside the uncle's collar when his head turns; the long-haired office worker's knee briefly shows through the skirt while sitting down.

## 來源與授權 Sources and licences

| 部分 Part | 來源 Source | 授權 Licence |
|---|---|---|
| 身體、骨架、眼睛、基礎皮膚、表情 Body, rig, eyes, base skin, face shapes | [MakeHuman](http://www.makehumancommunity.org/) 核心素材 core assets | CC0 |
| 臉型、頭髮、衣服、鞋子 Face shape, hair, clothes, shoes | 本專案 this project | CC0 |
| 部分布料 Some fabrics | [Poly Haven](https://polyhaven.com/) | CC0 |
| 臉部貼圖 Face textures | 取自 AI 生成的參考圖 from AI-generated reference pictures (Google Gemini) | CC0，以我們擁有的權利為限 to the extent we hold rights |
| `Walk` | 改自 adapted from [The 100STYLE Dataset - Ian Mason](https://zenodo.org/records/8127870)：剪成一個循環，並依各角色調整步伐與姿態 cut to one loop, pace and posture changed per character | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，**要標示出處 credit required** |
| `Wave` | 改自 adapted from [Handcraft](https://github.com/kevintngo/handcraft), Kevin Ngo | [MIT](../licenses/Handcraft-MIT.txt)，要保留授權聲明 keep the notice |
| 其他 14 種動作 The other 14 motions | 本專案 this project | CC0 |

每個檔案都含 `Walk` 和 `Wave`，所以直接使用整個檔案時，請附上 [`CREDITS.txt`](CREDITS.txt)。刪掉這兩個動作後，就不必標示。
Every file contains `Walk` and `Wave`, so keep [`CREDITS.txt`](CREDITS.txt) when you use a file as it is. Remove both motions and no credit is needed.

高精細版把動作分開存檔，所以只有含該動作的檔案才需要標示或保留聲明。
The full-detail versions keep motions in separate files, so only the files with those motions need the credit or notice.

Google 的條款禁止用其 AI 產生的內容開發機器學習模型；使用臉部貼圖時請自行留意。
Google's terms bar using its AI-generated content to develop machine-learning models; keep this in mind for the face textures.
