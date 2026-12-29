# Open Characters 開放角色庫

可以自由使用的 3D 角色，會陸續增加。每個角色都有衣服、頭髮、骨架和表情。

Free 3D characters, with more to be added over time. Each has clothes, hair, a rig and facial expressions.

## 選擇版本 Which version to use

| | 輕量版 Light | 高精細版 Full-detail |
|---|---|---|
| 格式 Format | 只有 GLB GLB only | Blender 原始檔和 GLB Blender source files and GLB |
| 適合 Best for | 即時 3D 場景 Real-time 3D scenes | 近景、算圖和修改 Close-ups, rendering and editing |
| 精細度 Levels of detail | 三種 Three | 一種 One |
| 動作 Motions | 每個檔案都有同樣的 16 種 The same 16 in every file | 揮手與比讚、拋接球、慢走，各自分檔 Wave and thumbs up, ball toss and slow walk, in separate files |
| 角色 Characters | 10 個人物、17 套造型 Ten people in seventeen looks | 工程師和女大學生 Engineer and student |

同一個人物在兩種版本的走路速度不同，動作授權的範圍也不同，請看各版本自己的說明。
The same person walks at a different speed in each version, and the motion licences cover different files, so follow the page for the version you use.

## 場景用輕量版 Light versions for scenes

[<img src="light/all.jpg" alt="輕量版角色 Light characters" width="620">](light/README.md)

10 個人物、17 套造型，每套有三種精細度和 16 種動作（走路、小跑、坐下、說話等），可直接放進 Godot 或 three.js。只有 GLB，不含 Blender 原始檔。
Ten people in seventeen looks, with three levels of detail and 16 motions each (walking, jogging, sitting down, talking and more), ready for Godot or three.js. GLB only, with no Blender source files.

[說明 Details](light/README.md) · [下載 Download light-v1.0](https://github.com/ammosu/open-characters/releases/tag/light-v1.0)

## 高精細版 Full-detail versions

附 Blender 原始檔（真髮絲）和 GLB。
Blender source files with real hair strands, plus GLB.

| 角色 Character | 預覽 Preview | 下載 Download |
|---|---|---|
| [不修邊幅的工程師 Unkempt engineer](characters/engineer/README.md) | <img src="characters/engineer/preview.jpg" alt="工程師預覽 Engineer preview" width="420"> | [engineer-v1.0](https://github.com/ammosu/open-characters/releases/tag/engineer-v1.0) |
| [短髮女大學生 Short-haired student](characters/student/README.md) | <img src="characters/student/preview.jpg" alt="女大學生預覽 Student preview" width="420"> | [student-v1.0](https://github.com/ammosu/open-characters/releases/tag/student-v1.0) |

模型檔案較大，所以放在 [Releases](https://github.com/ammosu/open-characters/releases)。每個高精細角色各有自己的版本標籤，輕量版則共用一個。
Model files are large, so they live in [Releases](https://github.com/ammosu/open-characters/releases). Each full-detail character has its own version tag, and the light versions share one.

## 授權 Licence

- 角色模型、貼圖、圖片：[CC0 1.0](LICENSE)。可以商用、修改、再散布，不必標示出處。
- 例外：部分動作檔來自其他作者，授權寫在該角色的說明裡，MIT 原文放在 [`licenses/Handcraft-MIT.txt`](licenses/Handcraft-MIT.txt)。
- 角色都是虛構人物，臉部貼圖來自 AI 生成的圖片。請不要宣稱是真人，或說成純手工製作。

- Character models, textures and pictures are [CC0 1.0](LICENSE). You may use them commercially, modify them and redistribute them without credit.
- Some motions are an exception because they come from other authors. Their licences are listed on each character's page, and the MIT text is in [`licenses/Handcraft-MIT.txt`](licenses/Handcraft-MIT.txt).
- All characters are fictional and their face textures come from AI-generated pictures. Please do not present them as real people or as purely hand-made.

### 動作授權 Motion licences

| 版本 Version | CC BY 4.0，要標示出處 credit required | MIT，要保留授權聲明 keep the notice |
|---|---|---|
| 輕量版 Light | 每個檔案裡的 `Walk` `Walk` in every file | 每個檔案裡的 `Wave` `Wave` in every file |
| 高精細版 Full-detail | 只有 `*-walk.*` 檔案 `*-walk.*` files only | 只有 `*-greet.*` 和 `*-toss.*` 檔案 `*-greet.*` and `*-toss.*` files only |

輕量版的其他 14 種動作是 CC0。直接使用輕量版檔案時，請附上 [`light/CREDITS.txt`](light/CREDITS.txt)。
The other 14 light motions are CC0. Keep [`light/CREDITS.txt`](light/CREDITS.txt) when you use a light file as it is.

## 本機修正版 Local rebuild

[建置工具與驗證方法](tools/README.md) 可由原版下載檔產生 51 個輕量版及 8 個高精細版 GLB，修正材質、切線與蒙皮節點。上方 Release 連結仍是原版。

[Build and verify locally](tools/README.md) to regenerate 51 light and 8 full-detail GLBs with material, tangent and skin hierarchy adjustments. The release links above still point to the originals.

## 新增角色 Adding a character

複製 [`characters/_template`](characters/_template/README.md) 資料夾，照裡面的清單填寫，再到上面的高精細版表格加一列。
Copy the [`characters/_template`](characters/_template/README.md) folder, go through its checklist, and add a row to the full-detail table above.
