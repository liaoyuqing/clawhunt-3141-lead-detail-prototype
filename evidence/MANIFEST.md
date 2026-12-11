# 证据清单（evidence/MANIFEST）

| 文件 | 宽×高 | 字节 | sha256（前 16 位） | 内容 |
| --- | --- | --- | --- | --- |
| `evidence/AC1-detail-stages.png` | 1440×131 | 11859 | `2b043309d8fc778c` | AC1 局部：阶段进度条 1440px 宽裁切，可见 5 个阶段名与当前阶段高亮环 |
| `evidence/AC1-progress-bar.png` | 1440×1661 | 179300 | `70b5849df06145b6` | AC1 整页：5 阶段进度条齐全，第 2 阶段「已联系」蓝色高亮（当前阶段），已过阶段打勾 |
| `evidence/AC2-detail-actionbar.png` | 1440×170 | 14238 | `0537752fe0c152b5` | AC2 局部：操作区 1440px 宽裁切，置灰按钮 + 原因条特写 |
| `evidence/AC2-disabled-advance.png` | 1440×1610 | 160119 | `38f09625d4229e2e` | AC2 整页：未录跟进时「推进到「已联系」」按钮置灰，按钮下方原因条与右侧校验项同时给出原因 |
| `evidence/AC3-a-invalid-reasons.png` | 1440×900 | 106757 | `be6d02081e99ca73` | AC3 步骤 1：点「标记无效」后弹窗，4 个原因（无需求/预算不符/已选竞品/联系不上）全部可见，均未选中 |
| `evidence/AC3-b-required-error.png` | 1440×900 | 109268 | `d0c8160032d3ca46` | AC3 步骤 2：未选原因直接点「确认标记无效」，弹窗内红条提示「请先选择无效原因（必选 1 项）」，操作未生效 |
| `evidence/AC3-c-marked-invalid.png` | 1440×1704 | 190193 | `7f42aa5762c0ec05` | AC3 步骤 3：选中「预算不符」并确认后，状态标签变「已标记无效」，推进按钮置灰 |
| `evidence/AC3-invalid-reasons.gif` | 800×500 | 744440 | `e2052f476114b44a` | AC3 录屏的 GIF 预览版（800 宽，8fps） |
| `evidence/AC3-invalid-reasons.mp4` | 1440×900 | 388129 | `5c244585a6fac67e` | AC3 录屏（8.8 秒，1440x900，H.264）：标记无效弹窗 → 未选原因被拦截 → 选择原因后生效的完整交互 |
| `evidence/AC4-a-empty-followups.png` | 1440×1610 | 160119 | `38f09625d4229e2e` | AC4 状态 A 画板帧：跟进记录区空态「还没有跟进记录」+ 录入第一条跟进按钮（与 AC2 为同一页面状态的整页帧） |
| `evidence/AC4-b-viewing-unscheduled.png` | 1440×1605 | 177082 | `b508bd40b7a4ce5e` | AC4 状态 B 画板帧：带看安排卡片空态「带看未安排」，表单隐藏，带看未安排标签 |
| `evidence/AC4-c-save-failure.png` | 1440×1696 | 186967 | `9c2b566f456007c8` | AC4 状态 C 画板帧：保存失败红条（REQ-7f3a91c2）+ 已填内容保留 |
| `evidence/AC4-states-artboard.png` | 2320×1000 | 340076 | `c70de0229242b6d8` | AC4 三状态并排画板：A 无跟进空态 / B 带看未安排 / C 保存失败，各一帧 |
| `evidence/ac-states.log` | - | 2928 | `64da1bc9622e80e7` | 逐条状态断言的机器可读日志（AC / 状态项 / 期望值 / 实测值 / PASS / 证据文件） |
| `evidence/tests.log` | - | 1014 | `8daf5d499c575acb` | npm test 的真实输出（静态 8 例 + 交互 7 例） |

全部 PNG 宽度 ≥ 1400px；录像为 Playwright 录制（webm）后用 ffmpeg 转 H.264 MP4，非页面导出。
