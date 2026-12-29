# 固定机位的视觉回归

目的不是给「真实感」算分，而是回答：同一把壶的壶嘴有没有跑偏？改地板材质后，有没有意外改变家具轮廓？差异究竟在什么位置？

## 固定场景

`tools/visual-scenarios.json` 固定相机位置、朝向、视场角、分辨率、曝光、时间、天气、季节和目标 ID。开发视角包含入口木地面及同一茶壶的正面、45°、侧面、背面；另留三个未用来调参的角度／光照组合。**不要用候选图反向调整相机、裁边、缩放或光线**。正常入口机位可为游玩体验独立设计；回归机位版本不随美术改稿变动。

`visual-capture.mjs` 运行真实 Three.js 场景，先固定相机和渲染参数，输出标准动态范围的实验室参考帧（ACES、无浏览器 UI），再以同一机位输出黑白可见物体 ID 遮罩。其它不透明物体仍参与深度遮挡。不使用生成式图像、浏览器截图滤镜或截图抠图代替几何遮罩。该捕获空间不是最终 HDR 面板的光度测量；实际产品显示用 `v2-check.mjs` 的浏览器截图另核验。

## 一次有边界的流程

1. 选定目标与真实来源，锁定几何/相机/曝光和 3 个保留视角，先做开发组。
2. 输出同机位的 before/after 彩色图和 `.mask.png`。只根据开发组检查一个明确问题，通常最多调整 1–2 轮，不追逐单一数字。
3. 看目标轮廓 IoU、像素绝对差异热图，以及目标／最大变化连通区的放大裁切。比较图和 mask 不会被重新配准。IoU 高只说明轮廓和遮挡一致，**不证明材质或照片真实感**。两张无关的室内照片不能这样比较。
4. 最后一次性运行保留角度，审查整张画面、局部反光、材质尺度、接地阴影和 iPad 真实触控。保留组若用于调参，其身份改为开发组，下轮另设新保留组。
5. 只提交代码、配置、必要的简短报告及一张小例图。完整图集、掩模、热图和中间图留在本地输出目录。

```sh
npm install --no-save playwright
npx playwright install chromium
python3 -m venv /tmp/fuxue-visual-env
/tmp/fuxue-visual-env/bin/pip install opencv-python-headless numpy

# 第一个参数是本地输出，第 2 个可选 dev／holdout／all。
# 同一进程中的 procedural 与 scanned 只更换木地板材质，不更换网格、相机或灯光。
node tools/visual-capture.mjs /tmp/fuxue-visual dev procedural,scanned
/tmp/fuxue-visual-env/bin/python tools/visual_qa.py \
  /tmp/fuxue-visual/procedural /tmp/fuxue-visual/scanned \
  /tmp/fuxue-dev-report --split dev

# 完成调参后在独立目录运行 holdout；也可直接以 all 做完整验收。
node tools/visual-capture.mjs /tmp/fuxue-heldout holdout procedural,scanned
/tmp/fuxue-visual-env/bin/python tools/visual_qa.py \
  /tmp/fuxue-heldout/procedural /tmp/fuxue-heldout/scanned \
  /tmp/fuxue-heldout-report --split holdout
```

变更两个版本的几何时，在它们各自的 checkout 使用**同一份已锁定的捕获协议**运行，指定同一种材质档位，再传入两个结果目录。若协议、机位元数据或图像尺寸不同，比较程序直接拒绝。没有可见的目标像素时，IoU 记为未测，不伪报 100%。

[本版真实运行示例（含 3 个保留视角）](VISUAL-QA-EXAMPLE.md)。
