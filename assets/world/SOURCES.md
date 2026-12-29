# 拂雪 V3 · 江南宅院的实物扫描材质

下列图像来自 Poly Haven 原创照片扫描 PBR 资产，遵循该站官方 [CC0 许可](https://polyhaven.com/en/license)；原始文件通过 [公开文件 API](https://api.polyhaven.com/assets?t=textures) 获取并校验源文件 MD5，转为 WebP 色图（sRGB）、OpenGL 切线空间法线和粗糙度。高精档保留最大 3072px 色图、2048px 法线；兼容档最大 1280px 色图。部分基色经校准以匹配陈木、江南石瓦与石灰白墙；室内石灰白墙进一步将实拍图像的大面积水渍对比压低并保留真实细颗粒，室外苔墙完全独立。照相扫描体现材料的真实微结构；建筑、河道、屋瓦、桥、植物、庭院、地形及玩法相关空间均是原创实际三维几何，不含可行走区域的背景照片。

- floor: [Wood Floor Worn](https://polyhaven.com/a/wood_floor_worn), Dimitrios Savva.
- elm/beam: [Wooden Planks](https://polyhaven.com/a/wooden_planks), Charlotte Baglioni（摄影）、Dario Barresi（处理）；beam 为单根木板裁剪，法线切线空间分量同步旋转。
- plaster: [White Plaster 02](https://polyhaven.com/a/white_plaster_02), Rob Tuytel.
- moss-wall: [White Plaster Rough 01](https://polyhaven.com/a/white_plaster_rough_01), Rob Tuytel.
- slate: [Grey Roof Tiles 02](https://polyhaven.com/a/grey_roof_tiles_02), Rob Tuytel.
- path: [Square Cobblestone](https://polyhaven.com/a/square_cobblestone), Sơn Nguyễn.
- stone: [Japanese Stone Wall](https://polyhaven.com/a/japanese_stone_wall), Charlotte Baglioni、Rico Cilliers、Dario Barresi.
- soil: [Brown Mud 02](https://polyhaven.com/a/brown_mud_02), Rob Tuytel.
- grass: [Grass Ground](https://polyhaven.com/a/grass_ground), Charlotte Baglioni.
- bark: [Bark Willow](https://polyhaven.com/a/bark_willow), Dimitrios Savva、Dario Barresi.
- rock: [Rock Face 03](https://polyhaven.com/a/rock_face_03), Dario Barresi、Rico Cilliers.

## 几何与导航

主厅、带床私房、厨房在真实比例墙体和屋架中；主厅正门与私房连接门为实际开口。河桥完整连接两岸，水榭通过真实木栈道连接西岸。池水在可走陆地以外，镜面倒影直接重画三维建筑、植物、岸地及天空，而不是静态反射贴图。依据季节出现冬日积雪、春花、盛夏及秋色，真实植被枝叶和屋瓦几何改变。远山完全由三维起伏网格生成：六组较近低丘与三组更远多峰山脊，每组新增山脊7,695顶点；其材质均无色图、无法线贴图，采用程序化顶点颜色与物理漫反射，峰顶约18–20米（固定机位评审后已将过陡尖峰修整为江南宽缓连山）。真实空间位置产生遮挡和雾化，绝非风景照片、背景板或天空盒景物。可见天空与全局光由引擎控制。


## V4 · 清溪、性能层级、门楹
真实水底地形及卵石几何经程序构造，光学透射、Fresnel、动态流纹、焦散及高档缓存平面反射为原创着色器。低档不绘制额外反射场景，并使用实际屋瓦/枝叶/草丛/远山LOD。双岸追加三组宽缓实体远山，全部无地图贴图。

正门竖楹联「斯是陋室，惟吾德馨」出自刘禹锡《陋室铭》（唐代，公共领域）。精确八字以 [Ma Shan Zheng](https://github.com/googlefonts/mashanzheng) 书法字体栅格化，版权2018 The Ma Shan Zheng Project Authors，[SIL OFL 1.1](https://github.com/googlefonts/mashanzheng/blob/master/OFL.txt)。仅字形渲染成木匾表面材质，未在项目内复制或分发字体；木匾实体和布局为原创。门外向内看右联斯是陋室、左联惟吾德馨。
