# 制作与扩展

`main.js` 负责装载、碰撞、相机视角和输入协调；`studio.js` 管理面板、全隐藏模式及统一环境状态。场景单位为米。引擎独享渲染循环，各模块不另开高频绘制循环。

- 建筑 `room.js`、水乡外景 `exterior.js`、文房家私 `furniture.js`、器物 `tea.js`、四艺工作台 `arts-furniture.js`。
- `books.js` 负责实体书、取阅、按需正文和书签；`activities.js` 负责围棋与书画；`qin.js` 为七弦演奏交互；`audio.js` 管理经用户手势启用的环境声和独立拨弦。
- 点击交互依据物体/上级的 `userData.interact`，场景旁的菜单提供同等的可访问入口。三维拾取不穿过实墙，进入工具界面时暂停漫游输入。
- 环境参数是 `{hour, weather, season}`。`hour` 为 0 至小于 24；`weather` 为 clear/cloudy/rain/snow/fog；`season` 为 spring/summer/autumn/winter。调度器将它应用到引擎、建筑、工作台和声音，再向 document 派发 `fuxue:environment` 事件，detail 含经引擎派生的日照和夜灯权重。未来的庭院模块可订阅事件，不需重写环境面板。
- 棋谱与笔迹变更回写三维物件。各功能只写本域 localStorage 的独立命名空间，不上传用户的作品或读书记录。
- 沉浸模式由 CSS 真正移除整个 HUD，并显式关闭引擎浮标/器物拾取；固定手势在 UI 隐藏后仍可恢复，且不依赖全屏权限。
