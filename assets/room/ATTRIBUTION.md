# 拂雪 · 建筑与窗景

**《寒林聚禽图》 / Birds in a Grove in a Mountainous Winter Landscape**  
金代，十二世纪；可能为高燾作。绢本水墨淡设色。美国克利夫兰艺术博物馆藏，John L. Severance Fund 1966.115。

- 作品页面：[The Cleveland Museum of Art, 1966.115](https://www.clevelandart.org/art/1966.115)。
- 博物馆 [Open Access API 记录](https://openaccess-api.clevelandart.org/api/artworks/142278) 将此图标为 **CC0**；[CC0 1.0 公共领域贡献](https://creativecommons.org/publicdomain/zero/1.0/)。
- 本项目从博物馆[公开印刷版图片](https://openaccess-cdn.clevelandart.org/1966.115/1966.115_print.jpg)裁出画心，等比缩小并编码为 hanlin.webp。场景裱褙、挂绳、木轴与布局均为本项目重建，并非对藏品实物或展陈的精确复刻。

**建筑与氛围**  
房架、步步锦棂窗、板门、石砖、月窗及纹样为项目参数化建模；榆木纹、青砖蚀纹、灰泥及窗纸纤维是基于确定性随机种子的原创数学纹理（可通过 generate.py 重建）。窗外 court.webp 为本项目生成的江南冬日庭院视觉意象，并非某座真实园林的现场照片。未在建筑模块使用 NVIDIA 模型。

**V2 · 水乡与木地板**  
新增陈榆地板三张原创纹理（色彩、凹凸、粗糙度；generate-floor.py 可离线重建）。江南新远景 water-town.webp 是此项目原创生成的建筑摄影风格环境图，不是任何特定真实园林的照片或其复制。三维近岸、亭台、桥梁、瓦顶、花木均由 exterior.js 原创参数化建模；真实平面倒影由程序实时生成，水波与风动无外部网络依赖。旧版 court.webp 保留供未来冬景参考，不是 V2 当前远景。未采用 NVIDIA 数据集的素材。
