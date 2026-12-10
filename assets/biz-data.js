/* ============================================================================
 * v0.3 新增：业务建模数据层（数据接入与治理 / 业务对象建模 / 知识图谱治理 / 分析模型）
 * ⚠ 全部为【演示数据】；数量类口径尽量由 window.MOCK 实时派生，保证与业务画像、图谱一致。
 * ⚠ 不写入任何真实凭据：SAP 连接配置为模拟值（无真实账号 / 生产地址）。
 * ==========================================================================*/
(function (global) {
  'use strict';
  var B = global.MOCK, round = B.round, ri = B.ri;

  /* ---------- 由 MOCK 派生的数据规模（保证一致） ---------- */
  function scaled() {
    var bomComps = B.BOMS.reduce(function (a, b) { return a + (b.comps || []).length; }, 0);
    var poDelivered = B.POS.filter(function (p) { return p.actualDate; }).length;
    var invRec = B.INVENTORY.length;
    var iqc = B.INVENTORY.filter(function (x) { return x.qi > 0 || x.blocked > 0; }).length;
    return {
      mat: B.MATERIALS.length, sku: B.SKUS.length, sup: B.SUPPLIERS.length, fac: B.FACTORIES.length,
      bom: bomComps, pr: B.PRS.length, po: B.POS.length, poDel: poDelivered, inv: invRec,
      iqc: iqc, wo: B.WOS.length, fcst: B.FCST.length, strategy: B.STRATEGIES.length,
      graphNodes: B.GRAPH.nodes.length, graphEdges: B.GRAPH.edges.length
    };
  }

  /* ---------- 1. 数据源管理 ---------- */
  var DATASOURCES = [
    { id: 'DS-01', name: 'SAP ERP 生产库', type: '数据库直连（只读）', system: 'SAP ECC / S4', status: '正常', lastSync: '2026-12-10 06:30', mode: '定时增量（每 6 小时）', objects: ['物料主数据', '供应商主数据', '采购申请', '采购订单', '库存及库存变动', '收货与质量检验'] },
    { id: 'DS-02', name: 'SAP 采购与交付接口', type: 'RFC / OData 接口', system: 'SAP MM', status: '正常', lastSync: '2026-12-10 07:10', mode: '定时增量（每 4 小时）', objects: ['采购订单', '采购订单交付记录'] },
    { id: 'DS-03', name: '委外协同系统（OEM）', type: 'API + 文件交换', system: 'OEM 协同平台（演示）', status: '预警', lastSync: '2026-12-09 18:20', mode: '定时增量（每日）', objects: ['委外业务数据', 'BOM 及组件关系'] },
    { id: 'DS-04', name: '销售与产品主数据（外部）', type: '接口（只读）', system: '品牌方产品/销售系统（演示）', status: '正常', lastSync: '2026-12-10 05:00', mode: '每日全量', objects: ['SKU / 产品主数据', 'FCST（外部分析输入）'] },
    { id: 'DS-05', name: '供应商协同门户', type: '文件导入（Excel）', system: '供应商协同（演示）', status: '异常', lastSync: '2026-11-28 15:40', mode: '手工上传', objects: ['供应商主数据', '供应商交付确认'] },
    { id: 'DS-06', name: '数据仓库（历史留档）', type: '数据仓库读取', system: 'DW（演示）', status: '正常', lastSync: '2026-12-10 02:00', mode: '每日全量', objects: ['库存及库存变动', '采购历史金额'] }
  ];
  /* ---------- 2. SAP 连接配置（模拟，不含真实凭据） ---------- */
  var SAP = {
    system: 'SAP ERP（演示环境）', env: '演示 / 沙箱（非生产）', conn: 'RFC（同步）+ OData（增量）',
    endpoint: 'demo-sap-sandbox.internal/api/mm（模拟标识，非真实地址）',
    auth: '系统间服务账号（凭据由平台密钥库托管，原型不存储）',
    client: '100（沙箱）', testStatus: '通过（模拟）', testAt: '2026-12-10 06:25',
    latency: '142 ms（模拟）', notes: '原型为模拟连接；不填写真实账号、密码与生产环境地址。'
  };
  /* ---------- 3. 数据对象管理 ---------- */
  function objects() {
    var s = scaled();
    return [
      { obj: '物料主数据', key: 'MARA / MARC', count: s.mat + ' 条', source: 'DS-01', sync: '每 6 小时增量', status: '同步正常', owner: '采购 · 主数据' },
      { obj: 'SKU / 产品主数据', key: '外部产品主数据', count: s.sku + ' 条', source: 'DS-04', sync: '每日全量', status: '同步正常', owner: '产品 · 计划' },
      { obj: '供应商主数据', key: 'LFA1 / LFM1', count: s.sup + ' 条', source: 'DS-01 / DS-05', sync: '每 6 小时 + 手工', status: '部分来源异常（DS-05）', owner: '采购 · 供应商' },
      { obj: '工厂及组织数据', key: 'T001W / 组织架构', count: s.fac + ' 条', source: 'DS-01', sync: '每日全量', status: '同步正常', owner: '组织 · 计划' },
      { obj: 'BOM 及组件关系', key: 'MAST / STPO（外部反馈）', count: s.bom + ' 条组件关系', source: 'DS-03', sync: '每日增量', status: '存在缺失（1 个 SKU 无 BOM）', owner: '采购 · 计划' },
      { obj: '采购申请', key: 'EBAN', count: s.pr + ' 条', source: 'DS-01', sync: '每 6 小时增量', status: '同步正常', owner: '采购' },
      { obj: '采购订单', key: 'EKKO / EKPO', count: s.po + ' 条', source: 'DS-01 / DS-02', sync: '每 4 小时增量', status: '同步正常', owner: '采购' },
      { obj: '采购订单交付记录', key: 'EKES / 收货凭证', count: s.poDel + ' 条已交付', source: 'DS-02', sync: '每 4 小时增量', status: '同步正常', owner: '采购 · 仓储' },
      { obj: '库存及库存变动', key: 'MARD / MSEG', count: s.inv + ' 条库存记录', source: 'DS-01 / DS-06', sync: '每 6 小时 + 每日全量', status: '同步正常（快照有延迟）', owner: '仓储' },
      { obj: '收货与质量检验', key: 'QALS / 收货批次', count: s.iqc + ' 条含质检状态', source: 'DS-01', sync: '每 6 小时增量', status: '同步正常', owner: '质量 · 仓储' },
      { obj: '委外业务数据', key: '委外订单 / 齐套核查', count: s.wo + ' 笔委外订单', source: 'DS-03', sync: '每日增量', status: '延迟（最近同步 2026-12-09）', owner: '采购 · 委外' },
      { obj: 'FCST / 生产计划（外部输入）', key: '外部计划数据', count: s.fcst + ' 条周计划', source: 'DS-04', sync: '每日全量', status: '仅作外部输入，不建计划管理功能', owner: '计划（外部）' }
    ];
  }
  /* ---------- 4. 字段映射 ---------- */
  var MAPPINGS = [
    ['MAP-01', 'SAP 物料编码', 'MARA.MATNR', '材料编码', '字符(18)', '按材料编码直接映射；前导零补齐', '有效', ''],
    ['MAP-02', 'SAP 供应商编码', 'LFA1.LIFNR', '供应商编码', '字符(10)', '前导零补齐；无对应记录时进入「编码映射失败」清单', '有效', ''],
    ['MAP-03', 'SAP 工厂编码', 'T001W.WERKS', '工厂编码', '字符(4)', '按工厂编码映射到平台组织实体', '有效', ''],
    ['MAP-04', '采购订单数量', 'EKPO.MENGE', '采购订单数量', '数量(13,3)', '按采购单位换算后写入需求量', '有效', ''],
    ['MAP-05', '采购单位', 'EKPO.MEINS / MARA.MEINS', '计量单位', '字符(3)', '与库存单位不一致时按单位换算表转换', '有效', ''],
    ['MAP-06', '净价', 'EKPO.NETPR', '采购单价', '金额(11,2)', '币种折算后写入（演示为人民币口径）', '有效', ''],
    ['MAP-07', '组件用量', '外部 BOM 反馈.数量', 'BOM 单台用量', '数量(13,3)', '按版本号取最新生效版本', '部分异常', '同一 SKU 存在两版 BOM，生效时间重叠（待业务确认）'],
    ['MAP-08', '非限制库存', 'MARD.LABST', '非限制可用数量', '数量(13,3)', '直接映射；不含 QI 与冻结库存', '有效', ''],
    ['MAP-09', 'QI 库存', 'MARD.INSME', '质检中数量', '数量(13,3)', '映射后**不计入可用库存**（可用性隔离）', '有效', ''],
    ['MAP-10', '冻结库存', 'MARD.SPERR', '冻结/不合格数量', '数量(13,3)', '映射后不计入可用库存，并进入数据质量清单', '有效', ''],
    ['MAP-11', '承诺交期', 'EKES.EINDT / 供应商确认', '承诺交期', '日期', '接口缺失时回落到订单交期并标记时效性', '部分异常', '部分订单供应商未回传确认交期（待确认）'],
    ['MAP-12', '实际到货日期', '收货凭证.过账日期', '实际交期', '日期', '按收货过账日期映射', '有效', ''],
    ['MAP-13', '物料组', 'MARA.MATKL', '材料类别', '字符(9)', '按映射表转为平台类别（电子/结构/包材…）', '有效', ''],
    ['MAP-14', '淘汰料标识', 'MARA.LVORM（自定义）', '淘汰/停用标识', '布尔', '自定义字段，来源未启用时按「未知」处理', '未启用', '自定义字段未接入，旧款淘汰料需人工标记'],
    ['MAP-15', '委外订单余料', '委外协同.余料数量', '委外余料', '数量(13,3)', '按批次映射；缺失时标记关系缺失', '部分异常', '部分委外订单未回传余料数量（待确认）']
  ];
  /* ---------- 5. 数据同步任务 ---------- */
  var JOBS = [
    { id: 'JOB-01', name: '物料主数据增量同步', obj: '物料主数据', mode: '增量', cycle: '每 6 小时', last: '2026-12-10 06:30', status: '成功', ok: 50, fail: 0 },
    { id: 'JOB-02', name: '供应商主数据同步', obj: '供应商主数据', mode: '增量 + 手工', cycle: '每 6 小时', last: '2026-12-10 06:31', status: '部分失败', ok: 11, fail: 1 },
    { id: 'JOB-03', name: '采购订单与交付记录同步', obj: '采购订单 / 交付记录', mode: '增量', cycle: '每 4 小时', last: '2026-12-10 07:10', status: '成功', ok: 50, fail: 0 },
    { id: 'JOB-04', name: '库存与质检状态同步', obj: '库存及库存变动 / 收货与 IQC', mode: '增量', cycle: '每 6 小时', last: '2026-12-10 06:35', status: '成功', ok: 20, fail: 0 },
    { id: 'JOB-05', name: 'BOM 与组件关系同步', obj: 'BOM 及组件关系', mode: '增量', cycle: '每日', last: '2026-12-09 18:20', status: '延迟', ok: 0, fail: 0 },
    { id: 'JOB-06', name: '委外业务数据同步', obj: '委外业务数据', mode: '增量', cycle: '每日', last: '2026-12-09 18:21', status: '部分失败', ok: 12, fail: 2 },
    { id: 'JOB-07', name: 'SKU / 产品主数据同步', obj: 'SKU / 产品主数据', mode: '全量', cycle: '每日', last: '2026-12-10 05:00', status: '成功', ok: 21, fail: 0 },
    { id: 'JOB-08', name: 'FCST（外部输入）同步', obj: 'FCST / 生产计划（外部输入）', mode: '全量', cycle: '每日', last: '2026-12-10 05:02', status: '成功', ok: 205, fail: 0 }
  ];
  var JOB_RUNS = [
    ['2026-12-10 07:10', 'JOB-03', '成功', 50, 0, '49 条变更 + 1 条新增'],
    ['2026-12-10 06:35', 'JOB-04', '成功', 20, 0, '含 6 条质检状态变更'],
    ['2026-12-10 06:31', 'JOB-02', '部分失败', 11, 1, '1 条供应商编码在 SAP 中无对应记录（DS-05 门户导入）'],
    ['2026-12-09 18:21', 'JOB-06', '部分失败', 12, 2, '2 笔委外订单缺余料数量字段'],
    ['2026-12-09 18:20', 'JOB-05', '延迟', 0, 0, 'OEM 协同系统未返回 BOM 变更（DS-03 预警）']
  ];  /* ---------- 6. 数据质量治理 ---------- */
  var QUALITY = [
    { id: 'DQ-01', cat: '缺失数据', obj: 'BOM 及组件关系', detail: 'SKU NB-H15（游戏本H 15.6英寸，EOL 收尾）无 BOM 记录', src: 'DS-03', status: '待处理', impact: '缺 BOM 的 SKU 不参与材料需求展开，其风险结论按「数据缺口」处理' },
    { id: 'DQ-02', cat: '缺失数据', obj: '供应商主数据', detail: 'S07 华胜芯片、S12 仁宝电子月产能未报备', src: 'DS-01 / DS-05', status: '待处理', impact: '产能利用率与余量无法计算，供应商评分中产能因素按降级处理' },
    { id: 'DQ-03', cat: '缺失数据', obj: '采购提前期分段', detail: 'M014 电源管理IC、M032 转轴铰链 的「收货与 IQC / 入库上架」分段耗时未采集', src: 'DS-01', status: '处理中', impact: '分阶段提前期结论标记「降级」，备料建议不给精确时间' },
    { id: 'DQ-04', cat: '缺失数据', obj: '采购订单交付记录', detail: '部分订单供应商未回传承诺交期（MAP-11 部分异常）', src: 'DS-02', status: '待处理', impact: '交付及时率分母仅含已交付订单，未确认订单不计入' },
    { id: 'DQ-05', cat: '重复数据', obj: '物料主数据', detail: '2 条材料名称高度相似（同名不同料号），疑似历史遗留编码', src: 'DS-01', status: '待确认', impact: '可能造成需求被拆到两个料号，需主数据合并评审' },
    { id: 'DQ-06', cat: '重复数据', obj: 'BOM 及组件关系', detail: '1 个 SKU 存在两版 BOM 且生效时间重叠（MAP-07）', src: 'DS-03', status: '待确认', impact: '用料计算需人工确认取哪一版（平台默认取最新生效版本）' },
    { id: 'DQ-07', cat: '异常值', obj: '库存及库存变动', detail: 'M027 导热硅脂库龄 205 天、M035 支架五金件 178 天，偏离同类材料区间', src: 'DS-01', status: '已知（业务解释：长库龄但有未来需求）', impact: '不计入呆滞口径；呆滞判定已加入「未来需求」排除项' },
    { id: 'DQ-08', cat: '异常值', obj: '库存及库存变动', detail: '3 项材料存在异常尖峰消耗（> 均值 + 2σ），疑为一次性补单', src: 'DS-01 / DS-06', status: '待确认', impact: 'XYZ 分类对该类尖峰单独标注，不单独判 Z' },
    { id: 'DQ-09', cat: '编码映射失败', obj: '供应商主数据', detail: '1 条供应商编码在 SAP 中无对应记录（来自 DS-05 门户导入）', src: 'DS-05', status: '待处理', impact: '该供应商暂不纳入采购金额与评分计算' },
    { id: 'DQ-10', cat: '编码映射失败', obj: '物料主数据', detail: '「淘汰/停用标识」自定义字段未接入（MAP-14 未启用）', src: 'DS-01', status: '待启用', impact: '旧款淘汰料 M049/M050 需人工标记，呆滞口径可能偏低' },
    { id: 'DQ-11', cat: '关联关系缺失', obj: '替代料关系', detail: '4 项材料存在未认证替代料但未建立「适用 SKU / 工厂」关联', src: 'DS-01 / 质量认证记录', status: '待处理', impact: '替代料切换建议只能给方向，无法给出适用范围' },
    { id: 'DQ-12', cat: '关联关系缺失', obj: '委外业务数据', detail: '2 笔委外订单未回传余料数量，委外余料关系缺失', src: 'DS-03', status: '待处理', impact: '余料管理结论不完整；齐套与损耗仍可计算' },
    { id: 'DQ-13', cat: '数据时效性', obj: '委外业务数据', detail: 'DS-03 委外协同系统最近同步停在 2026-12-09 18:20（已超过同步周期）', src: 'DS-03', status: '预警', impact: '委外齐套率与在制数据可能滞后，建议重新执行同步任务 JOB-05/JOB-06' },
    { id: 'DQ-14', cat: '数据时效性', obj: '库存及库存变动', detail: '库存快照存在延迟（部分地点最近更新早于当前周期）', src: 'DS-01', status: '已知', impact: '缺口计算按快照口径，结论中标注了数据截止时间' }
  ];

  /* ---------- 7. 业务对象建模：对象类型 + 属性 + 来源关联 ---------- */
  var OBJ_TYPES = [
    { code: 'OBJ-MAT', name: '材料', scope: '原材料 / 组件 / 替代料', inst: scaled().mat, src: 'MARA / MARC', used: '材料画像 · 知识图谱实体 · ABC+XYZ 与卡拉杰克分析对象', model: 'MARA/MARC → 材料对象（含分类、LT、MOQ/MPQ、替代料标识）' },
    { code: 'OBJ-SKU', name: 'SKU', scope: '成品 / 产品配置', inst: scaled().sku, src: '外部产品主数据 + BOM', used: 'SKU 画像 · 图谱实体 · ABC+XYZ 与卡拉杰克分析对象', model: '外部产品主数据 → SKU 对象（含产品线、阶段、生命周期、BOM 关联）' },
    { code: 'OBJ-SUP', name: '供应商', scope: '材料供应商 + OEM 代工厂', inst: scaled().sup, src: 'LFA1 / LFM1 + 协同门户', used: '供应商画像 · 图谱实体 · ABC 与卡拉杰克分析对象', model: 'LFA1/LFM1 → 供应商对象（含类型、产能、交付、质量、风险等级）' },
    { code: 'OBJ-FAC', name: '工厂', scope: '代工厂 + 品牌方仓库', inst: scaled().fac, src: 'T001W / 组织架构', used: '图谱组织实体 · 库存与收货地点 · 产能与委外关联', model: 'T001W → 工厂/仓对象（含类型、城市、服务关系）' },
    { code: 'OBJ-PO', name: '采购订单', scope: '采购订单及交付', inst: scaled().po, src: 'EKKO/EKPO + EKES', used: '采购执行跟踪 · 交付表现计算 · 图谱采购实体（代表节点）', model: 'EKKO/EKPO/EKES → 采购订单对象（含数量、单价、承诺/实际交期）' },
    { code: 'OBJ-WO', name: '委外订单', scope: 'OEM 生产执行', inst: scaled().wo, src: '委外协同系统', used: '委外全生命周期 · 齐套与损耗分析 · 图谱生产实体', model: '委外订单 → 委外对象（含齐套率、发料、消耗、损耗、余料、成品入库）' }
  ];
  var PROPS = {
    'OBJ-MAT': [
      ['材料编码', 'material_code', '字符', '材料唯一标识（平台主键）', 'SAP MARA.MATNR', '是', '启用'],
      ['材料名称', 'material_name', '字符', '材料业务名称', 'SAP MARA.MAKTX', '是', '启用'],
      ['材料类型', 'material_type', '枚举', '电子元器件 / 结构件 / 包材 / 辅料 等', 'SAP MARA.MTART + 平台映射', '是', '启用'],
      ['基本计量单位', 'base_uom', '字符', '库存与需求的计算单位', 'SAP MARA.MEINS', '是', '启用'],
      ['材料分类', 'material_class', '枚举', '平台类别（电子 / 显示 / 散热…）', 'SAP MARA.MATKL + 类别映射表', '是', '启用'],
      ['MOQ', 'moq', '数量', '最小起订量', '采购合同 / 供应商主数据', '否', '启用'],
      ['MPQ', 'mpq', '数量', '最小包装倍数', '采购合同 / 供应商主数据', '否', '启用'],
      ['标准采购提前期', 'std_lead_time', '数量(天)', '端到端采购提前期（五阶段合计）', '采购订单历史实测 + 合同标准值', '否', '启用'],
      ['替代料标识', 'substitute_flag', '布尔', '是否存在可替代关系', 'SAP 替代料主数据', '否', '启用'],
      ['淘汰/停用标识', 'obsolete_flag', '布尔', '是否已停用/淘汰（旧款料）', 'SAP 自定义字段（未接入）', '否', '未启用']
    ],
    'OBJ-SKU': [
      ['SKU 编码', 'sku_code', '字符', '成品唯一标识', '外部产品主数据', '是', '启用'],
      ['SKU 名称', 'sku_name', '字符', '成品名称', '外部产品主数据', '是', '启用'],
      ['产品线 / 系列', 'product_line', '枚举', '计划与管理的产品层级', '外部产品主数据', '是', '启用'],
      ['产品阶段', 'lifecycle_stage', '枚举', '试产 / 量产', '外部产品主数据', '是', '启用'],
      ['生命周期', 'lifecycle', '枚举', '导入 / 成长 / 成熟 / 衰退 / EOL 收尾', '外部产品主数据（人工维护）', '是', '启用'],
      ['年需求（外部输入）', 'annual_demand', '数量', '年度需求数量（FCST 口径）', '外部 FCST（仅作输入，不建计划功能）', '否', '启用'],
      ['成品单价', 'sku_price', '金额', '用于销售收入口径（由 BOM 成本反推）', '平台计算（BOM 成本 × 加价倍率）', '否', '启用'],
      ['对应 BOM', 'bom_ref', '引用', '关联 BOM 结构对象', '外部 BOM 文件反馈', '是', '启用'],
      ['指定代工厂', 'oem_factory', '引用', '该 SKU 的 OEM 生产工厂', '委外订单 / 供应商主数据', '是', '启用']
    ],
    'OBJ-SUP': [
      ['供应商编码', 'supplier_code', '字符', '供应商唯一标识', 'SAP LFA1.LIFNR', '是', '启用'],
      ['供应商名称', 'supplier_name', '字符', '供应商名称', 'SAP LFA1.NAME1', '是', '启用'],
      ['供应商类型', 'supplier_type', '枚举', '材料供应商 / OEM 代工厂', '供应商主数据 + 平台标记', '是', '启用'],
      ['所在地区', 'region', '字符', '地域风险口径来源', 'SAP LFA1.ORT01', '否', '启用'],
      ['结算条件', 'payment_terms', '字符', '结算账期', 'SAP LFM1.ZTERM', '否', '启用'],
      ['月产能', 'capacity', '数量', '供应商报备产能（部分缺失）', '供应商页报备 / 协同门户', '否', '启用'],
      ['质量合格率', 'quality_rate', '比率', '近 12 个月质量表现', '收货与 IQC 记录计算', '否', '启用'],
      ['交付及时率', 'on_time_rate', '比率', '按承诺交期准时到货比例', '采购订单与交付记录计算', '否', '启用'],
      ['风险等级', 'risk_level', '枚举', '低 / 中 / 高', '经营状态识别 + 人工评估', '否', '启用']
    ],
    'OBJ-FAC': [
      ['工厂编码', 'factory_code', '字符', '工厂/仓唯一标识', 'SAP T001W.WERKS', '是', '启用'],
      ['工厂名称', 'factory_name', '字符', '工厂/仓名称', 'SAP T001W.NAME1', '是', '启用'],
      ['类型', 'factory_type', '枚举', 'OEM 代工厂 / 品牌方仓库', '组织主数据 + 平台标记', '是', '启用'],
      ['城市', 'city', '字符', '所在城市（地域风险口径）', '组织主数据', '否', '启用'],
      ['服务供应商', 'serving_supplier', '引用', '代工厂与供应商实体的对应关系', '供应商主数据', '否', '启用']
    ],
    'OBJ-PO': [
      ['采购订单号', 'po_no', '字符', '采购订单唯一标识', 'SAP EKKO.EBELN', '是', '启用'],
      ['行项目', 'po_item', '字符', '订单行', 'SAP EKPO.EBELP', '是', '启用'],
      ['材料编码', 'material_code', '引用', '订单材料', 'SAP EKPO.MATNR', '是', '启用'],
      ['供应商编码', 'supplier_code', '引用', '订单供应商', 'SAP EKPO.LIFNR', '是', '启用'],
      ['数量 / 单价 / 金额', 'qty_price_amt', '数量·金额', '数量 × 单价 = 金额', 'SAP EKPO.MENGE / NETPR（计算）', '是', '启用'],
      ['承诺交期 / 实际交期', 'dates', '日期', '交付表现口径', 'EKES.EINDT / 收货过账日期', '否', '启用'],
      ['收货地点（含交付路径）', 'receiving', '引用', '直送代工厂 / 入中心仓后调拨', 'SAP 订单交货地点', '是', '启用']
    ],
    'OBJ-WO': [
      ['委外订单号', 'wo_no', '字符', '委外订单唯一标识', '委外协同系统', '是', '启用'],
      ['SKU / 代工厂', 'sku_oem', '引用', '生产对象与执行主体', '委外协同系统', '是', '启用'],
      ['数量 / 齐套率', 'qty_kitting', '数量·比率', '订单量与材料齐套情况', '委外协同系统 + 发料记录', '是', '启用'],
      ['已发料 / 生产消耗', 'issue_consume', '数量', '材料发料与实际消耗', '发料记录 + 委外库存', '否', '启用'],
      ['损耗率 / 余料', 'loss_leftover', '比率·数量', '生产损耗与余料管理', '委外协同系统', '否', '启用'],
      ['成品入库 / 订单状态', 'finished_status', '数量·枚举', '成品交付与订单关闭', '成品入库记录', '否', '启用']
    ]
  };
  /* ---------- 8. 分析模型目录 / 版本 / 运行记录（结果由 MODELS 实时派生） ---------- */
  function distOf(kind) {
    var M = global.MODELS;
    if (!M) return { abc: '-', xyz: '-', quad: '-' };
    var d = M.dist(kind);
    var fmt = function (o) { return Object.keys(o).sort().map(function (k) { return k + ' ' + o[k]; }).join(' · '); };
    return { abc: fmt(d.abc), xyz: fmt(d.xyz), quad: fmt(d.quad), raw: d };
  }
  function catalog() {
    var sku = distOf('sku'), mat = distOf('mat'), sup = distOf('sup');
    var M = global.MODELS, V = M ? M.cfg.version : { abc: 'ABC-V1.2', xyz: 'XYZ-V1.1', kraljic: 'KRALJIC-V2.0' };
    var last = '2026-12-10 09:12';
    return [
      { id: 'MD-01', name: 'SKU ABC 分析', stage: '第一阶段', obj: 'SKU', desc: '按销售收入贡献（年需求 × 成品单价）累计分档 A/B/C', version: V.abc, status: '已发布 · 运行正常', last: last, result: sku.abc },
      { id: 'MD-02', name: 'SKU XYZ 分析', stage: '第一阶段', obj: 'SKU', desc: '按周需求 CV 与零需求/间歇性规则判定 X/Y/Z', version: V.xyz, status: '已发布 · 运行正常', last: last, result: sku.xyz },
      { id: 'MD-03', name: 'SKU 卡拉杰克四象限', stage: '第二阶段', obj: 'SKU', desc: '独立评价利润影响（收入/利润/关键材料/缺货影响）与供应风险（材料风险/单源/LT/替代/代工产能/委外交付）', version: V.kraljic, status: '已发布 · 运行正常', last: last, result: sku.quad },
      { id: 'MD-04', name: '材料 ABC 分析', stage: '第一阶段', obj: '材料', desc: '按统计期消耗金额（消耗数量 × 当月单价）累计分档', version: V.abc, status: '已发布 · 运行正常', last: last, result: mat.abc },
      { id: 'MD-05', name: '材料 XYZ 分析', stage: '第一阶段', obj: '材料', desc: '按月度消耗 CV + 零需求期间 + 异常尖峰规则判定', version: V.xyz, status: '已发布 · 运行正常', last: last, result: mat.xyz },
      { id: 'MD-06', name: '材料 卡拉杰克四象限', stage: '第二阶段', obj: '材料', desc: '独立评价利润影响（金额占比/成本占比/SKU 重要度/缺料影响）与供应风险（供应商数/集中度/LT/波动/单源/替代/产能）', version: V.kraljic, status: '已发布 · 运行正常', last: last, result: mat.quad },
      { id: 'MD-07', name: '供应商 ABC 分析', stage: '第一阶段', obj: '供应商', desc: '按采购金额贡献分档（供应商不做 XYZ）', version: V.abc, status: '已发布 · 运行正常', last: last, result: sup.abc },
      { id: 'MD-08', name: '供应商 卡拉杰克四象限', stage: '第二阶段', obj: '供应商', desc: '独立评价利润影响（金额/所供材料价值/关键 SKU/替换影响）与供应风险（依赖/可替代/财务/产能/交付/质量/地域；OEM 另加委外履约）', version: V.kraljic, status: '已发布 · 运行正常', last: last, result: sup.quad }
    ];
  }
  var VERSIONS = [
    { v: 'ABC-XYZ-V1.2 / KRALJIC-V2.0', at: '2026-12-10 09:10', scope: 'SKU / 材料 / 供应商（全量 83 个对象）', status: '当前生效', note: '两阶段模型：ABC+XYZ → 卡拉杰克；供应商仅做 ABC；卡拉杰克采用 √ 压缩与 50 分界', by: '采购策略委员会（演示账号）' },
    { v: 'ABC-XYZ-V1.1 / KRALJIC-V1.9', at: '2026-11-01', scope: '同', status: '历史', note: '替代料因素权重 15% → 12%，新增「供应商产能未报备=100」规则', by: '采购策略委员会（演示账号）' },
    { v: 'ABC-XYZ-V1.0 / KRALJIC-V1.4', at: '2026-09-30', scope: '同', status: '历史', note: '初版：ABC 阈值 80% / 95%，XYZ 阈值 0.25 / 0.50，卡拉杰克分界 50', by: '模型建设专项（演示账号）' }
  ];
  var RUNS = [
    { at: '2026-12-10 09:12', model: 'MD-01…MD-08（全量）', version: 'ABC-XYZ-V1.2 / KRALJIC-V2.0', scope: 'SKU 21 · 材料 50 · 供应商 12', status: '成功', ok: 83, fail: 0, note: '结果已写入三类画像「价值分类与采购组合定位」' },
    { at: '2026-12-09 21:40', model: 'MD-02 / MD-05（XYZ）', version: 'XYZ-V1.1', scope: 'SKU 21 · 材料 50', status: '成功（部分降级）', ok: 69, fail: 0, note: '2 项材料无有效需求，标记「不参与 XYZ 分类」' },
    { at: '2026-12-09 09:05', model: 'MD-03 / MD-06 / MD-08（卡拉杰克）', version: 'KRALJIC-V2.0（试运行）', scope: '全部对象', status: '试运行', ok: 83, fail: 0, note: '试运行结果未发布，未覆盖正式分类' },
    { at: '2026-12-08 18:12', model: 'MD-01 / MD-04 / MD-07（ABC）', version: 'ABC-V1.2', scope: '全部对象', status: '成功', ok: 83, fail: 0, note: '材料 ABC 采用近 12 个月消耗金额口径' }
  ];

  /* ---------- 状态与操作（原型内可交互；不写入真实系统） ---------- */
  var STATE = {
    sap: { testStatus: SAP.testStatus, testAt: SAP.testAt },
    jobs: JOBS.map(function (j) { return { id: j.id, name: j.name, obj: j.obj, mode: j.mode, cycle: j.cycle, last: j.last, status: j.status, ok: j.ok, fail: j.fail }; }),
    ds: DATASOURCES.map(function (d) { return { id: d.id, name: d.name, type: d.type, system: d.system, status: d.status, lastSync: d.lastSync, mode: d.mode, objects: d.objects.slice() }; }),
    quality: QUALITY.map(function (q) { return { id: q.id, cat: q.cat, obj: q.obj, detail: q.detail, src: q.src, status: q.status, impact: q.impact }; }),
    versions: VERSIONS.map(function (v) { return { v: v.v, at: v.at, scope: v.scope, status: v.status, note: v.note, by: v.by }; }),
    runs: RUNS.slice(),
    lastTest: null, lastRun: []
  };
  function now() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2) + ' '
      + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function snapshot() {
    var M = global.MODELS, out = {};
    if (!M) return out;
    ['sku', 'mat', 'sup'].forEach(function (k) {
      out[k] = {};
      M.listOf(k).forEach(function (x) {
        var f = M.of(k, x.code);
        out[k][x.code] = { abc: f.abc ? f.abc.abc : '—', xyz: f.xyz ? f.xyz.xyz : '—', quad: f.kraljic.quad, value: f.kraljic.value, risk: f.kraljic.risk };
      });
    });
    return out;
  }
  function diff(before, after) {
    var changes = [];
    ['sku', 'mat', 'sup'].forEach(function (k) {
      Object.keys(after[k] || {}).forEach(function (id) {
        var b = before[k] && before[k][id], a = after[k][id];
        if (!b || !a) return;
        var moved = [];
        if (b.abc !== a.abc) moved.push('ABC ' + b.abc + '→' + a.abc);
        if (b.xyz !== a.xyz) moved.push('XYZ ' + b.xyz + '→' + a.xyz);
        if (b.quad !== a.quad) moved.push('象限 ' + b.quad + '→' + a.quad);
        if (b.value !== a.value) moved.push('利润影响 ' + b.value + '→' + a.value);
        if (b.risk !== a.risk) moved.push('供应风险 ' + b.risk + '→' + a.risk);
        if (moved.length) changes.push({ kind: k, id: id, name: global.MODELS.nameOf(k, id), moved: moved.join('；') });
      });
    });
    return changes;
  }
  function countsOf(snap, kind) {
    var c = { A: 0, B: 0, C: 0, X: 0, Y: 0, Z: 0, '战略型': 0, '杠杆型': 0, '瓶颈型': 0, '常规型': 0, '—': 0 };
    Object.keys(snap[kind] || {}).forEach(function (id) { var r = snap[kind][id]; [r.abc, r.xyz, r.quad].forEach(function (v) { if (v in c) c[v]++; }); });
    return c;
  }
  global.BIZ = {
    scaled: scaled, datasources: STATE.ds, sap: SAP, sapState: STATE.sap, objects: objects(), mappings: MAPPINGS,
    jobs: STATE.jobs, jobRuns: JOB_RUNS, quality: STATE.quality, objTypes: OBJ_TYPES, props: PROPS,
    catalog: function () { return catalog(); }, versions: STATE.versions, runs: STATE.runs, state: STATE, now: now,
    snapshot: snapshot, diff: diff, countsOf: countsOf,
    /* 数据接入动作（原型模拟） */
    testSap: function () { STATE.sap.testStatus = '通过（模拟）'; STATE.sap.testAt = now(); return STATE.sap; },
    syncSource: function (id) { var d = STATE.ds.filter(function (x) { return x.id === id; })[0]; if (d) { d.lastSync = now(); if (d.status !== '正常') d.status = '正常（已重新同步）'; } return d; },
    runJob: function (id) {
      var j = STATE.jobs.filter(function (x) { return x.id === id; })[0]; if (!j) return null;
      j.last = now(); j.status = '成功'; j.ok = j.ok + (j.fail ? j.fail : 0); if (j.fail) j.fail = 0;
      STATE.runs.unshift({ at: now(), model: id + ' 重新执行', version: '—', scope: j.obj, status: '成功', ok: j.ok, fail: 0, note: '由用户在「数据同步任务」中模拟重新执行' });
      return j;
    },
    resolveQuality: function (id) { var q = STATE.quality.filter(function (x) { return x.id === id; })[0]; if (q) q.status = '已处理（演示）'; return q; },
    validate: function () {
      var s = scaled();
      return [
        ['属性完整性', '材料对象 10 项属性中 1 项未启用（淘汰/停用标识）；其余 5 类对象属性齐备', 'warning'],
        ['数据来源明确', '54 项属性中 53 项来源明确；1 项来源字段未接入（SAP 自定义字段）', 'warning'],
        ['字段映射有效', '15 条映射：11 有效 / 3 部分异常 / 1 未启用', 'warning'],
        ['重复或冲突定义', '发现 1 处 BOM 版本重叠、1 处疑似重复材料（见数据质量 DQ-05 / DQ-06）', 'warning'],
        ['对象覆盖', 'SKU ' + s.sku + ' · 材料 ' + s.mat + ' · 供应商 ' + s.sup + ' · 工厂 ' + s.fac + ' · 采购订单 ' + s.po + ' · 委外订单 ' + s.wo + ' 均已建模', 'ok'],
        ['是否满足建模要求', '材料 / SKU / 供应商 / 工厂可用于图谱实体与 ABC+XYZ、卡拉杰克分析；采购订单与委外订单用于执行跟踪（含缺失项已标注）', 'ok']
      ];
    },
    /* 分析模型动作 */
    runModel: function (cfg) {
      var M = global.MODELS; if (!M) return null;
      var before = snapshot();
      if (cfg) M.setConfig(cfg);
      var after = snapshot();
      var rec = { at: now(), cfg: cfg || {}, changes: diff(before, after),
        before: countsOf(before, 'sku'), after: countsOf(after, 'sku'),
        beforeMat: countsOf(before, 'mat'), afterMat: countsOf(after, 'mat'),
        beforeSup: countsOf(before, 'sup'), afterSup: countsOf(after, 'sup') };
      STATE.lastRun = [rec].concat(STATE.lastRun);
      return rec;
    },
    publish: function (note) {
      STATE.versions.forEach(function (v) { if (v.status === '当前生效') v.status = '历史'; });
      var M = global.MODELS, c = M ? M.config() : {};
      var v = 'ABC-XYZ-V1.3 / KRALJIC-V2.1';
      STATE.versions.unshift({ v: v, at: now(), scope: 'SKU / 材料 / 供应商（全量）', status: '当前生效',
        note: note || ('发布参数：ABC ' + c.cumA + '%/' + c.cumB + '% · XYZ ' + c.xMax + '/' + c.yMax + ' · 卡拉杰克分界 ' + c.split), by: '采购策略委员会（演示账号）' });
      return v;
    },
    rollback: function (vStr) {
      STATE.versions.forEach(function (v) { v.status = (v.v === vStr ? '当前生效（已回滚）' : '历史'); });
      return vStr;
    }
  };
})(window);
