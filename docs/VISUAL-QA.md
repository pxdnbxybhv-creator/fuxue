# 视觉比对（V3）

同一机位、焦距、分辨率、颜色输出与光照；测试中的对象有可核实的场景 ID。运行两次，分别针对实际的 baseline / candidate 工作树；不要挪相机来提高指标。两者都有相同的工具协议和 scenarios.json 时才做逐像素对比。

    node tools/visual-capture.mjs /tmp/estate all baseline
    # 在候选工作树中运行
    node tools/visual-capture.mjs /tmp/estate all candidate
    python tools/visual_qa.py /tmp/estate/baseline /tmp/estate/candidate /tmp/estate/report --split all

需要 Playwright Chromium、Python 中的 opencv-python-headless 和 numpy。工具从真实几何渲染可见物体的黑白遮挡蒙版；输出剪影 IoU、差异热图、局部放大、多个角度并排、独立留出角度。不使用无强制对齐依据的第三方房间照片计算 IoU。灯光实际画面另见 tools/estate-capture.mjs。压缩 JPG 仅供观感；像素回归使用无损 PNG。HDR 输出能力的测试与固定 SDR 图像分开。
  
[第二版固定八视角实跑实例](VISUAL-QA-EXAMPLE.md)，特定版本原工具见 [d2b3df1](https://github.com/pxdnbxybhv-creator/fuxue/tree/d2b3df1ad5b037574f220afe45c0f8228135ece1/tools)。
