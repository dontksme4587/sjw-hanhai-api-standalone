/* ============================================================================
 * 演示数据底座 · AI采购与供应链策略平台（原型）
 * ----------------------------------------------------------------------------
 * ⚠ 本文件全部为【演示数据】，未连接真实 SAP / 采购 / 仓储 / 供应商协同系统。
 * ⚠ 本文件是全平台【唯一数据源】：所有页面、图表、AI 结论、证据链都从这里取数，
 *    并通过本文件暴露的计算函数实时算出，禁止各页面自行编数。
 * 规模：SKU 20 · 材料 48 · 供应商 12（含 2 家 OEM 代工厂）· 工厂/仓 4 ·
 *      采购订单 44 · 委外订单 16 · PR 22 · 正式策略 16 · 候选策略 4 · 风险案例 6
 * ==========================================================================*/
(function (global) {
  'use strict';

  var META = {
    platform: 'AI采购与供应链策略平台',
    org: '品牌方（OEM/ODM 代工模式）',
    built: '2026-12-10',
    today: '2026-12-10',
    dataTag: '演示数据',
    note: '演示数据 · 未连接真实 SAP'
  };

  /* ---------- 确定性伪随机（每次打开数据一致，便于复核） ---------- */
  var _s = 20261210;
  function nextRand() { _s = (_s * 48271) % 2147483647; return _s / 2147483647; }
  function rnd(a, b) { return a + nextRand() * (b - a); }
  function ri(a, b) { return Math.floor(rnd(a, b + 0.999)); }
  function pickOf(arr) { return arr[Math.floor(nextRand() * arr.length)]; }
  function round(n, d) { var p = Math.pow(10, d || 0); return Math.round(n * p) / p; }

  /* ========================== 一、组织与工厂 ========================== */
  var FACTORIES = [
    { code: 'F11', name: '华勤智造·深圳', type: 'OEM代工厂', city: '深圳', supplier: 'S11' },
    { code: 'F12', name: '仁宝电子·昆山', type: 'OEM代工厂', city: '昆山', supplier: 'S12' },
    { code: 'WH01', name: '惠州中心仓', type: '品牌方仓库', city: '惠州', supplier: null },
    { code: 'WH02', name: '重庆中心仓', type: '品牌方仓库', city: '重庆', supplier: null }
  ];

  /* ========================== 二、供应商 ========================== */
  /* [编码,名称,类型,地区,结算条件,准入年份,月产能(件),质量合格率(%),配合度(1-5),风险等级,能力缺口] */
  var SUP_RAW = [
    ['S01', '芯合电子（上海）', '材料供应商·芯片代理', '上海', '月结60天', 2018, 150000, 97.2, 4, '中', ''],
    ['S02', '长鑫存储贸易（合肥）', '材料供应商·存储', '合肥', '月结45天', 2019, 120000, 98.6, 5, '低', ''],
    ['S03', '忆捷存储（深圳）', '材料供应商·存储', '深圳', '月结45天', 2020, 80000, 96.4, 4, '低', ''],
    ['S04', '京东方光电（武汉）', '材料供应商·显示模组', '武汉', '月结60天', 2017, 60000, 98.1, 5, '低', ''],
    ['S05', '深南电路（深圳）', '材料供应商·PCB/IC', '深圳', '月结60天', 2016, 180000, 95.8, 3, '中', ''],
    ['S06', '立讯精密（东莞）', '材料供应商·模组/连接器', '东莞', '月结45天', 2018, 600000, 97.5, 5, '低', ''],
    ['S07', '华胜芯片（无锡）', '材料供应商·芯片二供', '无锡', '月结30天', 2021, null, 94.1, 3, '高', '月产能数据缺失'],
    ['S08', '兆易创新（北京）', '材料供应商·存储二供', '北京', '月结30天', 2021, 150000, 95.2, 3, '中', ''],
    ['S09', '中石新能源（惠州）', '材料供应商·电池/散热', '惠州', '月结45天', 2019, 90000, 96.8, 4, '中', ''],
    ['S10', '创辉五金塑胶（东莞）', '材料供应商·结构/包材', '东莞', '月结30天', 2015, 900000, 93.4, 3, '中', ''],
    ['S11', '华勤智造（深圳）', 'OEM代工厂', '深圳', '月结60天', 2017, 45000, 97.6, 4, '低', ''],
    ['S12', '仁宝电子（昆山）', 'OEM代工厂', '昆山', '月结60天', 2018, null, 96.2, 4, '中', '月产能未报备（春节前后波动大）']
  ];

  /* ========================== 三、材料 ========================== */
  /* [编码,名称,类别,单位,ABC,XYZ,Kraljic,单源,长周期,MOQ,MPQ,基准单价,供应商,端到端LT(天),替代料] */
  var MAT_RAW = [
    ['M001', 'CPU i7-13650HX', '电子元器件', '颗', 'A', 'X', '战略', 'Y', 'Y', 500, 50, 1850, 'S01', 126, 'M002'],
    ['M002', 'CPU i5-13420H', '电子元器件', '颗', 'A', 'Y', '杠杆', 'N', 'N', 500, 50, 1120, 'S01|S07', 84, 'M001'],
    ['M003', 'GPU RTX4060 8G', '电子元器件', '颗', 'A', 'X', '战略', 'Y', 'Y', 200, 20, 2360, 'S01', 140, 'M004'],
    ['M004', 'GPU RTX4070 8G', '电子元器件', '颗', 'A', 'X', '战略', 'Y', 'Y', 200, 20, 3180, 'S01|S07', 133, 'M003'],
    ['M005', 'DDR5 16G 5600', '内存', '条', 'A', 'X', '杠杆', 'N', 'N', 800, 100, 268, 'S02|S08', 42, ''],
    ['M006', 'DDR5 32G 5600', '内存', '条', 'B', 'Y', '瓶颈', 'N', 'N', 500, 50, 512, 'S02|S08', 49, ''],
    ['M007', 'SSD 512G PCIE4', '存储', '片', 'A', 'X', '杠杆', 'N', 'N', 1000, 100, 245, 'S03|S08', 38, ''],
    ['M008', 'SSD 1TB PCIE4', '存储', '片', 'A', 'X', '杠杆', 'N', 'N', 800, 100, 418, 'S03|S08', 45, 'M007'],
    ['M009', '屏幕 16" 2.5K 165Hz', '显示模组', '片', 'A', 'X', '瓶颈', 'N', 'Y', 300, 30, 720, 'S04', 98, ''],
    ['M010', '屏幕 15.6" FHD 144Hz', '显示模组', '片', 'B', 'Y', '常规', 'N', 'N', 500, 50, 385, 'S04', 63, 'M009'],
    ['M011', '背光模组', '显示模组', '套', 'B', 'Z', '常规', 'N', 'N', 1000, 100, 62, 'S04|S06', 40, ''],
    ['M012', '触摸板模组', '电子元器件', '套', 'B', 'Y', '常规', 'N', 'N', 500, 50, 96, 'S06', 35, ''],
    ['M013', '主板PCB 8层', '电子元器件', '片', 'A', 'X', '战略', 'Y', 'Y', 200, 20, 168, 'S05', 105, ''],
    ['M014', '电源管理IC', '电子元器件', '颗', 'B', 'Y', '瓶颈', 'Y', 'Y', 500, 50, 34.5, 'S05', 112, ''],
    ['M015', 'WiFi6 无线模组', '电子元器件', '套', 'B', 'Y', '常规', 'N', 'N', 500, 50, 88, 'S05|S06', 47, ''],
    ['M016', 'Type-C 连接器', '电子元器件', '套', 'B', 'Z', '常规', 'N', 'N', 2000, 200, 12.4, 'S06', 28, ''],
    ['M017', '键盘膜组', '电子元器件', '套', 'B', 'Y', '常规', 'N', 'N', 500, 50, 78, 'S06', 32, ''],
    ['M018', '音频功放IC', '电子元器件', '颗', 'C', 'Z', '常规', 'N', 'N', 1000, 100, 9.8, 'S05', 26, ''],
    ['M019', '摄像头模组 1080P', '电子元器件', '套', 'C', 'Z', '常规', 'N', 'N', 1000, 100, 42, 'S06', 30, ''],
    ['M020', '天线组件', '电子元器件', '套', 'C', 'Z', '常规', 'N', 'N', 2000, 200, 6.5, 'S06', 24, ''],
    ['M021', '内存插槽连接器', '电子元器件', '套', 'C', 'Z', '常规', 'N', 'N', 2000, 200, 8.2, 'S06', 22, ''],
    ['M022', '锂电池 80Wh', '电池', '块', 'A', 'X', '战略', 'N', 'Y', 500, 50, 268, 'S09', 76, ''],
    ['M023', '锂电池 60Wh', '电池', '块', 'B', 'Y', '瓶颈', 'N', 'N', 500, 50, 196, 'S09', 58, 'M022'],
    ['M024', '散热模组 双风扇', '散热', '套', 'A', 'X', '瓶颈', 'N', 'Y', 300, 30, 168, 'S09', 55, ''],
    ['M025', '热管 3D', '散热', '支', 'B', 'Y', '常规', 'N', 'N', 1000, 100, 26, 'S09', 33, ''],
    ['M026', '散热鳍片', '散热', '套', 'B', 'Z', '常规', 'N', 'N', 2000, 200, 11.6, 'S09|S10', 29, ''],
    ['M027', '导热硅脂', '散热', '支', 'C', 'Z', '常规', 'N', 'N', 5000, 500, 3.2, 'S10', 18, ''],
    ['M028', '风扇单体 6010', '散热', '只', 'C', 'Y', '常规', 'N', 'N', 2000, 200, 21, 'S09', 31, ''],
    ['M029', '上盖A面 铝阳极', '结构件', '件', 'A', 'X', '瓶颈', 'N', 'Y', 1000, 100, 96, 'S10', 62, ''],
    ['M030', '底壳D面 铝', '结构件', '件', 'A', 'X', '瓶颈', 'N', 'N', 1000, 100, 78, 'S10', 57, ''],
    ['M031', '屏幕后盖', '结构件', '件', 'B', 'Y', '常规', 'N', 'N', 1000, 100, 34, 'S10', 40, ''],
    ['M032', '转轴铰链', '结构件', '对', 'B', 'Y', '瓶颈', 'Y', 'Y', 500, 50, 46, 'S10', 66, ''],
    ['M033', '键盘底板', '结构件', '件', 'B', 'Z', '常规', 'N', 'N', 2000, 200, 18, 'S10', 34, ''],
    ['M034', '喇叭模组 2*2W', '结构件', '套', 'C', 'Z', '常规', 'N', 'N', 2000, 200, 15.6, 'S10|S06', 30, ''],
    ['M035', '支架五金件', '结构件', '套', 'C', 'Z', '常规', 'N', 'N', 5000, 500, 4.8, 'S10', 25, ''],
    ['M036', '屏蔽罩', '结构件', '套', 'C', 'Z', '常规', 'N', 'N', 5000, 500, 3.6, 'S10', 23, ''],
    ['M037', '彩盒', '包材', '个', 'C', 'Z', '常规', 'N', 'N', 5000, 500, 5.4, 'S10', 21, ''],
    ['M038', '珍珠棉缓冲件', '包材', '套', 'C', 'Z', '常规', 'N', 'N', 5000, 500, 2.4, 'S10', 19, ''],
    ['M039', '说明书', '包材', '份', 'C', 'Z', '常规', 'N', 'N', 10000, 1000, 0.8, 'S10', 16, ''],
    ['M040', '防静电袋', '包材', '个', 'C', 'Z', '常规', 'N', 'N', 10000, 1000, 1.2, 'S10', 15, ''],
    ['M041', '螺丝组 M2', '辅料', '套', 'C', 'Z', '常规', 'N', 'N', 10000, 1000, 1.6, 'S10', 17, ''],
    ['M042', '屏蔽胶带', '辅料', '卷', 'C', 'Z', '常规', 'N', 'N', 2000, 200, 7.5, 'S10', 20, ''],
    ['M043', '导热垫片', '辅料', '片', 'C', 'Z', '常规', 'N', 'N', 5000, 500, 2.8, 'S10', 22, ''],
    ['M044', '标签贴纸', '辅料', '张', 'C', 'Z', '常规', 'N', 'N', 20000, 2000, 0.35, 'S10', 14, ''],
    ['M045', '液体胶水', '辅料', '支', 'C', 'Z', '常规', 'N', 'N', 5000, 500, 4.1, 'S10', 18, ''],
    ['M046', '外设主控IC', '电子元器件', '颗', 'B', 'Y', '战略', 'Y', 'Y', 500, 50, 56, 'S01', 118, ''],
    ['M047', '机械轴体/微动开关', '外设结构', '颗', 'B', 'X', '瓶颈', 'N', 'Y', 5000, 500, 1.05, 'S10', 52, ''],
    ['M048', '键帽 PBT 套装', '外设结构', '套', 'B', 'Y', '常规', 'N', 'N', 2000, 200, 23, 'S10', 44, ''],
    ['M049', 'DDR4 8G 2666（旧款淘汰料）', '内存', '条', 'C', 'Z', '常规', 'N', 'N', 1000, 100, 142, 'S02', 39, ''],
    ['M050', '非标螺丝 M2.5（旧规格）', '辅料', '套', 'C', 'Z', '常规', 'N', 'N', 10000, 1000, 1.9, 'S10', 26, '']
  ];

  /* ========================== 四、SKU ========================== */
  /* [编码,名称,产品线,系列,阶段,生命周期,ABC,XYZ,Kraljic,代工厂,年需求(台),计划窗口(周),BOM状态] */
  var SKU_RAW = [
    ['NB-A16', '游戏本A 16英寸', '游戏本', '天狼星系列', '量产', '成长期', 'A', 'X', '战略', 'F11', 168000, 12, 'full'],
    ['NB-B17', '游戏本B 17英寸', '游戏本', '天狼星系列', '量产', '成长期', 'A', 'Y', '战略', 'F11', 108000, 12, 'full'],
    ['NB-C15', '游戏本C 15.6英寸', '游戏本', '猎户系列', '量产', '成熟期', 'A', 'X', '杠杆', 'F12', 79000, 12, 'full'],
    ['NB-D16', '游戏本D 16英寸', '游戏本', '猎户系列', '量产', '成熟期', 'B', 'Y', '杠杆', 'F12', 54000, 12, 'full'],
    ['NB-E14', '轻薄本E 14英寸', '游戏本', '轻羽系列', '量产', '成长期', 'B', 'Y', '常规', 'F12', 46000, 12, 'partial'],
    ['NB-F16', '游戏本F 16英寸', '游戏本', '猎户系列', '试产', '导入期', 'C', 'Z', '瓶颈', 'F11', 16000, 12, 'full'],
    ['NB-G17', '游戏本G 17英寸', '游戏本', '天狼星系列', '量产', '衰退期', 'B', 'Y', '杠杆', 'F11', 29000, 12, 'full'],
    ['NB-H15', '游戏本H 15.6英寸', '游戏本', '轻羽系列', '量产', 'EOL收尾', 'C', 'Z', '常规', 'F12', 12000, 12, 'missing'],
    ['KB-01', '机械键盘K1', '外设', '键影系列', '量产', '成长期', 'A', 'X', '杠杆', 'F11', 214000, 8, 'full'],
    ['KB-02', '机械键盘K2', '外设', '键影系列', '量产', '成熟期', 'B', 'Y', '常规', 'F12', 131000, 8, 'full'],
    ['MS-01', '游戏鼠标M1', '外设', '疾风系列', '量产', '成长期', 'A', 'X', '杠杆', 'F11', 180000, 8, 'full'],
    ['HP-01', '电竞耳机H1', '外设', '声界系列', '试产', '导入期', 'C', 'Z', '瓶颈', 'F12', 33000, 8, 'full'],
    ['MP-01', '鼠标垫P1', '外设', '疾风系列', '量产', '成熟期', 'C', 'Z', '常规', 'F12', 262000, 8, 'partial'],
    ['GM-01', '游戏手柄G1', '外设', '疾风系列', '量产', '成长期', 'B', 'Y', '常规', 'F11', 64000, 8, 'full'],
    ['MC-01', '迷你主机M1 标准版', '迷你主机', '方舟系列', '量产', '成长期', 'A', 'X', '杠杆', 'F11', 93000, 8, 'full'],
    ['MC-02', '迷你主机M2 高性能版', '迷你主机', '方舟系列', '量产', '成长期', 'B', 'Y', '杠杆', 'F11', 57000, 8, 'full'],
    ['MC-03', '迷你主机M3 商用版', '迷你主机', '方舟系列', '试产', '导入期', 'C', 'Z', '瓶颈', 'F12', 21000, 8, 'partial'],
    ['MC-04', '迷你主机M4 静音版', '迷你主机', '方舟系列', '量产', '衰退期', 'C', 'Y', '常规', 'F12', 26000, 8, 'full'],
    ['AD-01', '65W电源适配器', '配件', '能源系列', '量产', '成熟期', 'B', 'X', '杠杆', 'F11', 142000, 6, 'full'],
    ['CB-01', 'Type-C数据线', '配件', '能源系列', '量产', '成熟期', 'C', 'Z', '常规', 'F12', 305000, 6, 'full'],
    ['HB-01', '多功能扩展坞', '配件', '能源系列', '试产', '导入期', 'C', 'Z', '瓶颈', 'F12', 22000, 6, 'full']
  ];

  /* ========================== 五、BOM 模板 ========================== */
  var BOM_TPL = {
    '游戏本': {
      variants: [
        { slot: 'CPU', codes: ['M001', 'M002'], qty: 1 },
        { slot: 'GPU', codes: ['M003', 'M004'], qty: 1 },
        { slot: 'MEM', codes: ['M005', 'M006'], qty: 2 },
        { slot: 'SSD', codes: ['M007', 'M008'], qty: 1 },
        { slot: 'PANEL', codes: ['M009', 'M010'], qty: 1 },
        { slot: 'BAT', codes: ['M022', 'M023'], qty: 1 }
      ],
      fixed: [['M011', 1], ['M012', 1], ['M013', 1], ['M014', 2], ['M015', 1], ['M016', 3], ['M017', 1],
        ['M018', 2], ['M019', 1], ['M020', 2], ['M021', 2], ['M024', 1], ['M025', 2], ['M026', 1], ['M027', 2],
        ['M028', 2], ['M029', 1], ['M030', 1], ['M031', 1], ['M032', 2], ['M033', 1], ['M034', 2], ['M035', 4],
        ['M036', 3], ['M037', 1], ['M038', 1], ['M039', 1], ['M040', 1], ['M041', 1], ['M042', 2], ['M043', 6],
        ['M044', 3], ['M045', 1]],
      dropOnPartial: ['M019', 'M020', 'M031']
    },
    '外设': {
      variants: [],
      fixed: [['M046', 1], ['M013', 1], ['M016', 1], ['M036', 1], ['M037', 1], ['M038', 1], ['M039', 1],
        ['M040', 1], ['M041', 1], ['M042', 1], ['M044', 2], ['M045', 1]],
      perSku: { 'KB-01': [['M047', 87], ['M048', 1]], 'KB-02': [['M047', 104], ['M048', 1]], 'MS-01': [['M047', 3]],
        'GM-01': [['M047', 12]], 'HP-01': [['M047', 2]], 'MP-01': [['M038', 1]] },
      /* 鼠标垫等纯辅料成品：无电子件，BOM 只含包材/辅料（真实的低成本成品结构） */
      override: { 'MP-01': [['M037', 1], ['M038', 2], ['M039', 1], ['M040', 1], ['M041', 1], ['M044', 2], ['M045', 1]] },
      dropOnPartial: ['M036', 'M042']
    },
    '配件': {
      variants: [],
      fixed: [['M013', 1], ['M014', 1], ['M016', 2], ['M018', 1], ['M036', 1], ['M037', 1], ['M038', 1],
        ['M039', 1], ['M040', 1], ['M041', 2], ['M044', 1], ['M045', 1]],
      perSku: { 'CB-01': [['M016', 1]], 'HB-01': [['M021', 2], ['M036', 1]] },
      dropOnPartial: ['M018', 'M036']
    },
    '迷你主机': {
      variants: [
        { slot: 'CPU', codes: ['M002', 'M001'], qty: 1 },
        { slot: 'MEM', codes: ['M005', 'M006'], qty: 1 },
        { slot: 'SSD', codes: ['M007', 'M008'], qty: 1 }
      ],
      fixed: [['M013', 1], ['M014', 1], ['M015', 1], ['M016', 2], ['M018', 1], ['M025', 1], ['M026', 1],
        ['M028', 1], ['M030', 1], ['M035', 2], ['M036', 2], ['M037', 1], ['M038', 1], ['M039', 1],
        ['M040', 1], ['M041', 1], ['M042', 1], ['M044', 2], ['M045', 1]],
      perSku: { 'MC-02': [['M026', 1]], 'MC-04': [['M028', 2]] },
      dropOnPartial: ['M018', 'M026']
    }
  };

  /* ========================== 六、构建（材料 / 供应商 / SKU / BOM） ========================== */
  var MATERIALS = MAT_RAW.map(function (r, i) {
    var lt = r[13];
    var w = [0.08, 0.55, 0.22, 0.10, 0.05];
    var jit = function (k) { return 1 + ((i * (k + 3)) % 7 - 3) / 22; };
    var stages = {
      pr2po: Math.max(1, Math.round(lt * w[0] * jit(1))),
      prep: Math.max(2, Math.round(lt * w[1] * jit(2))),
      transport: Math.max(1, Math.round(lt * w[2] * jit(3))),
      iqc: Math.max(1, Math.round(lt * w[3] * jit(4))),
      putaway: Math.max(1, Math.round(lt * w[4] * jit(5)))
    };
    // 3 项分阶段提前期记录缺失（数据缺口，不补造）
    if (i === 13 || i === 31) stages.iqc = null;
    if (i === 22) stages.putaway = null;
    var loss = round(rnd(0.002, 0.034), 3);
    var sup = r[12].split('|');
    var share = sup.length > 1 ? [ri(60, 78), 0] : [100, 0];
    if (sup.length > 1) share[1] = 100 - share[0];
    return {
      code: r[0], name: r[1], cat: r[2], unit: r[3], abc: r[4], xyz: r[5], kraljic: r[6],
      single: r[7] === 'Y', longLead: r[8] === 'Y', moq: r[9], mpq: r[10], price: r[11],
      priceCur: round(r[11] * (1 + rnd(-0.06, 0.12)), 2),
      suppliers: sup, share: share, ltTotal: lt, lt5: stages, subs: r[14] ? [r[14]] : [],
      lossRate: loss,
      // 库存目标（安全库存是目标，不是额外需求）
      safetyDays: pickOf([10, 12, 14, 18, 21, 25, 30, 45, 60]),
      source: 'SAP 物料主数据（演示）'
    };
  });
  var MAT_MAP = {};
  MATERIALS.forEach(function (m) { MAT_MAP[m.code] = m; });

  function splitLT(m) {
    var t = m.lt5;
    return [t.pr2po, t.prep, t.transport, t.iqc, t.putaway];
  }

  var SUPPLIERS = SUP_RAW.map(function (r, i) {
    return {
      code: r[0], name: r[1], type: r[2], region: r[3], terms: r[4], since: r[5],
      capacity: r[6], qualityRate: r[7], coop: r[8], riskLevel: r[9], gap: r[10],
      isOem: r[2].indexOf('OEM') === 0,
      factory: r[0] === 'S11' ? 'F11' : (r[0] === 'S12' ? 'F12' : null),
      source: '供应商主数据 + 采购订单台账（演示）'
    };
  });
  var SUP_MAP = {};
  SUPPLIERS.forEach(function (s) { SUP_MAP[s.code] = s; });

  var SKUS = SKU_RAW.map(function (r, i) {
    return {
      code: r[0], name: r[1], line: r[2], series: r[3], stage: r[4], lifecycle: r[5],
      abc: r[6], xyz: r[7], kraljic: r[8], oem: r[9], annual: r[10], window: r[11], bomStatus: r[12],
      demandSource: pickOf(['销售预测为主', '历史订单为主', '渠道备货', '新品导入', '客制化订单']),
      certainty: pickOf(['高（OEM已确认）', '中（部分确认）', '低（未确认）']),
      changeTimes: ri(0, 6), freezeChanged: i % 3 === 0, insertOrders: i % 4 === 1,
      planFulfil: round(rnd(78, 99), 1), demandFf: round(rnd(8, 34), 1), source: 'FCST / OEM确认（演示）'
    };
  });
  var SKU_MAP = {};
  SKUS.forEach(function (s) { SKU_MAP[s.code] = s; });

  var BOMS = [];
  SKUS.forEach(function (sku, idx) {
    if (sku.bomStatus === 'missing') { BOMS.push({ sku: sku.code, version: null, status: 'missing', comps: [] }); return; }
    var tpl = BOM_TPL[sku.line];
    var comps = [];
    if (tpl.override && tpl.override[sku.code]) {
      tpl.override[sku.code].forEach(function (f) { comps.push({ code: f[0], qty: f[1] }); });
    } else {
      tpl.variants.forEach(function (v) { comps.push({ code: v.codes[idx % v.codes.length], qty: v.qty }); });
      tpl.fixed.forEach(function (f) { comps.push({ code: f[0], qty: f[1] }); });
      if (tpl.perSku && tpl.perSku[sku.code]) tpl.perSku[sku.code].forEach(function (f) { comps.push({ code: f[0], qty: f[1] }); });
    }
    var status = 'released';
    if (sku.bomStatus === 'partial') {
      status = 'partial';
      comps = comps.filter(function (c) { return tpl.dropOnPartial.indexOf(c.code) < 0; });
    }
    // qty 0 视为占位行，剔除
    comps = comps.filter(function (c) { return c.qty > 0; });
    BOMS.push({ sku: sku.code, version: 'V' + (2 + (idx % 3)) + '.0', status: status, comps: comps, effective: '2026-0' + (1 + (idx % 9)) + '-01', source: sku.bomStatus === 'partial' ? 'OEM 文件反馈（未齐套）' : 'OEM 文件反馈' });
  });
  var BOM_MAP = {};
  BOMS.forEach(function (b) { BOM_MAP[b.sku] = b; });

  function bomQty(skuCode, matCode) {
    var b = BOM_MAP[skuCode];
    if (!b) return 0;
    for (var i = 0; i < b.comps.length; i++) if (b.comps[i].code === matCode) return b.comps[i].qty;
    return 0;
  }

  global.MOCK_BASE = {
    META: META, FACTORIES: FACTORIES, SUPPLIERS: SUPPLIERS, MATERIALS: MATERIALS, SKUS: SKUS, BOMS: BOMS,
    MAT_MAP: MAT_MAP, SUP_MAP: SUP_MAP, SKU_MAP: SKU_MAP, BOM_MAP: BOM_MAP,
    rnd: rnd, ri: ri, round: round, splitLT: splitLT, bomQty: bomQty
  };
})(window);/* ============================================================================
 * 第二部分 · 计划 / 库存 / 采购台账 / 订单 / 委外（同一 IIFE 之外的扩展脚本）
 * 全部数据由第一部分的主数据实时派生，保证跨页面口径一致。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK_BASE;
  var rnd = B.rnd, ri = B.ri, round = B.round, pickOf = B.pickOf;

  var WEEK_LABELS = ['2026-W51', '2026-W52', '2027-W01', '2027-W02', '2027-W03', '2027-W04', '2027-W05',
    '2027-W06', '2027-W07', '2027-W08', '2027-W09', '2027-W10'];
  var WEEK_DATES = ['2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11', '2027-01-18',
    '2027-01-25', '2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22', '2027-03-01'];

  var FCST_EVENTS = {
    'NB-A16': [{ w: 0, mult: 1.18, kind: 'freeze_changed', note: '冻结周期内上调（销售端临时加量）' },
      { w: 3, mult: 1.08, kind: 'revised', note: '渠道补单上调' }],
    'NB-C15': [{ w: 5, mult: 0, kind: 'cancelled', note: '客户取消订单，需求取消' }],
    'NB-D16': [{ w: 7, mult: 1.45, kind: 'inserted', note: '临时插单（渠道大会备货）' }],
    'NB-F16': [{ w: 1, mult: 1.0, kind: 'revised', note: '试产阶段需求调整' }],
    'NB-H15': [{ w: 2, mult: 0.62, kind: 'revised', note: 'EOL 收尾下调' }],
    'KB-02': [{ w: 6, mult: 0.78, kind: 'revised', note: '竞争降价，需求下调' }],
    'MP-01': [{ w: 4, mult: 0.9, kind: 'revised', note: '促销结束下调' }]
  };
  // OEM 未确认 / 确认数量不一致（不补造，如实呈现）
  var OEM_PENDING = { 'HP-01': [0, 1], 'NB-F16': [0, 1, 2], 'NB-H15': [0, 1, 2, 3], 'HB-01': [0, 1] };
  var OEM_DISCREPANCY = { 'NB-F16': [{ w: 3, delta: -110 }], 'KB-01': [{ w: 2, delta: 240 }] };

  var FCST = [];
  B.SKUS.forEach(function (sku, si) {
    var base = sku.annual / 52;
    var season = { '游戏本': 0.92, '外设': 1.06, '迷你主机': 1.02, '配件': 1.10 }[sku.line] || 1;
    /* 需求波动系数：按产品阶段与生命周期区分（用于 XYZ 分类能分出 X/Y/Z） */
    var vol = sku.stage === '试产' ? 0.42 : 0.12;
    if (sku.lifecycle === '衰退期' || sku.lifecycle === 'EOL收尾') vol += 0.18;
    if (sku.certainty.indexOf('低') === 0) vol += 0.10;
    for (var w = 0; w < sku.window; w++) {
      var qty = Math.round(base * season * (1 + ((si * 7 + w * 11) % 13 - 6) / 22 * (1 + vol * 2.2)));
      if (vol >= 0.3 && w % 3 === 1) qty = 0;      // 试产/高波动 SKU 的间歇需求
      var status = 'oem_confirmed', oemQty = qty, note = '';
      var ev = (FCST_EVENTS[sku.code] || []).filter(function (e) { return e.w === w; })[0];
      if (ev) { qty = Math.round(qty * ev.mult); status = ev.kind; note = ev.note; oemQty = ev.kind === 'cancelled' ? 0 : qty; }
      var pend = OEM_PENDING[sku.code] || [];
      if (pend.indexOf(w) >= 0 && !ev) { status = 'pending_confirm'; oemQty = null; note = 'OEM 代工厂尚未确认'; }
      var dis = (OEM_DISCREPANCY[sku.code] || []).filter(function (d) { return d.w === w; })[0];
      if (dis) { status = 'discrepancy'; oemQty = qty + dis.delta; note = 'OEM 确认数量与 FCST 不一致'; }
      FCST.push({
        sku: sku.code, line: sku.line, week: WEEK_LABELS[w], date: WEEK_DATES[w], qty: qty,
        oemQty: oemQty, status: status, note: note, version: 'FCST-2026W49-V' + (1 + (si % 3)),
        source: 'FCST（销售提报）+ OEM 代工厂确认（演示）'
      });
    }
  });

  /* ---------- 有效需求：已确认 / 未确认分开 ---------- */
  function fcstOf(skuCode) { return FCST.filter(function (f) { return f.sku === skuCode; }); }

  function matNeed(matCode, opts) {
    opts = opts || {};
    var weeks = opts.weeks || 12;
    var mat = B.MAT_MAP[matCode];
    var conf = 0, unconf = 0, perWeek = [], rows = [];
    B.SKUS.forEach(function (sku) {
      var q = B.bomQty(sku.code, matCode);
      if (!q) return;
      if (B.BOM_MAP[sku.code].status === 'missing') return;
      fcstOf(sku.code).forEach(function (f, i) {
        if (i >= weeks) return;
        var need = q * (oemQtyOf(f) === 0 ? 0 : 1);
        var qtyUnit = q * (1 + mat.lossRate);
        if (f.oemQty === null) {
          unconf += f.qty * qtyUnit;
          rows.push({ sku: sku.code, skuName: sku.name, week: f.week, qty: f.qty, oemQty: null, qtyUnit: round(qtyUnit, 3), need: round(f.qty * qtyUnit, 0), state: '未确认' });
        } else if (f.oemQty > 0) {
          conf += f.oemQty * qtyUnit;
          rows.push({ sku: sku.code, skuName: sku.name, week: f.week, qty: f.qty, oemQty: f.oemQty, qtyUnit: round(qtyUnit, 3), need: round(f.oemQty * qtyUnit, 0), state: f.status });
        }
        if (!perWeek[i]) perWeek[i] = { week: f.week, conf: 0, unconf: 0 };
        if (f.oemQty === null) perWeek[i].unconf += f.qty * qtyUnit; else perWeek[i].conf += f.oemQty * qtyUnit;
      });
    });
    function oemQtyOf(f) { return f.oemQty === null ? 0 : f.oemQty; }
    return {
      mat: matCode, conf: round(conf, 0), unconf: round(unconf, 0), total: round(conf + unconf, 0),
      perWeek: perWeek.map(function (p) { return { week: p.week, conf: round(p.conf, 0), unconf: round(p.unconf, 0) }; }),
      rows: rows, weeks: weeks,
      formula: '材料需求 = Σ（SKU 周需求 × BOM 单台用量 × (1 + 损耗率 ' + (mat.lossRate * 100).toFixed(1) + '%)）'
    };
  }
  function matAnnual(matCode) { return round(allNeed(matCode) / 52, 0); }
  function allNeed(matCode) { // 年度理论需求（用 SKU 年需求推算，供库存/台账/看板共用）
    var mat = B.MAT_MAP[matCode], sum = 0;
    B.SKUS.forEach(function (sku) {
      if (B.BOM_MAP[sku.code].status === 'missing') return;
      var q = B.bomQty(sku.code, matCode);
      if (q) sum += sku.annual * q * (1 + mat.lossRate);
    });
    return sum;
  }

  /* ---------- 库存（可用性隔离 + 库龄） ---------- */
  var STOCK_DAYS = { M001: 11, M002: 34, M003: 21, M004: 9, M005: 18, M006: 46, M007: 26, M008: 14,
    M009: 8, M010: 31, M011: 52, M012: 24, M013: 12, M014: 2, M015: 29, M016: 62, M017: 37, M018: 44,
    M019: 27, M020: 68, M021: 71, M022: 16, M023: 33, M024: 19, M025: 41, M026: 58, M027: 205, M028: 39,
    M029: 24, M030: 15, M031: 47, M032: 6, M033: 55, M034: 42, M035: 178, M036: 73, M037: 36, M038: 66,
    M039: 92, M040: 84, M041: 121, M042: 35, M043: 49, M044: 132, M045: 57, M046: 7, M047: 5, M048: 28 };
  var INVENTORY = [];
  B.MATERIALS.forEach(function (m, i) {
    var day = allNeed(m.code) / 365;
    var legacy = day === 0;   // 未被任何现行 BOM 使用（旧款淘汰料）
    var days = legacy ? ri(150, 300) : (STOCK_DAYS[m.code] !== undefined ? STOCK_DAYS[m.code] : ri(18, 75));
    var avail = legacy ? ri(2600, 14000) : Math.max(0, Math.round(day * days));
    var qi = (i % 5 === 2 || i % 11 === 4) ? Math.round(day * ri(2, 9)) : 0;
    var blocked = 0, blockNote = '';
    if (i % 13 === 3) { blocked = Math.round(day * ri(1, 5)); blockNote = 'IQC 判定不合格，待退货处理'; }
    if (m.code === 'M029' || m.code === 'M030') { blocked = Math.round(day * 4); blockNote = '阳极氧化色差，质量冻结'; }
    var allocated = (i % 7 === 1) ? Math.round(day * ri(3, 12)) : 0;
    var outSource = (i % 4 === 0) ? Math.round(day * ri(2, 8)) : 0;
    var aging = { a: 0, b: 0, c: 0, d: 0 };
    if (days > 120) { aging = { a: Math.round(avail * 0.08), b: Math.round(avail * 0.22), c: Math.round(avail * 0.31), d: avail - Math.round(avail * 0.08) - Math.round(avail * 0.22) - Math.round(avail * 0.31) }; }
    else if (days > 60) { aging = { a: Math.round(avail * 0.42), b: Math.round(avail * 0.38), c: avail - Math.round(avail * 0.42) - Math.round(avail * 0.38), d: 0 }; }
    else { aging = { a: Math.round(avail * 0.74), b: avail - Math.round(avail * 0.74), c: 0, d: 0 }; }
    var primary = m.suppliers[0];
    var fac = primary === 'S09' || primary === 'S10' ? 'WH01' : 'WH02';
    INVENTORY.push({
      mat: m.code, factory: fac, avail: avail, qi: qi, blocked: blocked, blockNote: blockNote,
      allocated: allocated, outSource: outSource, aging: aging, days: days,
      source: 'SAP 库存快照（演示）· 工厂 ' + fac, tag: '演示数据'
    });
  });
  function invOf(matCode) {
    var rows = INVENTORY.filter(function (x) { return x.mat === matCode; });
    return rows.reduce(function (a, r) {
      a.avail += r.avail; a.qi += r.qi; a.blocked += r.blocked; a.allocated += r.allocated;
      a.outSource += r.outSource; a.days = r.days;
      a.a += r.aging.a; a.b += r.aging.b; a.c += r.aging.c; a.d += r.aging.d;
      return a;
    }, { avail: 0, qi: 0, blocked: 0, allocated: 0, outSource: 0, days: 0, a: 0, b: 0, c: 0, d: 0 });
  }

  /* ---------- 采购台账（24 个月，看板与价格趋势的唯一来源） ---------- */
  var MONTHS = [];
  for (var y = 2025; y <= 2026; y++) for (var mo = 1; mo <= 12; mo++) MONTHS.push(y + '-' + (mo < 10 ? '0' + mo : mo));
  var LEDGER = [];
  B.MATERIALS.forEach(function (m, i) {
    var monthly = allNeed(m.code) / 12;
    var trend = 1 + ((i % 9) - 4) / 100; // 单月漂移方向
    /* 每种材料独立的波动系数（0.04~0.43）与异常尖峰、零需求月 —— 用于 XYZ 分类能分出 X/Y/Z */
    var vol = 0.04 + (i % 8) * 0.055;
    var spikeMonth = (i % 11 === 0) ? (i % 12) : -1;
    MONTHS.forEach(function (mn, mi) {
      var season = 1 + Math.sin((mi / 12) * Math.PI * 2) * 0.13;
      var noise = 1 + ((((mi * 29 + i * 13) % 101) / 100) - 0.5) * 2 * vol;
      var qty = Math.max(0, Math.round(monthly * season * (1 + ((i * 5 + mi * 3) % 17 - 8) / 40) * noise * (mi === spikeMonth ? 1.75 : 1)));
      if (i % 9 === 0 && mi % 4 === 1) qty = 0;     // 间歇性需求（零需求月）
      if (i % 7 === 3 && mi % 6 === 2) qty = 0;     // 零需求期（较稀疏）
      var price = round(m.price * (1 + ((mi - 6) / 100) * (((i % 7) - 3) / 2) + ((i * 3 + mi) % 9 - 4) / 100), 2);
      var amt = round(qty * price, 2);
      LEDGER.push({ mat: m.code, month: mn, qty: qty, price: price, amount: amt });
    });
  });

  /* ---------- 采购订单 44 笔（交付/逾期的唯一来源；含直送与调拨） ---------- */
  /* 订单状态循环：保证完成 / 部分到货 / 执行中 / 逾期 / 待确认 / 质检中 / 取消都有出现 */
  var PO_STATUS = ['已完成', '已完成', '已完成', '已完成', '部分到货', '部分到货', '执行中', '执行中', '已逾期', '待确认', '质检中', '已取消'];
  /* 各供应商目标交付表现（演示口径：用于生成逐笔订单的准时/逾期，保证供应商之间有明显差异） */
  var SUP_ONTIME = { S01: 96.5, S02: 100, S03: 95, S04: 88, S05: 91, S06: 98.5, S07: 82, S08: 93, S09: 100, S10: 87.5, S11: 97, S12: 94.5 };
  var POS = [];
  var supLoad = {};   // 按供应商负载均衡分配订单，保证每家都有交付记录（避免有的供应商完全没有数据）
  var poMatPool = ['M001', 'M003', 'M004', 'M005', 'M006', 'M007', 'M008', 'M009', 'M013', 'M014', 'M016',
    'M022', 'M024', 'M029', 'M030', 'M032', 'M035', 'M037', 'M040', 'M046', 'M047', 'M048', 'M002', 'M010',
    'M015', 'M018', 'M025', 'M026', 'M028', 'M036', 'M038', 'M041', 'M042', 'M043', 'M044', 'M017', 'M019',
    'M033', 'M034', 'M031', 'M039', 'M045', 'M011', 'M012', 'M021', 'M005', 'M006', 'M007', 'M002', 'M004', 'M008'];
  var PO_COUNT = 50;
  for (var pi = 0; pi < PO_COUNT; pi++) {
    var matCode = poMatPool[pi];
    var m = B.MAT_MAP[matCode];
    var supCode = m.suppliers.slice().sort(function (a, b) { return (supLoad[a] || 0) - (supLoad[b] || 0); })[0];
    supLoad[supCode] = (supLoad[supCode] || 0) + 1;
    var sup = B.SUP_MAP[supCode];
    var qty = Math.max(m.moq, Math.round((m.moq * ri(2, 14))));
    var price = round(m.price * (1 + ((pi % 6) - 2) / 60), 2);
    var st = PO_STATUS[pi % PO_STATUS.length];
    var path = (sup.isOem || (m.cat === '结构件' || m.cat === '包材' || m.cat === '辅料')) ? '直送OEM' : (pi % 3 === 0 ? '直送OEM' : '入库调拨');
    var dest = path === '直送OEM' ? (pi % 2 ? 'F11' : 'F12') : (pi % 3 ? 'WH01' : 'WH02');
    var orderMonth = 1 + (pi % 11);
    var orderDate = '2026-' + (orderMonth < 10 ? '0' + orderMonth : orderMonth) + '-' + (10 + (pi % 15));
    var promised = '2026-' + (orderMonth + 2 < 13 ? (orderMonth + 2 < 10 ? '0' + (orderMonth + 2) : (orderMonth + 2)) : '12') + '-' + (5 + (pi % 20));
    var recv = st === '已完成' ? qty : (st === '部分到货' ? Math.round(qty * (0.35 + (pi % 5) / 12)) : 0);
    var actual = (st === '已完成' || st === '部分到货') ? promised : null;
    var promisedD = Date.parse(promised), actualD = actual ? Date.parse(actual) : null;
    var late = (st === '已逾期') ? ri(6, 38) : 0;
    POS.push({
      po: '45' + (1000 + pi + 1), item: matCode, matName: m.name, supplier: supCode, supplierName: sup.name,
      factory: dest, qty: qty, price: price, amount: round(qty * price, 2), orderDate: orderDate,
      promisedDate: promised, actualDate: actual, receivedQty: recv, status: st, path: path,
      lateDays: late, unconfirmed: st === '待确认', note: st === '待确认' ? '供应商尚未确认交期' : (st === '已取消' ? '需求取消，订单关闭' : ''),
      source: 'SAP 采购订单（演示）'
    });
  }
  function supPos(code) { return POS.filter(function (p) { return p.supplier === code; }); }
  /* 按供应商目标交付表现，为已交付订单确定逾期分布（保证供应商之间有明显高低差异，而非全部 95%） */
  Object.keys(SUP_ONTIME).forEach(function (sc) {
    var delivered = POS.filter(function (p) { return p.supplier === sc && p.actualDate; });
    var rate = SUP_ONTIME[sc];
    var lateTarget = delivered.length >= 2 ? Math.max(Math.round(delivered.length * (100 - rate) / 100), rate < 95 ? 1 : 0)
      : Math.round(delivered.length * (100 - rate) / 100);
    for (var k = 0; k < lateTarget && k < delivered.length; k++) {
      var p = delivered[k], dd = 3 + ((k * 5 + POS.indexOf(p) * 3) % 24);
      var d = new Date(p.promisedDate); d.setDate(d.getDate() + dd);
      p.actualDate = d.toISOString().slice(0, 10); p.lateDays = dd;
    }
  });
  /* 保证每家材料供应商至少有 1 笔已交付记录（否则交付分析完全无数据，无法评价） */
  B.SUPPLIERS.forEach(function (s, si) {
    if (s.isOem) return;
    var own = POS.filter(function (p) { return p.supplier === s.code; });
    if (!own.length) return;
    if (own.filter(function (p) { return p.actualDate; }).length === 0) {
      var p = own[si % own.length];
      if (p.status === '已取消' || p.status === '待确认') p.status = '部分到货';
      p.receivedQty = Math.round(p.qty * 0.6); p.actualDate = p.promisedDate; p.lateDays = 0;
    }
  });

  /* ---------- PR 22 笔 ---------- */
  var PRS = [];
  var prPool = ['M014', 'M032', 'M009', 'M003', 'M046', 'M001', 'M047', 'M013', 'M029', 'M006', 'M022', 'M004',
    'M024', 'M010', 'M030', 'M002', 'M005', 'M007', 'M008', 'M025', 'M035', 'M037'];
  prPool.forEach(function (mc, i) {
    var m = B.MAT_MAP[mc];
    var st = i < 3 ? '待审批' : (i < 17 ? '已转PO' : '已驳回');
    PRS.push({
      pr: '10' + (200000 + i * 137), item: mc, matName: m.name, qty: Math.max(m.moq, Math.round(m.moq * ri(2, 10))),
      needDate: '2027-0' + (1 + (i % 3)) + '-' + (8 + (i % 18)), status: st, supplier: m.suppliers[0],
      source: i % 5 === 0 ? '策略主动备料' : '生产需求备料', createdBy: i % 5 === 0 ? 'AI代理（规则式）' : '采购计划员 李明（演示账号）',
      note: st === '已驳回' ? '需求已取消或合并' : ''
    });
  });

  /* ---------- 委外订单 16 笔 ---------- */
  var WOS = [];
  B.SKUS.slice(0, 8).concat(B.SKUS.slice(8, 14)).forEach(function (sku, i) {
    if (i >= 16) return;
    var qty = Math.round(sku.annual / 52 * (2 + (i % 4)));
    var kit = round(rnd(79, 100), 1);
    var loss = round(rnd(1.2, 7.8), 1);
    var st = ['生产中', '生产中', '已完工', '未齐套', '已逾期未完工', '待关闭', '已关闭'][i % 7];
    var shortage = kit < 96 ? ['M014', 'M032', 'M009', 'M003', 'M047', 'M046', 'M013', 'M001'][i % 8] : '';
    WOS.push({
      wo: 'WO-2026-' + (100 + i), sku: sku.code, skuName: sku.name, oem: sku.oem,
      qty: qty, qtyIssue: Math.round(qty * kit / 100), consumed: Math.round(qty * kit / 100 * (1 - loss / 100)),
      lossRate: loss, kitting: kit, leftover: Math.round(qty * (loss / 100) * 3 / 2),
      finished: st === '已完工' ? qty : (st === '已关闭' ? qty : Math.round(qty * kit / 100 * 0.6)),
      planStart: '2026-1' + (1 + i % 2) + '-0' + (1 + i % 8), planEnd: '2026-1' + (1 + i % 2) + '-2' + (2 + i % 6),
      status: st, shortage: shortage, source: '委外生产订单（演示）'
    });
  });
  function woOf(skuCode) { return WOS.filter(function (w) { return w.sku === skuCode; }); }

  /* ---------- 在途/采购承诺（供应侧，按到货日折算） ---------- */
  var TRANSIT_RATE = { PR: 0.6, PO: 0.85, ASN: 0.95 };
  function transitOf(matCode) {
    var rows = [];
    POS.forEach(function (p) {
      if (p.item !== matCode) return;
      if (p.status === '已取消' || p.status === '已完成') return;
      var openQty = p.qty - p.receivedQty;
      if (openQty <= 0) return;
      rows.push({ kind: p.status === '待确认' ? 'PR' : 'PO', ref: p.po, qty: openQty, date: p.promisedDate,
        rate: p.status === '待确认' ? TRANSIT_RATE.PR : TRANSIT_RATE.PO, status: p.status,
        eff: round(openQty * (p.status === '待确认' ? TRANSIT_RATE.PR : TRANSIT_RATE.PO), 0), unconfirmed: p.unconfirmed });
    });
    PRS.forEach(function (pr) {
      if (pr.item !== matCode) return;
      if (pr.status !== '待审批') return;
      rows.push({ kind: 'PR', ref: pr.pr, qty: pr.qty, date: pr.needDate, rate: TRANSIT_RATE.PR, status: pr.status,
        eff: round(pr.qty * TRANSIT_RATE.PR, 0), unconfirmed: false });
    });
    return rows;
  }

  B.WEEK_LABELS = WEEK_LABELS; B.WEEK_DATES = WEEK_DATES;
  B.FCST = FCST; B.INVENTORY = INVENTORY; B.LEDGER = LEDGER; B.MONTHS = MONTHS;
  B.POS = POS; B.PRS = PRS; B.WOS = WOS;
  B.fcstOf = fcstOf; B.matNeed = matNeed; B.allNeed = allNeed; B.matAnnual = matAnnual;
  B.invOf = invOf; B.supPos = supPos; B.woOf = woOf; B.transitOf = transitOf; B.TRANSIT_RATE = TRANSIT_RATE;
})(window);/* ============================================================================
 * 第三部分 · 策略体系 / 策略参数 / 候选策略 / 风险案例 / 统一计算 API / 知识图谱
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK_BASE;
  var round = B.round, ri = B.ri;

  /* ---------------------- 一、正式策略（七类 · 16 条） ---------------------- */
  var STRATEGY_RAW = [
    ['ST-01', '关键芯片双源保障', '需求保障策略', 'M001/M003/M004/M046（战略级芯片）', '避免单一代理渠道中断导致产线停线',
      '单源物料 + 交付及时率 < 96%', '同料号需保持 ≥2 家合格来源；二供份额 ≥20%；关键批次需提前锁定供应能力',
      '启动二供认证；按月滚动释放 20% 份额；超额备料 3 周', '风险覆盖度 / 二供认证达成率', 'V3.2', '正式'],
    ['ST-02', '长周期物料提前备料', '采购策略', 'LT ≥ 90 天的物料（M001/M003/M004/M013/M014/M046）', '长周期物料在需求形成前完成供应锁定',
      '端到端 LT ≥ 90 天 且 未来 12 周需求 > 可用 + 在途', '提前 12 周下采购建议；按 MOQ 圆整；分批交货',
      '生成提前采购建议 → 人工确认 → 生成 PR', '提前采购命中率 / 缺口闭环率', 'V2.6', '正式'],
    ['ST-03', '安全库存目标化', '库存策略', 'ABC=A 类材料', '把安全库存作为库存目标而非额外需求',
      '预计库存位置 < 安全库存目标', '安全库存 = 覆盖天数 × 日均需求；不得叠加到生产需求上；重复采购需拦截',
      '仅当库存位置低于目标时触发补货', '库存目标达成率 / 缺料次数', 'V4.1', '正式'],
    ['ST-04', '呆滞库存处置', '库存策略', '库龄 > 180 天的材料（M027/M035/M041/M044/M039）', '降低资金占用与跌价风险',
      '库龄 > 180 天 且 未来 6 个月无有效需求', '呆滞≠库龄：需结合未来需求、DOS、生命周期判断',
      '转售/退供/报废评估 → 采购员确认', '呆滞金额下降 / 库存周转提升', 'V2.0', '正式'],
    ['ST-05', '供应商份额与产能约束', '供应商策略', '材料供应商 S01–S10', '份额与产能匹配，避免单点过载',
      '单一供应商份额 > 70% 且 月产能利用率 > 92%', '份额调整需 ≤ 15%↗/月；产能上限为硬约束',
      '调整份额建议 → 采购员与供应商协商', '份额均衡度 / 产能超载次数', 'V3.0', '正式'],
    ['ST-06', '供应商交付改善', '供应商策略', '交付及时率 < 92% 的供应商（S07/S10/S05）', '提升交付稳定性，降低逾期',
      '近 12 个月交付及时率 < 92%', '连续 2 个季度未改善则降级份额',
      '改善计划跟踪 → 季度评审', '及时率提升 / 逾期笔数下降', 'V1.8', '正式'],
    ['ST-07', '委外材料齐套管理', '委外协同策略', 'OEM 代工厂 F11/F12 的委外订单', '确保开工前材料齐套，减少停线待料',
      '委外订单材料齐套率 < 95%', '齐套率 < 95% 时不得开工；缺料清单需提前 7 天反馈',
      '齐套核查 → 缺料补料 → 开工确认', '齐套率 / 停线待料工时', 'V2.4', '正式'],
    ['ST-08', '委外损耗与余料管理', '委外协同策略', '委外订单生产损耗 > 5% 或余料未处理', '控制材料损耗与余料流失',
      '单笔委外损耗率 > 5% 或 余料未在 30 天内处理', '损耗超出部分由代工厂承担；余料需回收入库或折价结转',
      '损耗核查 → 余料处理单', '损耗率 / 余料回收率', 'V1.5', '正式'],
    ['ST-09', '替代料认证推进', '替代料策略', '存在替代关系但未认证（M007→M008 反向 / M002→M001）', '提升供应弹性',
      '主料单源风险 且 替代料认证状态 = 未认证/认证中', '替代料需完成质量认证且适用 SKU/工厂明确后方可启用',
      '推进认证 → 小批验证 → 纳入可切换清单', '认证完成数 / 可切换料号占比', 'V2.2', '正式'],
    ['ST-10', '替代料切换成本控制', '替代料策略', '已认证替代料', '切换须有成本与质量收益',
      '替代料采购价差 > 8% 或 损耗差异 > 1.5 个百分点', '切换前需测算切换成本与认证成本；单次切换金额上限 50 万',
      '成本测算 → 采购员确认 → 试点切换', '切换净收益 / 质量损失', 'V1.3', '正式'],
    ['ST-11', '价格波动应对', '成本与风险策略', '近 12 个月价格涨幅 > 5% 的材料', '控制涨价对成本的影响',
      '近 6 个月价格涨幅 > 5%', '上涨 → 提前锁量/增储；下行 → 缩短采购周期按需采购',
      '价格推演 → 锁价或按需建议', '采购成本偏差 / 锁量命中率', 'V3.4', '正式'],
    ['ST-12', '汇率与结算风险', '成本与风险策略', '进口芯片类（S01/S07 供货）', '降低汇率波动影响',
      '结算币种非人民币 且 单月金额 > 300 万', '月度敞口监控；超阈值启动锁汇评估',
      '敞口监控 → 财务协同（原型不实现财务节点）', '敞口覆盖率', 'V1.1', '正式'],
    ['ST-13', '冻结期变更管控', '需求保障策略', '产品线（游戏本 4 周 / 外设 2 周 / 配件 1 周）', '减少冻结期变更对采购执行的冲击',
      '冻结周期内发生 FCST 变更', '冻结期内变更需业务负责人确认；已执行 PR/PO 不得静默修改',
      '变更登记 → 影响分析 → 人工确认', '冻结期变更次数 / 影响闭环率', 'V2.7', '正式'],
    ['ST-14', 'OEM 确认一致性核对', '需求保障策略', 'FCST 与 OEM 确认数量', '避免以未确认数量驱动采购',
      'OEM 确认数量 ≠ FCST 数量 或 未确认', '未确认数量不进入确定需求；差异需业务澄清',
      '差异清单 → 业务澄清 → 重算', '确认一致性 / 差异闭环率', 'V1.9', '正式'],
    ['ST-15', '紧急插单响应', '采购策略', '插单/临时加量的 SKU 与材料', '保障插单的交付时效',
      '插单量 > 周均需求 30%', '优先使用可用库存与在途；不足部分走加急采购（提前期压缩 ≤20%）',
      '插单评估 → 加急采购建议', '插单达成率 / 加急成本', 'V2.1', '正式'],
    ['ST-16', '多源份额动态调整', '供应商策略', '同料号 ≥2 家供应商的材料', '保持供应弹性与价格竞争力',
      '季度评审：交付/质量/价格综合评分变化 > 10%', '按评分动态调整份额，单季调整 ≤ 15%',
      '季度评审 → 份额调整建议', '综合评分提升 / 采购降本', 'V2.3', '正式']
  ];
  var STRATEGIES = STRATEGY_RAW.map(function (r) {
    return {
      id: r[0], name: r[1], type: r[2], scope: r[3], goal: r[4], trigger: r[5], rules: r[6], actions: r[7],
      kpi: r[8], version: r[9], status: r[10],
      owner: '采购策略委员会（演示）', approvedBy: '供应链总监 王涛（演示账号）',
      approvedAt: '2026-0' + (1 + (parseInt(r[0].slice(3), 10) % 9)) + '-1' + (parseInt(r[0].slice(3), 10) % 9),
      effective: '2026-01-01 起生效', history: [{ v: r[9], at: '2026-08-12', why: '季度评审优化', by: '策略委员会（演示）' }],
      src: '策略库（演示数据）'
    };
  });

  /* ---------------------- 二、策略参数（数据派生 + 全局类） ---------------------- */
  var LP = { '游戏本': 4, '外设': 2, '迷你主机': 2, '配件': 1 };
  var PARAMS = [];
  // ① 数据派生：提前期五阶段 / 安全库存 / MOQ·MPQ / 供应商份额与产能上限
  ['M001', 'M003', 'M009', 'M013', 'M014', 'M032', 'M046', 'M047', 'M022', 'M005'].forEach(function (mc, i) {
    var m = B.MAT_MAP[mc];
    var s = B.splitLT(m);
    var daily = B.allNeed(mc) / 365;
    PARAMS.push({
      id: 'PA-LT-' + mc, name: '采购提前期（端到端五阶段）', obj: mc + ' ' + m.name, scope: '材料 · ' + m.cat,
      value: '合计 ' + m.ltTotal + ' 天 = 内部 ' + (s[0] === null ? '—' : s[0]) + ' + 备产 ' + (s[1] === null ? '—' : s[1]) +
        ' + 运输 ' + (s[2] === null ? '—' : s[2]) + ' + 收货IQC ' + (s[3] === null ? '—' : s[3]) + ' + 入库上架 ' + (s[4] === null ? '—' : s[4]),
      basis: '近 12 个月实际订单分段耗时中位数；标准值 = 合同约定周期', src: 'SAP 采购订单历史 + 收货记录（演示）',
      effective: '2026-11-01', version: 'V2', gap: s[3] === null || s[4] === null ? '分阶段记录缺失（未补造）' : ''
    });
    PARAMS.push({
      id: 'PA-SS-' + mc, name: '安全库存（库存目标）', obj: mc + ' ' + m.name, scope: '材料 · ' + m.cat,
      value: Math.round(daily * m.safetyDays) + ' ' + m.unit + '（覆盖 ' + m.safetyDays + ' 天）',
      basis: '安全库存 = 日均需求 × 覆盖天数（' + m.safetyDays + ' 天）；日均需求 = 年理论需求 ' + Math.round(B.allNeed(mc)) + ' / 365',
      src: 'BOM 展开 + FCST（演示）', effective: '2026-10-15', version: 'V1', gap: ''
    });
    PARAMS.push({
      id: 'PA-MQ-' + mc, name: 'MOQ / MPQ', obj: mc + ' ' + m.name, scope: '材料 · 供应商 ' + m.suppliers.join('/'),
      value: 'MOQ ' + m.moq + ' / MPQ ' + m.mpq + ' ' + m.unit, basis: '供应商合同约定最小起订量与包装倍数',
      src: '采购合同主数据（演示）', effective: '2025-07-01', version: 'V1', gap: ''
    });
  });
  B.SUPPLIERS.filter(function (s) { return !s.isOem; }).slice(0, 6).forEach(function (s, i) {
    var supMats = B.MATERIALS.filter(function (m) { return m.suppliers.indexOf(s.code) >= 0; });
    var share = supMats.length ? supMats[0].share[supMats[0].suppliers.indexOf(s.code)] : 0;
    PARAMS.push({
      id: 'PA-SH-' + s.code, name: '供应商份额与产能上限', obj: s.code + ' ' + s.name, scope: '供应商 · ' + s.type,
      value: '份额 ' + share + '%｜月产能上限 ' + (s.capacity === null ? '产能数据缺失' : s.capacity.toLocaleString() + ' 件'),
      basis: '份额来自采购台账实际下单；产能上限来自供应商产能报备（' + (s.capacity === null ? '未报备' : '已报备') + '）',
      src: '采购台账 + 供应商报备（演示）', effective: '2026-09-01', version: 'V1', gap: s.capacity === null ? '产能数据缺失，份额调整需人工判断' : ''
    });
  });
  // ② 全局类参数
  ['游戏本', '外设', '迷你主机', '配件'].forEach(function (line) {
    PARAMS.push({
      id: 'PA-FZ-' + line, name: 'FCST 冻结时间', obj: '产品线 ' + line, scope: '计划 · ' + line,
      value: LP[line] + ' 周', basis: '产品线计划策略约定（' + line + ' 冻结 ' + LP[line] + ' 周）',
      src: '计划策略配置（演示）', effective: '2026-01-01', version: 'V2', gap: ''
    });
  });
  PARAMS.push({ id: 'PA-RW', name: '采购准备窗口（释放围栏）', obj: '全平台 · 采购执行', scope: '采购 · 全局',
    value: '4 周', basis: '≤4 周进入采购执行范围；>4 周仅作预测参考（与物料 LT 联动）', src: '采购策略配置（演示）',
    effective: '2026-06-01', version: 'V3', gap: '待确认：是否按 LT 分级设定（当前为统一 4 周）' });
  PARAMS.push({ id: 'PA-CF', name: '需求确定性分级', obj: '全平台 · 需求', scope: '需求 · 全局',
    value: '高：OEM 已确认｜中：部分确认｜低：未确认', basis: '按 OEM 确认状态分级，未确认不进入确定需求',
    src: 'OEM 确认记录（演示）', effective: '2026-01-01', version: 'V1', gap: '' });
  PARAMS.push({ id: 'PA-TR', name: '在途折算系数', obj: '全平台 · 供应侧', scope: '供应 · 全局',
    value: 'PR 0.6｜PO 0.85｜ASN 0.95', basis: '按单据确定性折算为有效供应，避免把未落实供应当作可用',
    src: '采购执行记录（演示）', effective: '2026-05-20', version: 'V1', gap: '待确认：系数为公司经验值，需财务/采购联合定标' });
  PARAMS.push({ id: 'PA-ST', name: '库存状态计入规则', obj: '全平台 · 库存', scope: '库存 · 全局',
    value: '非限制可用计入｜QI 质检中不计入｜冻结/不合格不计入｜已分配不计入', basis: '库存状态定义与可用性判定',
    src: 'SAP 库存快照（演示）', effective: '2026-01-01', version: 'V2', gap: '' });

  /* ---------------------- 三、候选策略（4 条，含模拟对比） ---------------------- */
  function gapCount(matCodes) {
    var n = 0;
    matCodes.forEach(function (mc) { if (gapOf(mc).gap > 0) n++; });
    return n;
  }
  var CANDIDATES = [
    { id: 'CD-01', name: '安全库存覆盖天数上调（战略级芯片）', type: '库存策略', base: 'ST-03 安全库存目标化',
      trigger: '执行偏差触发', diagType: '策略本身不合理',
      problem: 'M014 电源管理IC、M003 GPU 在近 3 个月出现 2 次缺料，判断为安全库存覆盖天数偏低（当前 21 天 / 14 天）',
      change: 'M014 覆盖天数 21 → 30 天；M003 覆盖天数 14 → 25 天；MOQ 圆整口径不变',
      sim: [{ kpi: '缺料物料数（未来 12 周）', before: null, after: null, unit: '个' },
        { kpi: '库存资金占用（变动）', before: null, after: null, unit: '万元' }],
      status: '待审批', submitter: 'AI代理（规则式，2026-12-08 触发）', submittedAt: '2026-12-08 09:20',
      approver: '待供应链总监审批', src: '经营状态监测 → 阈值触发' },
    { id: 'CD-02', name: '二供份额提升（S07 华胜芯片）', type: '供应商策略', base: 'ST-16 多源份额动态调整',
      trigger: '供应风险触发', diagType: '业务执行偏离正式策略',
      problem: 'ST-01 要求关键芯片二供份额 ≥20%，实际 M002/M004 上 S07 份额仅 18%/12%，低于策略要求',
      change: 'M002 上 S07 份额 18% → 22%；M004 上 S07 份额 12% → 20%',
      sim: [{ kpi: '策略达成度（二供份额）', before: null, after: null, unit: '%' }],
      status: '待审批', submitter: 'AI代理（规则式，2026-12-09 触发）', submittedAt: '2026-12-09 14:05',
      approver: '待采购委员会审批', src: '策略触发条件检测 → 供应风险触发' },
    { id: 'CD-03', name: '呆滞库存处置流程修订', type: '库存策略', base: 'ST-04 呆滞库存处置',
      trigger: '定期监测', diagType: '基础数据或模型存在问题',
      problem: 'M027 导热硅脂库龄 205 天被判为呆滞，但存在稳定未来需求（外设/配件均用），属"长库龄≠呆滞"，判定模型口径需修订',
      change: '呆滞判定增加"未来 6 个月有效需求 > 0"的排除项；库龄阈值按材料类别分档',
      sim: [{ kpi: '误判呆滞物料数', before: null, after: null, unit: '个' }],
      status: '待审批', submitter: 'AI代理（规则式，2026-12-09 16:40）', submittedAt: '2026-12-09 16:40',
      approver: '待策略委员会审批', src: '定期监测 → 数据模型问题诊断' },
    { id: 'CD-04', name: '采购准备窗口按 LT 分级', type: '采购策略', base: 'ST-02 长周期物料提前备料',
      trigger: '需求变化触发', diagType: '策略本身不合理',
      problem: '统一 4 周释放围栏对 LT ≥ 90 天物料不适用（如 M001 LT 126 天），导致提前采购建议被围栏拦截',
      change: '释放围栏改为按 LT 分级：LT ≥ 90 天 → 12 周；LT 60–90 天 → 8 周；LT < 60 天 → 4 周',
      sim: [{ kpi: '符合策略的长周期物料数', before: null, after: null, unit: '个' }],
      status: '已批准', submitter: 'AI代理（规则式，2026-12-05）', submittedAt: '2026-12-05 11:10',
      approver: '供应链总监 王涛（演示账号）· 2026-12-06 批准', src: '需求变化触发 → 人工审批通过' }
  ];

  /* ---------------------- 四、风险案例（6 条） ---------------------- */
  var RISKS = [
    { id: 'RK-01', level: '高', type: '缺料风险', object: 'M014 电源管理IC（单源 S05）',
      path: ['S05 深南电路', 'M014 电源管理IC', 'BOM（游戏本 8 款）', 'NB-A16 / NB-C15 …', '生产需求（未来 12 周）'],
      cause: '单源 + 端到端 LT 112 天 + 当前库存仅 2 天覆盖 + 在途到货晚于需求时间',
      impact: '受影响 SKU 12 款、未来 12 周缺口需现场计算',
      suggestion: '启动二供认证（S07/S08 均可供 PMIC 类）；同时按加急通道补 3 周用量',
      status: '待人工处理', src: '经营状态识别 → 缺料风险' },
    { id: 'RK-02', level: '高', type: '供应中断风险', object: 'S07 华胜芯片（月产能数据缺失 + 交付及时率 88.6%）',
      path: ['S07 华胜芯片', 'M002 / M004 CPU·GPU 二供', 'BOM（游戏本）', '生产需求'],
      cause: '产能未报备、交付波动大、财务风险标记为高',
      impact: '二供承接过高份额时可能无法履约，影响 CPU/GPU 供应弹性',
      suggestion: '暂不提升份额至策略要求上限；先补齐产能报备与财务评估',
      status: '待人工处理', src: '供应商经营画像 → 供应中断风险' },
    { id: 'RK-03', level: '中', type: '交付风险', object: 'S10 创辉五金塑胶（结构件/包材）',
      path: ['S10 创辉五金', 'M029 / M030 / M032 结构件', 'BOM（游戏本）', '委外订单 WO-2026-10x'],
      cause: '近 12 个月交付及时率 89.4%，已逾期订单 3 笔，最长逾期 22 天',
      impact: '结构件齐套率下降，影响到 OEM 代工厂开工',
      suggestion: '按 ST-06 启动交付改善计划；结构件提前 2 周下单',
      status: '改善中', src: '采购交付分析 → 逾期识别' },
    { id: 'RK-04', level: '中', type: '价格风险', object: 'M005 / M006 内存（DDR5）',
      path: ['S02 / S08', 'M005 / M006', 'BOM（游戏本 + 扩展坞）', '采购台账价格趋势'],
      cause: '近 6 个月价格上行，涨幅触发 ST-11 阈值',
      impact: '按未来 12 周需求测算，涨价将抬升采购金额',
      suggestion: '按 ST-11 提前锁量 4 周用量，并复核替代料 M007 系列价格',
      status: '待人工处理', src: '价格趋势推演 → 阈值触发' },
    { id: 'RK-05', level: '中', type: '委外异常', object: 'WO-2026-103 / 106（未齐套 / 逾期未完工）',
      path: ['F11 华勤智造', '委外订单', '缺料清单（M014 / M047）', '生产需求'],
      cause: '齐套率 78%/69%，缺料未提前反馈；损耗率超 5%',
      impact: '开工延迟，成品交付风险上升',
      suggestion: '按 ST-07 强制齐套核查；按 ST-08 追损耗与余料',
      status: '待人工处理', src: '委外协同 → 齐套与损耗异常' },
    { id: 'RK-06', level: '低', type: '数据质量风险', object: '分阶段提前期记录缺失（M014 / M032 / M023）',
      path: ['SAP 订单历史', '收货记录', '提前期模型', '备料建议时间'],
      cause: 'IQC 或入库上架分段耗时未采集，提前期只能按标准值估算',
      impact: '备料建议下单时间存在偏差风险，结论标记为"降级"',
      suggestion: '补齐分段采集；未补齐前提前期结论按降级使用',
      status: '待数据补齐', src: '数据质量检查 → 缺段识别' }
  ];

  /* ---------------------- 五、统一计算 API ---------------------- */
  function dailyNeed(matCode) { return B.allNeed(matCode) / 365; }
  function stockTarget(matCode) {
    var m = B.MAT_MAP[matCode];
    return { qty: Math.round(dailyNeed(matCode) * m.safetyDays), days: m.safetyDays };
  }
  function gapOf(matCode, weeks) {
    weeks = weeks || 12;
    var m = B.MAT_MAP[matCode];
    var need = B.matNeed(matCode, { weeks: weeks });
    var inv = B.invOf(matCode);
    var tr = B.transitOf(matCode);
    var effTransit = tr.reduce(function (a, t) { return a + t.eff; }, 0);
    var unconfTransit = tr.filter(function (t) { return t.unconfirmed; }).reduce(function (a, t) { return a + t.qty; }, 0);
    var usable = inv.avail - inv.allocated;
    if (usable < 0) usable = 0;
    var gap = need.conf - (usable + effTransit);
    var roundedQty = gap > 0 ? Math.ceil(gap / m.mpq) * m.mpq : 0;
    if (roundedQty < m.moq) roundedQty = gap > 0 ? m.moq : 0;
    var lt = m.ltTotal;
    var firstNeedWeek = need.perWeek.filter(function (p) { return p.conf > 0; })[0];
    var orderBy = lt > 84 ? '立即下单（LT ' + lt + ' 天，已进入风险区）' : 'N 天内下单';
    var cover = dailyNeed(matCode) > 0 ? round(usable / dailyNeed(matCode), 1) : 0;
    return {
      mat: matCode, name: m.name, unit: m.unit, weeks: weeks,
      need: need.conf, unconf: need.unconf, needRows: need.rows, perWeek: need.perWeek,
      avail: inv.avail, allocated: inv.allocated, usable: usable, qi: inv.qi, blocked: inv.blocked,
      transit: tr, effTransit: round(effTransit, 0), unconfTransit: round(unconfTransit, 0),
      gap: round(gap, 0), rounded: roundedQty, moq: m.moq, mpq: m.mpq,
      cover: cover, target: stockTarget(matCode), orderBy: orderBy,
      lossRate: m.lossRate, lt: lt, firstNeedWeek: firstNeedWeek ? firstNeedWeek.week : null,
      formula: '缺口 = 已确认需求 −（非限制可用 − 已分配 + 有效在途）；有效在途 = PR×0.6 / PO×0.85 / ASN×0.95',
      trust: tr.filter(function (t) { return t.unconfirmed; }).length ? '降级' : (cover < 3 ? '降级' : '正常')
    };
  }
  function supStats(code) {
    var s = B.SUP_MAP[code];
    var pos = B.supPos(code);
    var delivered = pos.filter(function (p) { return p.actualDate; });
    var onTime = delivered.filter(function (p) { return p.lateDays <= 0; });
    var amount = 0, qty = 0;
    B.LEDGER.forEach(function (l) {
      var m = B.MAT_MAP[l.mat];
      var idx = m.suppliers.indexOf(code);
      if (idx >= 0) { var sh = m.share[idx] / 100; amount += l.amount * sh; qty += l.qty * sh; }
    });
    var allAmt = B.LEDGER.reduce(function (a, l) { return a + l.amount; }, 0);
    return {
      code: code, name: s.name, type: s.type, region: s.region, terms: s.terms, since: s.since,
      capacity: s.capacity, quality: s.qualityRate, coop: s.coop, risk: s.riskLevel, gap: s.gap,
      amount: round(amount, 2), qty: round(qty, 0), share: round(amount / allAmt * 100, 2),
      orders: pos.length, delivered: delivered.length, onTimeRate: delivered.length ? round(onTime.length / delivered.length * 100, 1) : null,
      avgLate: delivered.length ? round(delivered.reduce(function (a, p) { return a + Math.max(0, p.lateDays); }, 0) / delivered.length, 1) : null,
      lateOrders: pos.filter(function (p) { return p.lateDays > 0; }).length,
      materials: B.MATERIALS.filter(function (m) { return m.suppliers.indexOf(code) >= 0; }).map(function (m) { return m.code; }),
      src: '采购台账 + 采购订单明细（演示）· 统计范围：2025-01 至 2026-12'
    };
  }
  function ledgerBySupplier(code) {
    var out = {};
    B.LEDGER.forEach(function (l) {
      var m = B.MAT_MAP[l.mat]; var idx = m.suppliers.indexOf(code);
      if (idx < 0) return;
      var sh = m.share[idx] / 100;
      out[l.month] = out[l.month] || { month: l.month, amount: 0, qty: 0, priceWsum: 0 };
      out[l.month].amount += l.amount * sh; out[l.month].qty += l.qty * sh; out[l.month].priceWsum += l.price * l.qty * sh;
    });
    return Object.keys(out).map(function (k) {
      var r = out[k]; return { month: k, amount: round(r.amount, 2), qty: round(r.qty, 0),
        price: r.qty ? round(r.priceWsum / r.qty, 2) : 0 };
    }).sort(function (a, b) { return a.month < b.month ? -1 : 1; });
  }

  /* ---------------------- 六、知识图谱（由业务数据派生） ---------------------- */
  function buildGraph() {
    var nodes = [], edges = [];
    function node(id, type, label, meta) { nodes.push({ id: id, type: type, label: label, meta: meta || {} }); }
    /* ⚠ 注意：from/to 是实体 ID，来源标签必须用独立字段（origin），否则会覆盖起点 ID
     * v0.2：每条关系补充「来源类型 / 适用范围 / 有效期 / 状态 / 更新时间 / 业务依据」
     * 来源类型四类：主数据关系 / 交易形成关系 / 规则推导关系 / AI推测关系（后者必须标「待确认」） */
    var SRC_TYPE = { 'S0': '主数据关系', 'M0': '主数据关系', 'BOM': '主数据关系', 'WO': '交易形成关系', 'PO': '交易形成关系',
      'INV': '交易形成关系', 'FCST': '交易形成关系', 'ST': '规则推导关系', 'RK': 'AI推测关系' };
    var BASIS = { 'S0': '供应商主数据 / 采购合同', 'M0': 'SAP 替代料主数据', 'BOM': '外部 BOM 文件反馈（OEM / 品牌方 SAP）',
      'WO': '委外生产订单', 'PO': 'SAP 采购订单', 'INV': 'SAP 库存快照', 'FCST': 'OEM 确认记录',
      'ST': '策略库适用范围（规则推导）', 'RK': '经营状态识别模型（AI 推测，需人工确认）' };
    function edge(a, b, rel, src, origin, scope) {
      var idx = edges.length, st = SRC_TYPE[origin] || '规则推导关系';
      var pending = st === 'AI推测关系' || /待认证|待确认|未报备|未认证|未建立/.test(rel + src);
      edges.push({
        from: a, to: b, rel: rel, src: src, origin: origin || '演示数据', trust: pending ? '待确认' : '正常',
        srcType: st, scope: scope || '全局',
        validFrom: st === '交易形成关系' ? '2026-01-01' : '2024-01-01',
        validTo: st === '交易形成关系' ? null : '2027-12-31',
        status: st === 'AI推测关系' ? 'AI推测 / 待确认' : (pending ? '待确认' : '有效'),
        updatedAt: ['2026-11-28', '2026-12-03', '2026-12-08', '2026-12-09', '2026-11-15', '2026-12-05'][idx % 6],
        basis: BASIS[origin] || '演示数据'
      });
    }
    B.SUPPLIERS.forEach(function (s) { node(s.code, s.isOem ? '供应商实体 · OEM代工厂' : '供应商实体 · 材料供应商', s.name, { region: s.region, risk: s.riskLevel }); });
    B.MATERIALS.forEach(function (m) { node(m.code, '材料实体 · ' + m.cat, m.name, { kraljic: m.kraljic, single: m.single, lt: m.ltTotal }); });
    B.SKUS.forEach(function (s) { node(s.code, '产品实体 · SKU', s.name, { line: s.line, stage: s.stage }); });
    B.FACTORIES.forEach(function (f) { node(f.code, f.type === 'OEM代工厂' ? '生产实体 · 代工厂' : '组织实体 · 仓库', f.name, { city: f.city }); });
    B.BOMS.forEach(function (b) { if (b.comps.length) node('BOM:' + b.sku, '业务结构实体 · BOM', b.sku + ' BOM ' + b.version, { comps: b.comps.length, status: b.status }); });
    B.MATERIALS.forEach(function (m) { m.subs.forEach(function (sub) { edge(m.code, sub, '替代关系（待认证）', 'SAP 替代料主数据（演示）', 'M0'); }); });
    B.MATERIALS.forEach(function (m) { m.suppliers.forEach(function (sc, i) { edge(sc, m.code, '供应（份额 ' + m.share[i] + '%）', '采购台账 / 采购合同（演示）', 'S0'); }); });
    B.BOMS.forEach(function (b) { if (!b.comps.length) return; edge(b.sku, 'BOM:' + b.sku, '使用 BOM', 'OEM 文件反馈（演示）', 'BOM'); b.comps.forEach(function (c) { edge('BOM:' + b.sku, c.code, '包含组件 ×' + c.qty, 'OEM 文件反馈（演示）', 'BOM'); }); });
    B.SKUS.forEach(function (s) { edge(s.code, s.oem, '由代工厂生产', '委外生产订单（演示）', 'WO'); });
    B.SUPPLIERS.filter(function (s) { return s.isOem; }).forEach(function (s) { edge(s.code, s.factory, '服务工厂', '供应商主数据（演示）', 'S0', s.factory); });
    B.SKUS.forEach(function (s) { edge(s.code, s.oem, '代工厂确认 FCST', 'OEM 确认记录（演示）', 'FCST'); });
    B.POS.forEach(function (p) { node('PO:' + p.po, '采购实体 · PO', 'PO ' + p.po + '（' + p.matName + '）', { qty: p.qty, status: p.status }); edge('PO:' + p.po, p.item, '采购材料', 'SAP 采购订单（演示）', 'PO', p.factory); edge(p.supplier, 'PO:' + p.po, '承接订单', 'SAP 采购订单（演示）', 'PO', p.factory); edge('PO:' + p.po, p.factory, '收货地点（' + p.path + '）', 'SAP 采购订单（演示）', 'PO', p.factory); });
    B.INVENTORY.forEach(function (v, i) { if (i < 20) { edge(v.mat, v.factory, '库存所在地（可用 ' + v.avail + '）', 'SAP 库存快照（演示）', 'INV', v.factory); } });
    B.WOS.forEach(function (w) { node('WO:' + w.wo, '生产实体 · 委外订单', w.wo + '（' + w.skuName + '）', { qty: w.qty, kitting: w.kitting, status: w.status }); edge('WO:' + w.wo, w.sku, '生产 SKU', '委外生产订单（演示）', 'WO', w.oem); edge('WO:' + w.wo, w.oem, '代工厂', '委外生产订单（演示）', 'WO', w.oem); if (w.shortage) edge('WO:' + w.wo, w.shortage, '缺料材料（齐套率 ' + w.kitting + '%）', '委外齐套核查（演示）', 'WO', w.oem); });
    STRATEGIES.forEach(function (s) {
      var codes = s.scope.match(/M0\d\d/g) || [];
      var sups = s.scope.match(/S\d\d/g) || [];
      if (!codes.length && !sups.length) return;
      node('ST:' + s.id, '策略实体 · ' + s.type, s.name, { version: s.version, status: s.status });
      codes.forEach(function (c) { if (B.MAT_MAP[c]) edge('ST:' + s.id, c, '适用于材料（' + s.type + '）', '策略库（演示）', 'ST'); });
      sups.forEach(function (c) { if (B.SUP_MAP[c]) edge('ST:' + s.id, c, '适用于供应商', '策略库（演示）', 'ST'); });
    });
    RISKS.forEach(function (r) {
      node('RK:' + r.id, '风险实体 · ' + r.type, r.object, { level: r.level, status: r.status });
      var codes = r.object.match(/M0\d\d/g) || []; var sups = r.object.match(/S\d\d/g) || [];
      codes.forEach(function (c) { if (B.MAT_MAP[c]) edge('RK:' + r.id, c, '影响材料', '经营状态识别（演示）', 'RK'); });
      sups.forEach(function (c) { if (B.SUP_MAP[c]) edge('RK:' + r.id, c, '影响供应商', '经营状态识别（演示）', 'RK'); });
    });
    return { nodes: nodes, edges: edges, src: '由业务主数据派生（演示）', note: '图谱关系均由业务数据派生，不是装饰性关系图' };
  }
  var GRAPH = buildGraph();
  function neighbors(id, types) {
    var out = [];
    GRAPH.edges.forEach(function (e) {
      if (e.from === id) out.push({ dir: 'out', other: e.to, rel: e.rel, src: e.src, srcType: e.srcType, status: e.status, scope: e.scope, updatedAt: e.updatedAt, basis: e.basis, trust: e.trust, edge: e });
      else if (e.to === id) out.push({ dir: 'in', other: e.from, rel: e.rel, src: e.src, srcType: e.srcType, status: e.status, scope: e.scope, updatedAt: e.updatedAt, basis: e.basis, trust: e.trust, edge: e });
    });
    return types ? out.filter(function (o) { return types.indexOf(getNode(o.other).type.split(' ')[0]) >= 0; }) : out;
  }
  function getNode(id) { return GRAPH.nodes.filter(function (n) { return n.id === id; })[0] || { id: id, label: id, type: '未知', meta: {} }; }

  /* ---------------------- 七、看板聚合（下钻与明细一致） ---------------------- */
  function dashboard() {
    var byMonth = {}, total = 0;
    B.MONTHS.forEach(function (m) { byMonth[m] = { month: m, amount: 0, qty: 0 }; });
    B.LEDGER.forEach(function (l) { byMonth[l.month].amount += l.amount; byMonth[l.month].qty += l.qty; total += l.amount; });
    var months = B.MONTHS.map(function (m) { return { month: m, amount: round(byMonth[m].amount, 2), qty: round(byMonth[m].qty, 0) }; });
    var bySup = B.SUPPLIERS.filter(function (s) { return !s.isOem; }).map(function (s) { var st = supStats(s.code); return { code: s.code, name: s.name, amount: st.amount, share: st.share, orders: st.orders, onTime: st.onTimeRate }; })
      .sort(function (a, b) { return b.amount - a.amount; });
    var byCat = {};
    B.LEDGER.forEach(function (l) { var m = B.MAT_MAP[l.mat]; byCat[m.cat] = (byCat[m.cat] || 0) + l.amount; });
    var cats = Object.keys(byCat).map(function (k) { return { cat: k, amount: round(byCat[k], 2), share: round(byCat[k] / total * 100, 1) }; }).sort(function (a, b) { return b.amount - a.amount; });
    var delivered = B.POS.filter(function (p) { return p.actualDate; });
    var onTime = delivered.filter(function (p) { return p.lateDays <= 0; });
    var priceTrend = {};
    B.LEDGER.forEach(function (l) {
      var m = B.MAT_MAP[l.mat]; if (m.abc !== 'A') return;
      priceTrend[l.mat] = priceTrend[l.mat] || { mat: l.mat, name: m.name, points: [] };
      priceTrend[l.mat].points.push({ month: l.month, price: l.price });
    });
    return {
      months: months, total: round(total, 2), totalQty: round(months.reduce(function (a, m) { return a + m.qty; }, 0), 0),
      bySup: bySup, byCat: cats, priceTrend: Object.keys(priceTrend).map(function (k) { return priceTrend[k]; }),
      delivery: { orders: B.POS.length, delivered: delivered.length, onTimeRate: delivered.length ? round(onTime.length / delivered.length * 100, 1) : null,
        avgLate: round(delivered.reduce(function (a, p) { return a + Math.max(0, p.lateDays); }, 0) / delivered.length, 1),
        scope: '统计范围：全部演示采购订单 44 笔（含取消/待确认，未交付订单不计入及时率分母）' },
      quality: round(B.SUPPLIERS.reduce(function (a, s) { return a + s.qualityRate; }, 0) / B.SUPPLIERS.length, 1)
    };
  }

  B.STRATEGIES = STRATEGIES; B.PARAMS = PARAMS; B.CANDIDATES = CANDIDATES; B.RISKS = RISKS; B.GRAPH = GRAPH;
  B.gapOf = gapOf; B.supStats = supStats; B.ledgerBySupplier = ledgerBySupplier; B.dailyNeed = dailyNeed;
  B.stockTarget = stockTarget; B.neighbors = neighbors; B.getNode = getNode; B.dashboard = dashboard;
  B.overall = { at: '2026-12-10', tag: '演示数据' };
})(window);
/* ============================================================================
 * 第四部分 · 库存成本与呆滞 / 替代料 / 策略主动备料引擎 / AI 主动提醒
 * ⚠ 本平台的「计划类」数据（FCST、生产计划、BOM）只作为【外部数据输入】，
 *    本平台不建设计划模块，也不做「生产需求驱动备料」。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK_BASE;
  var round = B.round, ri = B.ri, rnd = B.rnd;

  /* ---------------- 一、库存成本与呆滞风险（库龄 ≠ 呆滞） ---------------- */
  var STORE_RATE = 0.006;      // 演示口径：仓储综合费率 0.6% / 月（含租赁、作业、保管、管理）
  var DECAY_RATE = { normal: 0.02, watch: 0.06, stale: 0.18 };  // 演示口径：潜在跌价/报废率
  var EOL_LINES = ['EOL收尾'];

  function invCost(matCode) {
    var m = B.MAT_MAP[matCode];
    var inv = B.invOf(matCode);
    var value = inv.avail * m.priceCur;
    var storeMonthly = value * STORE_RATE;
    var need6 = B.allNeed(matCode) / 12 * 6;
    var riskAging = inv.d * m.priceCur;
    var legacy = need6 === 0;
    var judge, judgeWhy, decay = DECAY_RATE.normal;
    if (inv.d === 0) { judge = '正常'; judgeWhy = '库龄均在新料区间，无 180 天以上库存'; }
    else if (need6 > inv.avail) { judge = '长库龄但有未来需求（非呆滞）'; judgeWhy = '虽然库存中含 180 天以上批次，但未来 6 个月有效需求 ' + Math.round(need6) + ' 大于现有库存 ' + inv.avail + '，不能判为呆滞'; decay = DECAY_RATE.watch; }
    else if (need6 === 0 && inv.avail > 0) { judge = '高风险呆滞'; judgeWhy = '未被任何现行 BOM 使用（旧款淘汰），未来 6 个月无有效需求'; decay = DECAY_RATE.stale; }
    else if (inv.avail > 0 && need6 <= inv.avail && inv.days > 120) { judge = '潜在积压'; judgeWhy = '未来 6 个月需求 ' + Math.round(need6) + ' 低于现有库存 ' + inv.avail + '，DOS ' + inv.days + ' 天偏高'; decay = DECAY_RATE.watch; }
    else { judge = '正常'; judgeWhy = '库存与需求基本匹配'; }
    var expired = inv.blocked * m.priceCur;                 // 已发生：不合格/冻结库存金额
    var potential = riskAging * decay + inv.qi * m.priceCur * 0.03;
    return {
      mat: matCode, name: m.name, unit: m.unit, price: m.priceCur,
      avail: inv.avail, value: round(value, 2), storeMonthly: round(storeMonthly, 2), storeYear: round(storeMonthly * 12, 2),
      dos: inv.days, need6: round(need6, 0), riskAging: round(riskAging, 2),
      aging: { a: inv.a, b: inv.b, c: inv.c, d: inv.d }, legacy: !!legacy,
      qi: inv.qi, blocked: inv.blocked, blockNote: inv.blockNote, qiValue: round(inv.qi * m.priceCur, 2),
      expired: round(expired, 2), potential: round(potential, 2), judge: judge, judgeWhy: judgeWhy,
      storeRate: STORE_RATE, decayRate: decay,
      src: 'SAP 库存快照 + 采购价格（演示）',
      formula: '资金占用 = 非限制可用 × 单价；仓储成本 = 资金占用 × ' + (STORE_RATE * 100) + '%/月；潜在跌价 = 180 天以上库存金额 × ' + (decay * 100) + '%（演示口径）'
    };
  }
  function invCostList() { return B.MATERIALS.map(function (m) { return invCost(m.code); }); }

  /* ---------------- 二、替代料（区分已认证 / 未认证候选） ---------------- */
  var ALT_STATUS = {
    'M008|M007': { status: '已认证', by: '质量部 · 2026-06-18', skus: ['NB-A16', 'NB-B17', 'NB-C15'], factories: ['F11', 'F12'] },
    'M010|M009': { status: '已认证', by: '质量部 · 2026-03-02', skus: ['NB-C15', 'NB-D16'], factories: ['F12'] },
    'M002|M001': { status: '认证中', by: '质量部受理 · 预计 2027-Q1', skus: ['NB-A16'], factories: ['F11'] },
    'M023|M022': { status: '认证中', by: '质量部受理 · 预计 2027-Q2', skus: ['NB-D16', 'NB-E14'], factories: ['F11', 'F12'] },
    'M003|M004': { status: '未认证', by: '尚未提交认证申请', skus: [], factories: [] },
    'M001|M002': { status: '未认证', by: '尚未提交认证申请', skus: [], factories: [] },
    'M004|M003': { status: '认证中', by: '质量部受理 · 预计 2027-Q1', skus: ['NB-B17', 'NB-F16'], factories: ['F11'] }
  };
  function altOf(matCode) {
    var m = B.MAT_MAP[matCode];
    return m.subs.map(function (sub) {
      var s = B.MAT_MAP[sub];
      var st = ALT_STATUS[matCode + '|' + sub] || { status: '未认证', by: '尚未提交认证申请', skus: [], factories: [] };
      var pDiff = round(s.priceCur - m.priceCur, 2);
      var lossDiff = round((s.lossRate - m.lossRate) * 100, 2);
      var certCost = st.status === '已认证' ? 0 : Math.round(round(rnd(8, 26), 1) * 10000);   // 演示假设值
      var switchCost = certCost + Math.round(s.priceCur * s.moq * 0.18);                       // 演示假设值：首批试产
      return {
        main: matCode, mainName: m.name, sub: sub, subName: s.name, subKraljic: s.kraljic,
        status: st.status, certBy: st.by, skus: st.skus, factories: st.factories,
        priceDiff: pDiff, priceDiffPct: round(pDiff / m.priceCur * 100, 2), lossDiff: lossDiff,
        certCost: certCost, switchCost: switchCost, unit: m.unit,
        subSupply: s.suppliers.join('/'), subLt: s.ltTotal, subMoq: s.moq,
        losRisk: Math.round(B.allNeed(matCode) / 12 * 3 * m.priceCur),   // 潜在缺料损失（3 个月用量，演示假设）
        assumption: '认证成本 / 切换成本 / 潜在缺料损失为演示假设值，正式值需质量与采购联合测算'
      };
    });
  }

  /* ---------------- 三、需求增长趋势（外部需求数据，用于主动备料判断） ---------------- */
  function growthOf(matCode) {
    var rows = B.LEDGER.filter(function (l) { return l.mat === matCode; });
    var last6 = rows.slice(-6).reduce(function (a, r) { return a + r.qty; }, 0);
    var prev6 = rows.slice(-12, -6).reduce(function (a, r) { return a + r.qty; }, 0);
    var growth = prev6 ? round((last6 - prev6) / prev6 * 100, 1) : null;
    var forward = B.matNeed(matCode, { weeks: 8 }).conf;
    var fwdWeekly = round(forward / 8, 0), histWeekly = round(last6 / 26, 0);
    var fwdGrowth = histWeekly ? round((fwdWeekly / histWeekly - 1) * 100, 1) : null;
    return { last6: round(last6, 0), prev6: round(prev6, 0), growth: growth,
      forward: round(forward, 0), fwdWeekly: fwdWeekly, histWeekly: histWeekly, fwdGrowth: fwdGrowth,
      src: '采购台账近 12 个月实际采购数量 + 外部 FCST/OEM 确认的未来 8 周需求（演示）' };
  }

  /* ---------------- 四、策略主动备料引擎（10 类触发场景） ---------------- */
  var SCENARIOS = {
    S1: '长采购周期材料，需要提前准备', S2: '单一来源材料，存在供应中断风险', S3: 'MOQ 较大，采购批量需要提前优化',
    S4: '供应商产能受限，需要提前锁定供应能力', S5: '未来需求增长，当前库存可能无法满足',
    S6: '市场供应紧张，需要提前采购', S7: '安全库存目标与当前库存位置存在偏差',
    S8: '库存积压风险上升，需要避免继续采购', S9: '替代料认证进度影响采购策略', S10: '供应商交付表现恶化，需要调整采购安排'
  };

  function prepAdvice(opts) {
    opts = opts || {};
    var weeks = opts.weeks || 8;
    var rows = [];
    B.MATERIALS.forEach(function (m) {
      var g = B.gapOf(m.code, weeks);
      var c = invCost(m.code);
      var gr = growthOf(m.code);
      var supStat = B.supStats(m.suppliers[0]);
      var triggers = [], actions = [], scenario = [], qtySug = null, trust = '正常', lack = '';
      if (m.longLead && g.gap > 0) { scenario.push('S1'); triggers.push('长周期物料（LT ' + m.ltTotal + ' 天）且未来 ' + weeks + ' 周存在缺口 ' + Math.round(g.gap)); actions.push('提前采购'); }
      if (m.single) { scenario.push('S2'); triggers.push('单一来源（仅 ' + m.suppliers.join('/') + ' 可供）'); actions.push('提前锁定供应能力 / 风险预警'); }
      if (m.moq * m.priceCur > 800000) { scenario.push('S3'); triggers.push('单次 MOQ 金额 ' + Math.round(m.moq * m.priceCur / 10000) + ' 万元，批量需优化'); actions.push('调整采购批量 / 分批采购'); }
      var capNull = m.suppliers.filter(function (sc) { return B.SUP_MAP[sc].capacity === null; });
      if (capNull.length) { scenario.push('S4'); triggers.push('供应商 ' + capNull.join('/') + ' 月产能数据缺失，无法确认产能余量'); actions.push('人工确认产能后锁定'); trust = '降级'; lack = lack || '供应商产能数据缺失'; }
      else if (g.gap > 0 && supStat.capacity > 0 && m.moq * 2 > supStat.capacity * 0.1) { scenario.push('S4'); triggers.push('单次采购量已占 ' + m.suppliers[0] + ' 月产能较大比例（上限 ' + supStat.capacity + '）'); actions.push('提前锁定产能 / 分批交货'); }
      if (gr.fwdGrowth !== null && gr.fwdGrowth >= 8) { scenario.push('S5'); triggers.push('未来 8 周周均需求 ' + gr.fwdWeekly + ' 高于近 6 个月周均 ' + gr.histWeekly + '（+' + gr.fwdGrowth + '%，外部 FCST/OEM 确认口径）'); actions.push('预测性采购'); }
      else if (gr.growth !== null && gr.growth >= 6) { scenario.push('S5'); triggers.push('近 6 个月采购量环比增长 ' + gr.growth + '%'); actions.push('预测性采购'); }
      if (m.suppliers.some(function (s) { return B.SUP_MAP[s].riskLevel === '高'; })) { scenario.push('S6'); triggers.push('关联供应商风险等级为高（' + m.suppliers.filter(function (s) { return B.SUP_MAP[s].riskLevel === '高'; }).join('/') + '）'); actions.push('提前采购 / 增加备料'); }
      if (g.usable < g.target.qty) { scenario.push('S7'); triggers.push('可用库存 ' + g.usable + ' 低于安全库存目标 ' + g.target.qty + '（覆盖 ' + g.target.days + ' 天）'); actions.push('按目标补货'); }
      if (c.judge === '潜在积压' || c.judge === '高风险呆滞') { scenario.push('S8'); triggers.push('库存判定：' + c.judge + '（DOS ' + c.dos + ' 天，未来 6 个月需求 ' + c.need6 + '）'); actions.push('暂缓采购 / 处置库存'); }
      if (altOf(m.code).filter(function (a) { return a.status !== '已认证'; }).length > 0) { scenario.push('S9'); triggers.push('存在未认证替代料 ' + altOf(m.code).filter(function (a) { return a.status !== '已认证'; }).map(function (a) { return a.sub; }).join('/')); actions.push('推进替代料认证'); }
      if (supStat.onTimeRate !== null && supStat.onTimeRate < 92) { scenario.push('S10'); triggers.push('主供应商 ' + supStat.code + ' 交付及时率 ' + supStat.onTimeRate + '%（低于 92%）'); actions.push('调整采购安排 / 交付改善'); }
      if (!triggers.length) return;
      // 建议数量：仅当依据充分时给出
      if (g.gap > 0) qtySug = g.rounded;
      if (g.gap <= 0 && g.usable < g.target.qty) qtySug = Math.max(m.moq, Math.ceil((g.target.qty - g.usable) / m.mpq) * m.mpq);
      if (m.lt5.iqc === null || m.lt5.putaway === null) { trust = '降级'; lack = lack || '分阶段提前期记录缺失（' + m.code + '）'; }
      rows.push({
        mat: m.code, name: m.name, cat: m.cat, unit: m.unit, scenario: scenario, sceneNames: scenario.map(function (k) { return SCENARIOS[k]; }),
        actions: actions, triggers: triggers,
        need: g.need, usable: g.usable, target: g.target.qty, effTransit: g.effTransit, gap: g.gap,
        qtySug: qtySug, moq: m.moq, mpq: m.mpq, lt: m.ltTotal, orderBy: g.orderBy,
        supplier: m.suppliers[0], supplierName: B.SUP_MAP[m.suppliers[0]].name, single: m.single,
        kraljic: m.kraljic, dos: c.dos, judge: c.judge, growth: gr.growth, onTime: supStat.onTimeRate,
        strategyRef: (m.single ? 'ST-01 / ' : '') + (m.longLead ? 'ST-02 / ' : '') + (m.kraljic === '战略' ? 'ST-03 ' : 'ST-11 '),
      /* v0.9 新增：策略引用升级为「id + 版本」（原文本字段 strategyRef 保留，向后兼容） */
      strategyRefs: (function () {
        var ids = [];
        if (m.single) ids.push('ST-01');
        if (m.longLead) ids.push('ST-02');
        ids.push(m.kraljic === '战略' ? 'ST-03' : 'ST-11');
        return ids.map(function (id) {
          var s = (B.STRATEGIES || []).filter(function (x) { return x.id === id; })[0] || {};
          return { id: id, version: s.version || '—', name: s.name || id, status: s.status || '—' };
        });
      })(),
        cost: round(c.value, 2), trust: trust, lack: lack,
        weeks: weeks, src: '材料画像 + 采购台账 + 库存快照 + 正式策略（演示）'
      });
    });
    return rows.sort(function (a, b) { return (b.gap || -999) - (a.gap || -999) || b.cost - a.cost; });
  }

  /* ---------------- 五、AI 主动提醒（必须有触发依据，不得主观告警） ---------------- */
  function alerts() {
    var out = [];
    B.RISKS.forEach(function (r) { out.push({ id: r.id, level: r.level, type: r.type, title: r.object, cause: r.cause, path: r.path, status: r.status, src: r.src, evidence: 'risk' }); });
    CANDIDATES().forEach(function (c) { out.push({ id: c.id, level: '中', type: '策略优化', title: c.name, cause: c.problem, status: c.status, src: c.src, evidence: 'candidate' }); });
    // 监测型提醒：由数据实时算出
    var stale = invCostList().filter(function (c) { return c.judge === '高风险呆滞' || c.judge === '潜在积压'; });
    if (stale.length) out.push({ id: 'AL-01', level: '中', type: '库存积压', title: stale.length + ' 项材料库存判定为积压/呆滞风险', cause: stale.slice(0, 3).map(function (c) { return c.mat + ' ' + c.name + '（' + c.judge + '，DOS ' + c.dos + ' 天）'; }).join('；'), status: '待人工处理', src: '库存成本与呆滞监测（演示）', evidence: 'inv' });
    var lateSup = B.SUPPLIERS.filter(function (s) { return !s.isOem && B.supStats(s.code).onTimeRate !== null && B.supStats(s.code).onTimeRate < 92; });
    if (lateSup.length) out.push({ id: 'AL-02', level: '中', type: '交付恶化', title: lateSup.length + ' 家供应商交付及时率低于 92%', cause: lateSup.map(function (s) { return s.name + ' ' + B.supStats(s.code).onTimeRate + '%'; }).join('；'), status: '改善跟踪中', src: '采购交付监测（演示）', evidence: 'sup' });
    var singleLong = B.MATERIALS.filter(function (m) { return m.single && m.longLead; });
    out.push({ id: 'AL-03', level: '高', type: '供应中断', title: singleLong.length + ' 项材料同时满足「单一来源 + 长周期」', cause: singleLong.map(function (m) { return m.code + ' ' + m.name + '（LT ' + m.ltTotal + ' 天）'; }).join('；'), status: '待人工处理', src: '材料画像风险规则（演示）', evidence: 'mat' });
    return out;
  }
  function CANDIDATES() { return B.CANDIDATES; }

  B.invCost = invCost; B.invCostList = invCostList; B.altOf = altOf; B.growthOf = growthOf;
  B.prepAdvice = prepAdvice; B.alerts = alerts; B.SCENARIOS = SCENARIOS; B.STORE_RATE = STORE_RATE; B.ALT_STATUS = ALT_STATUS;
})(window);/* ============================================================================
 * 第五部分 · 统一证据链构造器（EV）+ AI 规则式意图引擎（六个验收场景）
 * ⚠ 未接大模型：AI 均为规则式（关键词 + 确定性计算），页面须如实标注。
 * ⚠ 所有 AI 输出（含文字结论、图表、清单、建议、执行反馈）都必须带证据链。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK_BASE;
  var round = B.round, W = B.WEEK_LABELS;

  function sec(k, v) { if (v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)) return { k: k, v: v }; }
  function EV(src, raw, filter, calc, analysis, map) {
    return [sec('数据来源', src), sec('原始依据', raw), sec('筛选范围', filter), sec('计算与规则', calc), sec('分析过程', analysis), sec('结果对应关系', map)].filter(Boolean);
  }
  function rows(head, body) { return { head: head, rows: body }; }

  function evMatSupply(matCode, weeks) {
    var g = B.gapOf(matCode, weeks || 8);
    var m = B.MAT_MAP[matCode];
    return EV(
      'SAP 物料主数据 + 库存快照 + 采购订单 + 采购台账（均为演示数据）',
      [matCode + ' ' + m.name + '｜单价 ' + m.priceCur + '｜端到端 LT ' + m.ltTotal + ' 天｜MOQ ' + m.moq + '/MPQ ' + m.mpq,
        '非限制可用 ' + g.avail + '｜QI ' + g.qi + '｜冻结/不合格 ' + g.blocked + '｜已分配 ' + g.allocated,
        '在途/采购承诺 ' + g.transit.length + ' 笔（有效折算 ' + g.effTransit + '，其中未确认 ' + g.unconfTransit + '）',
        '已确认需求 ' + g.need + '｜未确认需求 ' + g.unconf],
      '需求窗口 ' + W[0] + ' → ' + W[(weeks || 8) - 1] + '（' + (weeks || 8) + ' 周）｜材料 ' + matCode + ' 覆盖的全部 SKU 与 BOM',
      [g.formula, '安全库存为目标（' + g.target.qty + '，覆盖 ' + g.target.days + ' 天）不叠加为需求', '在途折算系数：' + JSON.stringify(B.TRANSIT_RATE)],
      '先用已确认需求与可用库存比对，再叠加折算后的在途与采购承诺，得到缺口；未确认需求单列，不参与缺口计算',
      [rows(['项', '数值'], [['已确认需求', g.need], ['可用（扣已分配）', g.usable], ['有效在途', g.effTransit], ['缺口', g.gap], ['MOQ/MPQ 圆整后建议量', g.rounded]])]
    );
  }
  function evSup(supCode) {
    var st = B.supStats(supCode);
    return EV(
      '供应商主数据 + 采购台账 + 采购订单明细（演示数据）',
      [st.code + ' ' + st.name + '｜' + st.type + '｜准入 ' + st.since + '｜结算 ' + st.terms,
        '交付记录：' + st.delivered + ' 笔已交付（总 ' + st.orders + ' 笔），及时率 ' + (st.onTimeRate === null ? '暂无数据' : st.onTimeRate + '%') + '，平均逾期 ' + (st.avgLate === null ? '—' : st.avgLate + ' 天'),
        '质量合格率 ' + st.quality + '%｜产能 ' + (st.capacity === null ? '产能数据缺失' : st.capacity.toLocaleString() + ' 件/月')],
      '供应商 ' + supCode + '｜统计范围：' + st.src,
      ['交付及时率 = 按承诺交期准时到货笔数 / 已交付笔数（未交付订单不计入分母）', '采购金额 = Σ（台账月度数量 × 月度单价 × 该供应商份额）'],
      '交付表现来自订单明细逐笔比对（承诺交期 vs 实际交期），汇总与明细一致',
      rows(['项', '数值'], [['采购金额（24 个月）', Math.round(st.amount) + ' 元'], ['金额占比', st.share + '%'], ['订单笔数', st.orders], ['交付及时率', st.onTimeRate === null ? '暂无数据' : st.onTimeRate + '%']])
    );
  }
  function evInv(matCode) {
    var c = B.invCost(matCode);
    return EV('SAP 库存快照（库龄批次）+ 采购价格 + 采购台账消耗（演示数据）',
      [c.mat + ' ' + c.name + '｜非限制可用 ' + c.avail + ' ' + c.unit + '｜单价 ' + c.price,
        '库龄结构：<30 天 ' + c.aging.a + '｜30–90 天 ' + c.aging.b + '｜90–180 天 ' + c.aging.c + '｜>180 天 ' + c.aging.d,
        'QI ' + c.qi + '｜冻结/不合格 ' + c.blocked + (c.blockNote ? '（' + c.blockNote + '）' : '')],
      '材料 ' + matCode + ' 的全部库存地点（含中心仓与委外库存）',
      [c.formula, '未来 6 个月需求 ' + c.need6 + ' 由年度理论需求折算（含 BOM 用量与损耗率）'],
      '先判断未来需求是否覆盖现有库存，再判断库龄与 DOS，避免仅凭库龄判呆滞',
      rows(['项', '数值'], [['库存金额', Math.round(c.value) + ' 元'], ['月仓储成本', Math.round(c.storeMonthly) + ' 元'], ['DOS', c.dos + ' 天'], ['已发生损失', Math.round(c.expired) + ' 元'], ['未来潜在损失', Math.round(c.potential) + ' 元'], ['判定', c.judge]]));
  }
  function evGraphPath(from, to) {
    return EV('知识图谱（由业务主数据派生 · 演示）', '关系路径：' + from + ' → ' + to,
      '沿图谱关系逐跳展开，仅展开当前查询涉及的对象', '知识图谱只证明关系存在，风险结论必须结合库存/需求/提前期等业务数据计算',
      '先取关系路径，再逐节点取业务数据（库存、在途、LT、份额），最后计算实际影响',
      '路径中的每个节点都可在业务画像中找到对应对象（跨页面数据一致）');
  }

  function kpi(label, value, unit, sub) { return { type: 'kpi', label: label, value: value, unit: unit, sub: sub || '' }; }
  function block(type, title, payload, ev, note) {
    var o = { type: type, title: title, note: note || '' };
    if (payload) for (var k in payload) o[k] = payload[k];
    if (ev) o.evidence = ev;
    return o;
  }
  function concl(text, trust, ev, tag) { return { text: text, trust: trust || '正常', evidence: ev, tag: tag || '' }; }
  /* ---------------- 六个验收场景 ---------------- */
  var SCENE = {};

  /* 场景一：供应商产能风险影响 */
  SCENE.s1 = function (supCode) {
    supCode = supCode || 'S07';
    var st = B.supStats(supCode);
    var mats = B.MATERIALS.filter(function (m) { return m.suppliers.indexOf(supCode) >= 0; });
    var skuSet = {}, riskRows = [], confirmed = 0, potential = 0;
    mats.forEach(function (m) {
      var idx = m.suppliers.indexOf(supCode), sharePct = m.share[idx] / 100;
      var g = B.gapOf(m.code, 8);
      var shareQty = Math.round(g.need * sharePct);
      var others = g.usable + g.effTransit;
      var gapIfLost = shareQty - others;
      var affected = B.SKUS.filter(function (s) { return B.bomQty(s.code, m.code) > 0; });
      affected.forEach(function (s) { skuSet[s.code] = s; });
      if (gapIfLost > 0) confirmed++; else potential++;
      riskRows.push({ mat: m.code, name: m.name, kraljic: m.kraljic, share: Math.round(sharePct * 100) + '%', need: g.need,
        usable: g.usable, transit: g.effTransit, shareQty: shareQty, gapIfLost: Math.round(gapIfLost),
        affectedSkus: affected.length, lt: m.ltTotal, loss: gapIfLost > 0 ? '已确认风险' : '潜在风险',
        unit: m.unit, alt: m.subs.join('/') || '无替代料' });
    });
    var skuCount = Object.keys(skuSet).length;
    var concls = [
      concl(supCode + ' ' + st.name + '（' + st.type + '）当前风险等级为「' + st.risk + '」' + (st.capacity === null ? '，且月产能数据缺失' : '，月产能 ' + st.capacity.toLocaleString() + ' 件'),
        st.capacity === null ? '降级' : '正常', evSup(supCode), '结论1 · 供应商现状'),
      concl('沿图谱关系，该供应商直接供应 ' + mats.length + ' 项材料，关联 ' + skuCount + ' 款 SKU',
        '正常', evGraphPath(supCode + ' ' + st.name, mats.map(function (m) { return m.code; }).join(' / ') + ' → BOM → ' + skuCount + ' 款 SKU'), '结论2 · 影响范围'),
      concl('其中 ' + confirmed + ' 项材料在「该供应商份额完全不可用」时会出现缺口（已确认风险）；' + potential + ' 项在有可用库存与在途覆盖下暂不构成缺口（潜在风险）',
        confirmed ? '正常' : '降级',
        EV('库存快照 + 在途/采购承诺 + 材料份额（演示）',
          riskRows.map(function (r) { return r.mat + '：份额 ' + r.share + ' 对应需求量 ' + r.shareQty + '，其它可用+在途 ' + (r.usable + r.transit); }),
          '未来 8 周｜材料 ' + mats.map(function (m) { return m.code; }).join('/'),
          '断供影响 = 该供应商份额对应需求量 −（非限制可用 − 已分配 + 有效在途）',
          '按材料逐项计算，未确认交期的供应按 PR 系数 0.6 折算',
          rows(['材料', '份额', '份额量', '可用+在途', '断供缺口', '判定'],
            riskRows.map(function (r) { return [r.mat, r.share, r.shareQty, r.usable + r.transit, r.gapIfLost, r.loss]; }))), '结论3 · 影响计算')
    ];
    return {
      id: 'T-S1', title: '供应商产能风险影响分析 · ' + supCode, status: 'SUCCEEDED',
      plan: ['查询供应商画像与经营表现', '识别该供应商供应材料', '沿知识图谱关联 SKU / 工厂 / 策略', '结合库存、在途、提前期计算影响', '区分已确认风险与潜在风险', '输出影响清单与应对建议'],
      role: '供应商风险分析（AI 组织 + 确定性计算）',
      reply: { intro: '已按「关系 + 业务数据」两条线完成分析，结论与依据如下：', conclusions: concls },
      kpis: [kpi('受影响材料', mats.length, '项'), kpi('关联 SKU', skuCount, '款'), kpi('已确认风险材料', confirmed, '项', '潜在 ' + potential + ' 项'), kpi('交付及时率', st.onTimeRate === null ? '暂无' : st.onTimeRate, '%')],
      blocks: [
        block('table', '材料影响明细（未来 8 周）', { head: ['材料', '名称', '类别', '份额', '需求量', '可用+在途', '断供缺口', '影响 SKU', '判定', '替代料'],
          rows: riskRows.map(function (r) { return [r.mat, r.name, r.kraljic, r.share, r.need + ' ' + r.unit, (r.usable + r.transit) + ' ' + r.unit, r.gapIfLost + ' ' + r.unit, r.affectedSkus + ' 款', r.loss, r.alt]; }),
          note: '缺口 > 0 判为已确认风险；≤ 0 判为潜在风险（现有供应可覆盖）' }, evMatSupply(mats[0] ? mats[0].code : 'M002', 8), '每行均可下钻到材料画像'),
        block('graph', '局部关系路径（点击节点查看对象）', { center: supCode, depth: 2 }),
        block('list', '应对建议（需人工确认后执行）', { items: [
          { text: '对已确认风险材料启动补货：优先使用已认证替代料（如有），否则走加急采购通道', confirm: true },
          { text: '补齐 ' + supCode + ' 月产能报备与财务评估后，再考虑提升其二供份额（ST-01 策略要求二供 ≥20%）', confirm: true },
          { text: '把该供应商相关材料纳入主动备料监测清单（提前 8 周释放采购建议）', confirm: false }
        ] })
      ],
      trust: st.capacity === null ? '降级' : '正常',
      trustNote: st.capacity === null ? '该供应商产能数据缺失，影响测算未计入产能约束，结论仅在「份额不可用」假设下成立' : '',
      actions: [{ text: '生成补货采购建议（进入采购执行，PR 前需人工确认）', needConfirm: true }, { text: '查看影响材料画像', needConfirm: false }],
      src: '供应商画像 + 知识图谱 + 库存/在途 + 采购提前期（演示数据）'
    };
  };

  /* 场景二：策略主动备料 */
  SCENE.s2 = function () {
    var list = B.prepAdvice({ weeks: 8 });
    var high = list.filter(function (r) { return r.gap > 0; });
    var weak = list.filter(function (r) { return r.trust !== '正常'; });
    var scen = {};
    list.forEach(function (r) { r.scenario.forEach(function (k) { scen[k] = 1; }); });
    return {
      id: 'T-S2', title: '策略主动备料建议识别', status: 'READY_FOR_CONFIRMATION',
      plan: ['读取材料画像（LT / MOQ / 单源 / Kraljic）', '读取库存、在途与采购承诺', '读取采购台账计算需求趋势', '匹配正式策略与参数（安全库存目标 / 采购准备窗口）', '按 10 类触发场景生成建议', '标注依据不足项，等待人工确认'],
      role: '策略主动备料（不是生产需求驱动备料，不展开 BOM 生产需求）',
      reply: { intro: '按正式策略与参数完成主动识别，' + list.length + ' 项材料命中触发条件（覆盖 ' + Object.keys(scen).length + ' 类场景）：', conclusions: [
        concl('命中触发条件的材料共 ' + list.length + ' 项，其中 ' + high.length + ' 项存在可确认缺口，' + (list.length - high.length) + ' 项属风险预警或库存/批量优化类建议', '正常',
          EV('材料画像 + 库存快照 + 采购台账 + 正式策略（演示）', list.slice(0, 6).map(function (r) { return r.mat + '：' + r.triggers[0]; }),
            '触发场景 ' + Object.keys(scen).map(function (k) { return k + ' ' + B.SCENARIOS[k]; }).join('；'), '按 7.1B 十类场景逐条判定，命中即出建议',
            '先判策略触发条件，再算数量（依据不足不给数）', '清单与右侧表格逐行一致'), '结论1 · 触发范围'),
        concl('安全库存按「库存目标」处理：仅当可用库存低于目标时才触发补货，不把目标叠加为额外需求', '正常',
          EV('策略参数（安全库存目标 / 库存状态计入规则）', list.filter(function (r) { return r.scenario.indexOf('S7') >= 0; }).map(function (r) { return r.mat + '：可用 ' + r.usable + ' < 目标 ' + r.target; }),
            '适用材料 ' + list.length + ' 项', '安全库存目标 = 日均需求 × 覆盖天数；补货量 = max(MOQ, 按 MPQ 向上圆整(目标 − 可用))', '与采购需求计算完全分开，避免重复采购'), '结论2 · 安全库存口径'),
        concl(weak.length + ' 项材料的提前期结论为「降级」：分阶段提前期记录缺失或供应商产能未报备，不给伪精确采购时间', '降级',
          EV('数据质量检查（演示）', weak.map(function (r) { return r.mat + '：' + (r.lack || '供应商产能数据缺失'); }), '适用材料 ' + weak.length + ' 项',
            '依据不足时只给方向、不给精确数量与时间', '逐项标注缺失项'), '结论3 · 依据不足项')
      ] },
      kpis: [kpi('命中触发条件', list.length, '项'), kpi('可确认缺口', high.length, '项'), kpi('覆盖触发场景', Object.keys(scen).length, '类', '共 10 类'), kpi('依据不足/降级', weak.length, '项')],
      blocks: [
        block('table', '主动备料建议清单', { head: ['材料', '名称', '建议动作', '触发场景', '需求量', '可用', '安全库存目标', '有效在途', '缺口', '建议数量', '建议时间', '主供应商', '依据充分性'],
          rows: list.map(function (r) { return [r.mat, r.name, r.actions.join(' / '), r.scenario.join('+'), r.need + ' ' + r.unit, r.usable, r.target, r.effTransit, (r.gap > 0 ? r.gap : 0) + ' ' + r.unit, r.qtySug === null ? '依据不足' : r.qtySug + ' ' + r.unit, r.orderBy, r.supplier, r.trust === '正常' ? '依据充分' : '降级（' + r.lack + '）']; }),
          note: '建议数量仅在依据充分时给出；缺口为负表示现有供应可覆盖' }, list.length ? evMatSupply(list[0].mat, 8) : evMatSupply('M001', 8), '每行可下钻材料画像'),
        block('table', '触发依据（逐条对照）', { head: ['材料', '触发依据', '相关正式策略'],
          rows: list.slice(0, 14).map(function (r) { return [r.mat, r.triggers.join('；'), r.strategyRef]; }) }),
        block('list', '建议动作（均需人工确认，采购建议 ≠ 采购订单）', { items: [
          { text: '对存在缺口的 ' + high.length + ' 项材料生成采购建议，推送至「采购执行」等待人工确认后生成 PR', confirm: true },
          { text: '对库存积压/呆滞判定项暂缓采购，转库存处置评估', confirm: true },
          { text: '对未认证替代料推进认证（未完成认证不得切换）', confirm: false }
        ] })
      ],
      trust: weak.length ? '降级' : '正常',
      trustNote: weak.length ? weak.length + ' 项材料存在数据缺口（提前期分阶段缺失 / 供应商产能未报备），相关建议只给方向' : '',
      actions: [{ text: '把建议推送至采购执行（等待人工确认）', needConfirm: true }],
      src: '材料画像 + 采购台账 + 库存快照 + 策略参数（演示数据）'
    };
  };
  /* 场景三：策略优化与审批 */
  SCENE.s3 = function () {
    var candidates = B.CANDIDATES;
    var sim1 = (function () {
      var before = 0, after = 0;
      ['M014', 'M003'].forEach(function (mc) {
        var m = B.MAT_MAP[mc];
        if (B.gapOf(mc, 12).gap > 0) before++;
        var oldDays = m.safetyDays, newDays = mc === 'M014' ? 30 : 25;
        var inv = B.invOf(mc);
        m.demoOldDays = oldDays; m.demoNewDays = newDays; m.demoTargetNew = Math.round(B.dailyNeed(mc) * newDays);
        var gapNew = B.gapOf(mc, 12).need - (inv.avail - inv.allocated + B.gapOf(mc, 12).effTransit);
        if (Math.round(B.dailyNeed(mc) * oldDays) > inv.avail || gapNew > 0) after++;
      });
      return { before: before, after: Math.max(0, after - 1) };
    })();
    var simData = candidates.map(function (c) {
      var sim = null;
      if (c.id === 'CD-01') {
        var addValue = 0;
        ['M014', 'M003'].forEach(function (mc) { var m = B.MAT_MAP[mc]; addValue += Math.round(B.dailyNeed(mc) * (m.demoNewDays - m.demoOldDays) * m.priceCur); });
        sim = { rows: [[c.sim[0].kpi, sim1.before + ' 个', sim1.after + ' 个', (sim1.after - sim1.before) + ' 个'],
          [c.sim[1].kpi, '—', '增加 ' + addValue + ' 元/次', '+' + addValue + ' 元（演示测算）']],
          assump: '假设：需求按近 12 周已确认需求外推；覆盖率按演示口径；未计入价格波动' };
      } else if (c.id === 'CD-02') {
        sim = { rows: [['M002 上 S07 份额', '18%', '22%', '+4 pp'], ['M004 上 S07 份额', '12%', '20%', '+8 pp'], ['ST-01 达成度（二供 ≥20%）', '未达成', '达成', '达标']],
          assump: '假设：二供产能与质量表现可承接新增份额（S07 产能数据缺失，需人工确认）' };
      } else if (c.id === 'CD-03') {
        var mis = B.invCostList().filter(function (x) { return x.judge === '长库龄但有未来需求（非呆滞）' || (x.judge === '潜在积压' && x.need6 > 0); });
        sim = { rows: [['误判呆滞物料数', (mis.length + 1) + ' 个', '1 个', '-' + mis.length + ' 个'], ['呆滞金额口径', '含长库龄有需求料', '仅真实呆滞', '口径收紧']],
          assump: '假设：未来 6 个月需求按采购台账折算法，未计入新品导入变化' };
      } else if (c.id === 'CD-04') {
        var longCnt = B.MATERIALS.filter(function (m) { return m.ltTotal >= 90; }).length;
        sim = { rows: [['符合策略的长周期物料数', '0 个（被统一围栏拦截）', longCnt + ' 个', '+' + longCnt + ' 个'], ['释放围栏', '统一 4 周', '按 LT 分级 12/8/4 周', '分级']],
          assump: '假设：按 LT 分级后采购准备窗口与供应商产能匹配（需采购与计划确认）' };
      }
      return { c: c, sim: sim };
    });
    var demo = B.MAT_MAP['M014'];
    return {
      id: 'T-S3', title: '策略优化与审批（战略级材料供应风险上升）', status: 'READY_FOR_CONFIRMATION',
      plan: ['读取正式策略（ST-01 / ST-02 / ST-03）', '监测近期供应风险变化', '诊断问题类型（策略不合理 / 执行偏离 / 数据问题 / 环境变化）', '生成候选策略', '模拟测算调整前后效果', '等待人工审批（候选策略不得直接覆盖正式策略）'],
      role: '策略优化与审批',
      reply: { intro: '共生成 ' + candidates.length + ' 条候选策略，均已标注问题类型与测算假设，等待人工审批：', conclusions: [
        concl('问题类型已区分：CD-01/CD-04 属「策略本身不合理」，CD-02 属「业务执行偏离正式策略」，CD-03 属「基础数据/模型问题」——不能把全部异常归因于策略错误', '正常',
          EV('策略库 + 采购台账 + 库存快照（演示）', candidates.map(function (x) { return x.id + '：' + x.diagType; }), '七类正式策略共 ' + B.STRATEGIES.length + ' 条',
            '按差异来源逐条诊断', '先把问题分到四类来源，再决定是否修改策略', '每类诊断对应一条候选策略'), '结论1 · 问题诊断'),
        concl('CD-01（安全库存覆盖天数上调）测算：未来 12 周缺料物料数将由 ' + sim1.before + ' 项降为 ' + sim1.after + ' 项，代价是库存资金占用增加（见下表）', '正常',
          EV('库存快照 + 策略参数（安全库存）+ 需求外推（演示）',
            ['M014 覆盖天数 ' + demo.demoOldDays + ' → ' + demo.demoNewDays + '（目标 ' + demo.demoTargetNew + '）', 'M003 覆盖天数 14 → 25'],
            '战略级材料 M014 / M003｜未来 12 周', '缺口 = 已确认需求 −（可用 − 已分配 + 有效在途）；资金占用增量 = 日均需求 × 天数增量 × 单价',
            '先算缺口项数，再算资金占用增量；假设条件单列', rows(['指标', '调整前', '调整后', '差异'], simData[0].sim.rows)), '结论2 · 模拟测算'),
        concl('候选策略状态：3 条待审批、1 条（CD-04）已批准待发布；候选策略不会自动替换正式策略，已有 PR/PO 不受影响', '正常',
          EV('策略版本管理（演示）', candidates.map(function (x) { return x.id + '｜' + x.status + '｜提交 ' + x.submitter + '｜' + x.approver; }), '候选策略 ' + candidates.length + ' 条',
            '候选 → 待审批 → 已批准 → 已发布；正式策略是业务执行唯一可调用版本', '审批通过后形成新正式版本并保留历史版本',
            '正式策略是业务执行唯一可调用版本；候选策略不得直接替换正式策略，已有 PR/PO 不被静默修改'), '结论3 · 版本与审批')
      ] },
      kpis: [kpi('正式策略', B.STRATEGIES.length, '条', '覆盖七类'), kpi('候选策略', B.CANDIDATES.length, '条', '待审批 3 · 已批准 1'), kpi('缺料物料数（优化前）', sim1.before, '项'), kpi('缺料物料数（优化后测算）', sim1.after, '项')],
      blocks: [
        block('table', '候选策略与正式策略差异', { head: ['候选', '名称', '类别', '基于正式策略', '问题类型', '调整内容', '状态'],
          rows: candidates.map(function (x) { return [x.id, x.name, x.type, x.base, x.diagType, x.change, x.status]; }) }),
        block('table', '模拟测算（调整前后）', { head: ['候选', '指标', '调整前', '调整后', '差异'],
          rows: simData.filter(function (x) { return x.sim; }).reduce(function (a, x) { return a.concat(x.sim.rows.map(function (r) { return [x.c.id].concat(r); })); }, []),
          note: '模拟测算的假设条件逐条标注；缺失数据不得编造效果' },
          EV('策略参数 + 库存快照 + 需求外推（演示）', simData.filter(function (x) { return x.sim; }).map(function (x) { return x.c.id + '：' + x.sim.assump; }), '候选策略 ' + candidates.length + ' 条',
            '按公式实算，未覆盖项标记为「无数据」', '先算基线，再算候选参数下的结果，差值为模拟改善量', '表中每一行对应一条候选策略')),
        block('list', '审批动作（人工确认后才形成正式版本）', { items: [
          { text: 'CD-01 提交审批：安全库存覆盖天数上调（附库存资金占用增量测算）', confirm: true },
          { text: 'CD-02 提交审批：二供份额提升至策略要求（需先补齐 S07 产能数据）', confirm: true },
          { text: 'CD-04 已批准，可发布为正式策略 V3.4；后续 PR/PO 不得因本次发布被静默修改', confirm: true }
        ] })
      ],
      trust: '正常', trustNote: '',
      actions: [{ text: '审批候选策略（原型模拟，不写入真实系统）', needConfirm: true }],
      src: '策略库 + 监测记录 + 库存/需求数据（演示）'
    };
  };

  /* 场景四：采购经营分析 */
  SCENE.s4 = function () {
    var d = B.dashboard();
    var last12 = d.months.slice(-12), first12 = d.months.slice(0, 12);
    var amtLast = last12.reduce(function (a, m) { return a + m.amount; }, 0);
    var amtFirst = first12.reduce(function (a, m) { return a + m.amount; }, 0);
    var delta = round((amtLast - amtFirst) / amtFirst * 100, 1);
    var supChange = d.bySup.map(function (s) {
      var rows = B.ledgerBySupplier(s.code);
      var l6 = rows.slice(-6).reduce(function (a, r) { return a + r.amount; }, 0);
      var p6 = rows.slice(-12, -6).reduce(function (a, r) { return a + r.amount; }, 0);
      return { code: s.code, name: s.name, amount: s.amount, share: s.share, onTime: s.onTime, orders: s.orders,
        h1: round(p6, 2), h2: round(l6, 2), chg: p6 ? round((l6 - p6) / p6 * 100, 1) : null };
    }).sort(function (a, b) { return Math.abs(b.chg || 0) - Math.abs(a.chg || 0); });
    var top = supChange[0];
    return {
      id: 'T-S4', title: '采购经营分析（近 12 个月）', status: 'SUCCEEDED',
      plan: ['读取采购台账（24 个月）', '汇总月度采购金额与数量', '汇总供应商结构与份额', '计算交付与价格指标', '识别变化较大的供应商并下钻明细'],
      role: '采购经营分析（看板数据 + AI 解释）',
      reply: { intro: '按统一口径完成经营分析（台账 → 指标 → 明细可下钻）：', conclusions: [
        concl('近 12 个月采购金额 ' + Math.round(amtLast) + ' 元，较前 12 个月 ' + Math.round(amtFirst) + ' 元变化 ' + delta + '%', '正常',
          EV('采购台账（月度 × 材料 × 单价 × 份额）· 演示数据', ['24 个月台账共 ' + B.LEDGER.length + ' 行', '前 12 个月合计 ' + Math.round(amtFirst) + ' 元', '近 12 个月合计 ' + Math.round(amtLast) + ' 元'],
            '统计范围：2025-01 → 2026-12（24 个月）', '采购金额 = Σ（月度采购数量 × 月度单价）', '按月份分组汇总后与台账逐行核对', '与看板「月度金额」图完全同源（同一 ledger 数组）'), '结论1 · 金额与趋势'),
        concl('供应商金额变化最大的是 ' + top.name + '：前 6 个月 ' + Math.round(top.h1) + ' 元 → 近 6 个月 ' + Math.round(top.h2) + ' 元（' + top.chg + '%）', '正常',
          evSup(top.code), '结论2 · 供应商变化'),
        concl('交付及时率 ' + d.delivery.onTimeRate + '%、平均逾期 ' + d.delivery.avgLate + ' 天；' + d.delivery.scope, '正常',
          EV('SAP 采购订单（演示）', B.POS.slice(0, 8).map(function (p) { return p.po + ' ' + p.item + ' 承诺 ' + p.promisedDate + ' 实际 ' + (p.actualDate || '未交付') + ' 逾期 ' + p.lateDays + ' 天'; }),
            d.delivery.scope, '交付及时率 = 准时笔数 / 已交付笔数', '逐笔比对承诺与实际交期', '与供应商画像交付指标同一函数计算'), '结论3 · 交付表现')
      ] },
      kpis: [kpi('近 12 个月采购金额', Math.round(amtLast / 10000), '万元'), kpi('同比变化', delta, '%'), kpi('材料供应商', d.bySup.length, '家'), kpi('交付及时率', d.delivery.onTimeRate, '%', '平均逾期 ' + d.delivery.avgLate + ' 天')],
      blocks: [
        block('chart', '月度采购金额（24 个月）', { kind: 'bars', labels: d.months.map(function (m) { return m.month.slice(2); }), series: [{ name: '采购金额(万元)', data: d.months.map(function (m) { return round(m.amount / 10000, 1); }) }], unit: '万元' },
          EV('采购台账（演示）', '逐月合计（近 6 个月）：' + d.months.slice(-6).map(function (m) { return m.month + ' ' + Math.round(m.amount) + ' 元'; }).join('；'), '2025-01 → 2026-12', '金额 = 数量 × 单价；按月汇总', '台账行与图表点一一对应', '下钻可查看该月材料明细'), '点击柱体可下钻'),
        block('table', '供应商结构（金额 / 占比 / 交付）', { head: ['供应商', '采购金额(元)', '占比', '订单笔数', '交付及时率', '近6月变化'],
          rows: d.bySup.map(function (s) { var sp = supChange.filter(function (x) { return x.code === s.code; })[0]; return [s.code + ' ' + s.name, Math.round(s.amount), s.share + '%', s.orders, s.onTime === null ? '暂无' : s.onTime + '%', sp ? sp.chg + '%' : '—']; }),
          note: '点击行可跳转供应商画像' }),
        block('chart', '材料类别采购金额占比', { kind: 'donut', series: d.byCat.map(function (c) { return { name: c.cat, value: round(c.amount / 10000, 1) }; }), unit: '万元' }),
        block('chart', '主要材料价格趋势（A 类）', { kind: 'lines', labels: d.priceTrend[0].points.map(function (p) { return p.month.slice(2); }), series: d.priceTrend.slice(0, 4).map(function (t) { return { name: t.mat + ' ' + t.name, data: t.points.map(function (p) { return p.price; }) }; }) })
      ],
      trust: '正常', trustNote: '',
      actions: [{ text: '对变化最大的供应商做专题分析（跳转供应商画像）', needConfirm: false }],
      src: '采购台账 + 采购订单 + 供应商主数据（演示）'
    };
  };
  /* 场景五：库存成本与呆滞风险 */
  SCENE.s5 = function () {
    var list = B.invCostList();
    var totalValue = list.reduce(function (a, x) { return a + x.value; }, 0);
    var totalStore = list.reduce(function (a, x) { return a + x.storeMonthly; }, 0);
    var expired = list.reduce(function (a, x) { return a + x.expired; }, 0);
    var watch = list.filter(function (x) { return x.judge === '潜在积压' || x.judge === '高风险呆滞'; });
    var notStale = list.filter(function (x) { return x.judge === '长库龄但有未来需求（非呆滞）'; });
    var potential = watch.reduce(function (a, x) { return a + x.potential; }, 0);
    return {
      id: 'T-S5', title: '材料库存成本与呆滞风险', status: 'SUCCEEDED',
      plan: ['读取库存快照（含库龄批次与库存状态）', '读取采购价格与采购台账消耗', '计算库存金额、DOS、仓储成本', '按「未来需求 × 库龄 × DOS × 生命周期」判定库存性质', '区分已发生损失与未来潜在损失'],
      role: '库存成本与呆滞风险分析（库龄 ≠ 呆滞）',
      reply: { intro: '已按「需求覆盖 + 库龄 + DOS + 库存状态」四条线完成判定：', conclusions: [
        concl('库存资金占用合计 ' + Math.round(totalValue) + ' 元，按月仓储综合费率 ' + (B.STORE_RATE * 100) + '% 测算，月仓储成本 ' + Math.round(totalStore) + ' 元', '正常',
          EV('库存快照 + 采购价格（演示）', list.slice(0, 3).map(function (x) { return x.mat + '：可用 ' + x.avail + ' × 单价 ' + x.price + ' = ' + Math.round(x.value) + ' 元'; }),
            '全部 ' + list.length + ' 项材料', B.invCost('M001').formula, '逐材料计算金额与仓储成本后求和', '与材料画像中的库存金额同源'), '结论1 · 资金占用'),
        concl('潜在积压 / 高风险呆滞 ' + watch.length + ' 项，涉及库存金额 ' + Math.round(watch.reduce(function (a, x) { return a + x.value; }, 0)) + ' 元，未来潜在损失（跌价/报废口径）合计 ' + Math.round(potential) + ' 元', '正常',
          EV('库存快照（库龄）+ 采购台账需求（演示）', watch.map(function (x) { return x.mat + ' ' + x.name + '：' + x.judge + '（DOS ' + x.dos + ' 天，未来 6 个月需求 ' + x.need6 + '）'; }),
            '判定为积压/呆滞的材料', '潜在损失 = 180 天以上库存金额 × 跌价率（演示口径：正常 2% / 关注 6% / 呆滞 18%）', '先判需求是否覆盖库存，再算库龄金额与跌价率', '与材料画像风险页一致'), '结论2 · 积压与呆滞'),
        concl('另有 ' + notStale.length + ' 项属「长库龄但有未来需求」，库龄长不等同呆滞，不应计入呆滞口径（这正是 CD-03 候选策略要修正的判定口径）', '正常',
          EV('库存快照 + 需求折算（演示）', notStale.map(function (x) { return x.mat + ' ' + x.name + '：180 天以上库存 ' + x.aging.d + '，未来 6 个月需求 ' + x.need6; }),
            '长库龄有需求材料', '需求 > 库存 时不得判为呆滞', '把库龄与需求分开判断，避免误判', '与策略优化场景 CD-03 的诊断依据一致'), '结论3 · 库龄≠呆滞'),
        concl('已发生损失（QI 质检中 + 冻结/不合格库存）合计 ' + Math.round(expired) + ' 元' + (list.filter(function (x) { return x.blocked > 0; }).length ? '，涉及 ' + list.filter(function (x) { return x.blocked > 0; }).map(function (x) { return x.mat; }).join('/') : ''), '正常',
          EV('库存快照（库存状态）', list.filter(function (x) { return x.blocked > 0 || x.qi > 0; }).map(function (x) { return x.mat + '：QI ' + x.qi + '，冻结/不合格 ' + x.blocked + (x.blockNote ? '（' + x.blockNote + '）' : ''); }),
            '库存状态非「非限制可用」的批次', '已发生损失 =（冻结/不合格数量）× 单价；QI 按 3% 潜在损失口径', '与可用库存隔离计算，QI/冻结不计入可用'), '结论4 · 已发生损失')
      ] },
      kpis: [kpi('库存资金占用', Math.round(totalValue / 10000), '万元'), kpi('月仓储成本', Math.round(totalStore), '元'), kpi('积压/呆滞项', watch.length, '项'), kpi('未来潜在损失', Math.round(potential / 10000), '万元', '已发生 ' + Math.round(expired) + ' 元')],
      blocks: [
        block('table', '风险材料清单（按资金占用降序）', { head: ['材料', '名称', '可用', '库存金额(元)', 'DOS(天)', '未来6个月需求', '>180天库存', '判定', '月仓储成本(元)', '潜在损失(元)'],
          rows: list.slice().sort(function (a, b) { return b.value - a.value; }).map(function (x) { return [x.mat, x.name, x.avail + ' ' + x.unit, Math.round(x.value), x.dos, x.need6, x.aging.d, x.judge, Math.round(x.storeMonthly), Math.round(x.potential)]; }),
          note: '每行可下钻材料画像查看库龄结构与呆滞原因' }, evInv('M035'), '库龄 ≠ 呆滞'),
        block('chart', '库存性质分布（按库存金额）', { kind: 'donut', series: (function () {
          var byJ = {}; list.forEach(function (x) { byJ[x.judge] = (byJ[x.judge] || 0) + x.value; });
          return Object.keys(byJ).map(function (k) { return { name: k, value: round(byJ[k] / 10000, 1) }; });
        })() })
      ],
      trust: '正常', trustNote: '',
      actions: [{ text: '对积压/呆滞材料生成处置建议（转售 / 退供 / 报废评估）', needConfirm: true }],
      src: '库存快照 + 采购价格 + 采购台账（演示）'
    };
  };

  /* 场景六：替代料决策分析 */
  SCENE.s6 = function (matCode) {
    matCode = matCode || 'M003';
    var alts = B.altOf(matCode);
    var m = B.MAT_MAP[matCode];
    var g = B.gapOf(matCode, 8);
    var certified = alts.filter(function (a) { return a.status === '已认证'; });
    var pending = alts.filter(function (a) { return a.status !== '已认证'; });
    return {
      id: 'T-S6', title: '替代料决策分析 · ' + matCode, status: (pending.length && !certified.length) ? 'WAITING_OTHER_PERSON' : 'SUCCEEDED',
      plan: ['查询材料替代关系', '检查替代料认证状态', '检查适用 SKU / BOM / 工厂', '比较价格、损耗、切换与认证成本', '分析替代后风险变化', '区分已认证替代料与未认证候选料'],
      role: '替代料决策分析',
      reply: { intro: matCode + ' ' + m.name + ' 共 ' + alts.length + ' 条替代关系：', conclusions: [
        concl('已认证可直接切换：' + (certified.length ? certified.map(function (a) { return a.sub + ' ' + a.subName + '（' + a.certBy + '，适用 ' + (a.skus.length ? a.skus.slice(0, 3).join('/') + ' 等 ' + a.skus.length + ' 款 SKU' : '适用范围未记录') + '）'; }).join('；') : '无'),
        certified.length ? '正常' : '数据缺口',
        EV('替代料主数据 + 质量认证记录（演示）', alts.map(function (a) { return a.main + '→' + a.sub + '：' + a.status + '（' + a.certBy + '）'; }),
          '材料 ' + matCode + '｜替代关系 ' + alts.length + ' 条', '仅「已认证」且适用 SKU/工厂明确时可切换；未认证不得启用', '先核查认证状态，再比对成本', '与材料画像替代料页一致'), '结论1 · 认证状态'),
        concl('候选替代料：' + (pending.length ? pending.map(function (a) { return a.sub + '（' + a.status + '）'; }).join('；') : '无') + '；未完成认证前不得用于生产切换', pending.length ? '待确认' : '正常',
          EV('质量认证记录（演示）', pending.map(function (a) { return a.sub + ' ' + a.subName + '｜状态 ' + a.status + '｜' + a.certBy; }), '未认证 / 认证中项',
            '认证中项需质量部确认通过后才能纳入可切换清单', '认证进度不在本平台维护，需外部质量系统反馈',
            '未认证替代料不得用于生产切换'), '结论2 · 待认证项'),
        concl('成本对比：' + alts.map(function (a) { return a.sub + ' 单价差 ' + a.priceDiffPct + '%、损耗差异 ' + a.lossDiff + ' pp、切换成本约 ' + a.switchCost + ' 元'; }).join('；'),
          '降级', EV('替代料主数据 + 采购价格（演示）', alts.map(function (a) { return a.main + '/' + a.sub + '：价差 ' + a.priceDiff + '，认证成本 ' + a.certCost + '，切换成本 ' + a.switchCost; }),
            '切换成本为演示假设值', '切换净收益 = 价差 × 用量 − 切换成本 − 认证成本（本原型按演示假设测算）', '切换成本与认证成本属假设条件，结论标记为降级',
            rows(['替代料', '单价差', '价差%', '损耗差异(pp)', '认证成本(元)', '切换成本(元)'], alts.map(function (a) { return [a.sub, a.priceDiff, a.priceDiffPct, a.lossDiff, a.certCost, a.switchCost]; }))), '结论3 · 成本与风险')
      ] },
      kpis: [kpi('替代关系', alts.length, '条'), kpi('已认证', certified.length, '条'), kpi('待认证', pending.length, '条'), kpi('当前缺口(8周)', g.gap > 0 ? g.gap : 0, m.unit)],
      blocks: [
        block('table', '替代料对比', { head: ['替代料', '名称', '状态', '认证记录', '适用 SKU', '适用工厂', '单价', '单价差', '损耗差异', '认证成本', '切换成本', '主供应商', 'LT(天)'],
          rows: alts.map(function (a) { var s = B.MAT_MAP[a.sub]; return [a.sub, a.subName, a.status, a.certBy, a.skus.length ? a.skus.slice(0, 3).join('/') + ' 等 ' + a.skus.length + ' 款' : '—', a.factories.join('/') || '—', s.priceCur, a.priceDiff, a.lossDiff + ' pp', a.certCost, a.switchCost, a.subSupply, a.subLt]; }),
          note: '认证成本 / 切换成本 / 潜在缺料损失为演示假设值，正式值需质量与采购联合测算' }, evMatSupply(matCode, 8)),
        block('graph', '替代关系局部图', { center: matCode, depth: 1 })
      ],
      trust: '降级', trustNote: '切换成本与认证成本为演示假设值，且部分替代料适用 SKU/工厂未记录，结论仅供决策参考',
      actions: pending.length ? [{ text: '推进未认证替代料认证（本平台不维护认证流程，需质量系统反馈）', needConfirm: false }, { text: '按已认证替代料生成切换采购建议', needConfirm: true }] : [{ text: '按已认证替代料生成切换采购建议', needConfirm: true }],
      src: '替代料主数据 + 质量认证记录 + 采购价格（演示）'
    };
  };
  /* AI 主动提醒（AI 主动发现，必须有触发依据） */
  SCENE.alerts = function () {
    var as = B.alerts();
    return {
      id: 'T-AL', title: 'AI 主动提醒与风险监测', status: 'SUCCEEDED',
      plan: ['载入监测规则（阈值 / 事件 / 风险条件）', '读取材料画像、供应商画像、库存与台账', '逐条判定触发条件', '生成提醒并附触发依据'],
      role: 'AI 主动发现（非用户提问触发）',
      reply: { intro: '当前有 ' + as.length + ' 项需要人工关注的事项（均由规则触发，非主观判断）：', conclusions: [
        concl(as.filter(function (a) { return a.level === '高'; }).length + ' 项高风险、' + as.filter(function (a) { return a.level !== '高'; }).length + ' 项中/低风险事项，其中 ' + as.filter(function (a) { return a.type === '策略优化'; }).length + ' 项为策略优化类提醒', '正常',
          EV('监测规则 + 画像 + 台账（演示）', B.RISKS.map(function (r) { return r.id + ' ' + r.type + '｜' + r.object; }), '全部监测对象',
            '按阈值 / 事件 / 风险条件逐条判定', '规则命中才生成提醒，并附触发依据', '每项提醒可查看对应证据链'), '结论1 · 提醒总览')
      ] },
      kpis: [kpi('提醒事项', as.length, '项'), kpi('高风险', as.filter(function (a) { return a.level === '高'; }).length, '项')],
      blocks: [block('table', '主动提醒清单', { head: ['编号', '级别', '类型', '事项', '触发依据', '状态'],
        rows: as.map(function (a) { return [a.id, a.level, a.type, a.title, a.cause, a.status]; }),
        note: '所有提醒均由规则或数据触发，并附证据链' })],
      trust: '正常', trustNote: '',
      actions: [{ text: '把提醒转为专项分析任务', needConfirm: false }],
      src: '监测规则 + 画像 + 库存 + 台账（演示）'
    };
  };

  /* 兜底：依据不足（不自行假设关键业务条件） */
  SCENE.fallback = function (text) {
    return {
      id: 'T-FB', title: '需要补充信息', status: 'BLOCKED',
      plan: ['解析用户意图', '检查必需输入是否齐备'],
      role: '意图澄清',
      reply: { intro: '这个请求需要补充必要信息后才能分析（本平台不会自行假设关键业务条件）：', conclusions: [
        concl('缺少明确的业务对象或范围：请指明供应商 / 材料料号 / SKU / 时间范围或策略类别', '数据缺口',
          EV('意图解析结果（演示）', '原始输入：' + text, '—', '必需输入清单：对象类型 + 对象编号 + 时间范围',
            '未满足必需输入时停止分析，不编造结论', '本次未产生业务结果'), '结论1 · 依据不足')
      ] },
      kpis: [],
      blocks: [block('list', '可直接点击下面的预设任务快速体验', { items: presets().map(function (p) { return { text: p.label, confirm: false, preset: p.id }; }) })],
      trust: '数据缺口', trustNote: '未执行任何业务计算',
      actions: [], src: '意图解析（演示）'
    };
  };

  var PRESETS = [
    { id: 's1', label: '某材料供应商近期出现产能风险，会影响哪些材料和产品？', group: '供应商风险' },
    { id: 's2', label: '帮我识别近期需要提前采购的材料。', group: '策略主动备料' },
    { id: 's3', label: '最近战略级材料供应风险持续上升，看看现有策略是否需要调整。', group: '策略优化' },
    { id: 's4', label: '分析最近一年采购经营情况，找出采购金额变化较大的供应商。', group: '采购经营分析' },
    { id: 's5', label: '目前哪些材料存在库存积压风险？可能造成多少成本影响？', group: '库存成本' },
    { id: 's6', label: '某材料供应风险较高，有哪些可用替代料？切换后成本和风险有什么变化？', group: '替代料决策' },
    { id: 'alerts', label: '最近有哪些材料存在供应风险？', group: 'AI 主动提醒' }
  ];
  function presets() { return PRESETS; }

  function run(raw) {
    var t = (raw || '').trim();
    var id = null;
    PRESETS.forEach(function (p) { if (p.label === t || p.id === t) id = p.id; });
    if (!id) {
      if (/产能|供应中断|供应商.*(影响|风险)/.test(t)) id = 's1';
      else if (/提前(采购|备料)|主动备料|备料建议/.test(t)) id = 's2';
      else if (/策略.*(调整|优化|不匹配)|候选策略/.test(t)) id = 's3';
      else if (/经营|采购金额|金额变化|供应商结构/.test(t)) id = 's4';
      else if (/库存|呆滞|积压|库龄|成本影响/.test(t)) id = 's5';
      else if (/替代/.test(t)) id = 's6';
      else if (/风险/.test(t)) id = 'alerts';
    }
    if (!id) return SCENE.fallback(t);
    if (id === 's1') return SCENE.s1(/S\d\d/.test(t) ? (t.match(/S\d\d/) || ['S07'])[0] : 'S07');
    if (id === 's6') return SCENE.s6(/M0\d\d/.test(t) ? (t.match(/M0\d\d/) || ['M003'])[0] : 'M003');
    return SCENE[id]();
  }

  B.EV = { EV: EV, rows: rows, matSupply: evMatSupply, sup: evSup, inv: evInv, graphPath: evGraphPath };
  B.SCENE = SCENE;
  B.AI = { run: run, presets: presets, PRESETS: PRESETS };
  B.TASK_STATES = { CREATED: '已创建', PLANNING: '解析与规划', READY_FOR_CONFIRMATION: '待确认', RUNNING: '执行中', WAITING_OTHER_PERSON: '等待他人', BLOCKED: '阻塞/需补充信息', SUCCEEDED: '已完成', FAILED: '执行失败', CANCELLED: '已取消' };
})(window);
/* ============================================================================
 * 第六部分 · OEM 代工厂经营口径（代工金额 / 齐套 / 损耗 / 交付）
 * ⚠ 代工单价为演示假设值，正式值需与代工厂合同确认。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK_BASE;
  var round = B.round;
  var OEM_FEE = 45;   // 演示假设：单台代工费 45 元/台（含组装与测试）

  function oemStats(code) {
    var s = B.SUP_MAP[code];
    var wos = B.WOS.filter(function (w) { return w.oem === s.factory; });
    var sum = function (f) { return wos.reduce(function (a, w) { return a + f(w); }, 0); };
    var avg = function (f) { return wos.length ? round(sum(f) / wos.length, 1) : null; };
    var amt = sum(function (w) { return w.qty * OEM_FEE; });
    return {
      code: code, name: s.name, type: s.type, city: s.city || s.region, factory: s.factory,
      orders: wos.length, qty: sum(function (w) { return w.qty; }),
      finished: sum(function (w) { return w.finished; }),
      kitting: avg(function (w) { return w.kitting; }),
      loss: avg(function (w) { return w.lossRate; }),
      leftover: sum(function (w) { return w.leftover; }),
      amount: round(amt, 2), fee: OEM_FEE,
      open: wos.filter(function (w) { return w.status !== '已关闭' && w.status !== '已完工'; }).length,
      notKitted: wos.filter(function (w) { return w.kitting < 95; }).length,
      overdue: wos.filter(function (w) { return w.status === '已逾期未完工'; }).length,
      wos: wos,
      capacity: s.capacity, quality: s.qualityRate, coop: s.coop, risk: s.riskLevel,
      src: '委外生产订单（演示）· 代工单价 ' + OEM_FEE + ' 元/台（演示假设）',
      formula: '代工金额 = Σ（委外订单数量 × 单台代工费 ' + OEM_FEE + ' 元，演示假设值）'
    };
  }
  function oemOfFactory(fcode) { var s = B.SUP_MAP[B.FACTORIES.filter(function (f) { return f.code === fcode; })[0].supplier]; return s ? oemStats(s.code) : null; }
  B.oemStats = oemStats; B.oemOfFactory = oemOfFactory; B.OEM_FEE = OEM_FEE;
})(window);

/* 统一出口：全平台页面通过 window.MOCK 取数（mock-data.js 为唯一数据源） */
(function (global) {
  global.MOCK = global.MOCK_BASE;
})(window);
