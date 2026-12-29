# 拂雪 · 江南书房

一个为 11 英寸 iPad Pro 的触屏与桌面浏览器设计的实时三维书房：看窗影，移步到茶席，从书架取出一册古书，翻阅原文。

[进入书房](https://pxdnbxybhv-creator.github.io/fuxue/)

![实际浏览器画面：窗下书案、青花茶席与架上藏书](assets/preview/study.jpg)

## 操作

| 动作 | iPad 与触屏 | 电脑 |
| --- | --- | --- |
| 环顾 / 行走 | 在空处拖动 / 左侧摇杆 | 鼠标拖动 / WASD 或方向键 |
| 快速移步 | 「移步」选择门前、书案、茶席、书架或窗下 | 相同 |
| 取书 | 点书脊或「藏书」 | 单击书脊或「藏书」 |
| 阅读 | 按阅读面板提供的翻页、章节、手持、案头及归架操作 | 相同，支持阅读面板所示快捷键 |
| 欣赏茶具 | 「茶席」近观，点选器物 | 相同 |
| 画质 | 右上设置；自动、精细、省电 | 相同 |

模型和纹理尽量本地化，不使用运行时 CDN，也无需账户。正文拆分，按阅读内容加载。阅读进度留在当前浏览器本地。点主页右上角的问号可查看操作说明。通常横屏能留出更宽的视野；竖屏也可以阅读。

## 藏书

《茶經》《道德經》《論語》《浮生六記》《陶庵夢憶》《紅樓夢》。除《浮生六記》仅存前四卷等版本差异外，不把缩写、节译或模拟文字当作原作。具体底本、收录范围和原始文件摘要见 [藏书出处](assets/books/SOURCES.md)。

## 显示与兼容性

需要支持原生 ES Modules、import maps 和 WebGL 2 的近期浏览器。高动态范围场景运算、色调映射和显示器实际高亮输出是三件不同的事。设置面板报告当前输出路径；如浏览器或设备不支持扩展范围，自动回落到标准输出。真机亮度、帧率、能耗、色域和实际 HDR 观感需在目标 iPad 上验证。桌面模拟尺寸不等同于 iPad 真机。

## 本地运行与 Pages

无需构建。在仓库根目录启动静态服务器：

```sh
python3 -m http.server 8000
```

打开 http://localhost:8000/ 。不要直接双击 index.html：浏览器会限制本地文件的 ES 模块与数据请求。GitHub Pages 可选择默认分支根目录发布，资源路径均支持项目子路径。

## 验证

```sh
npm install --no-save playwright
npx playwright install chromium
node tools/smoke.mjs /tmp/fuxue-check ipad
node tools/smoke.mjs /tmp/fuxue-check desktop
node tools/smoke.mjs /tmp/fuxue-check portrait
node tools/smoke.mjs /tmp/fuxue-check fallback
```

使用已安装浏览器时可设置 `CHROMIUM_EXECUTABLE`。该测试检查场景启动、藏书、视角移动、输出能力和资源错误；它不代替 Safari 和物理 HDR 显示测试。

## 项目结构

`room.js` 建筑，`furniture.js` 家具，`tea.js` 茶具，`books.js` 藏书与阅读，`engine.js` 渲染和漫游，`main.js` 整合交互。第三方引擎的 MIT 原文随附，文献和艺术作品出处见 [SOURCES](docs/SOURCES.md)。
