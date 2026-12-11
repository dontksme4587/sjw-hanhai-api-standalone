/* ============================================================================
 * v0.11 新增：平台标准业务对象模板库 + 企业启用对象 / 自定义分组 / 扩展属性
 *   —— 纯数据 + 逻辑层（不依赖 UI，可在 Node 自检中 require）。
 *   三件事严格分开（提示词 §7）：① 对象分组（本次实现）② 业务对象实例分类
 *   （材料分类 / 供应商分类，本次不做）③ 分析模型标签（ABC / XYZ / 卡拉杰克，本次不做）。
 * ⚠ 全部为演示（MOCK）数据；不连接真实 SAP / 后端 / 大模型。
 * ==========================================================================*/
(function (global) {
  'use strict';

  /* ---------------- 存储：浏览器用 localStorage，Node 自检回落到内存 ---------------- */
  var LS = (function () {
    try {
      if (global && global.localStorage) {
        var k = '__psp_probe__';
        global.localStorage.setItem(k, '1');
        global.localStorage.removeItem(k);
        return global.localStorage;
      }
    } catch (e) { }
    var mem = {};
    return {
      getItem: function (k) { return mem[k] === undefined ? null : mem[k]; },
      setItem: function (k, v) { mem[k] = String(v); },
      removeItem: function (k) { delete mem[k]; }
    };
  })();
  var KEY = 'psp_objm_v011';

  /* ---------------- 构造器 ---------------- */
  function A(code, name, type, required, ver, desc, ext) {
    return { code: code, name: name, type: type, required: !!required, ver: ver || '1.0', desc: desc || '', ext: ext !== false };
  }
  function R(code, name, from, to, desc, kind) {
    return { code: code, name: name, from: from, to: to, desc: desc || '', kind: kind || '结构关系' };
  }

  /* ==========================================================================
   * 一、平台标准业务对象模板（第一批 17 个）
   *   type ∈ 核心业务实体 / 业务结构与关系 / 业务事务 / 业务计划
   *   domain ∈ 产品 / 物料 / 采购 / 供应商 / 仓储 / 生产 / 销售
   *   version = 平台当前最新版本；attrs[].ver = 该属性从哪个版本起引入
   * ========================================================================*/
  var TPL = [
    /* ---- A. 核心业务实体（7） ---- */
    {
      code: 'BO-SKU', objCode: 'OBJ-SKU', name: 'SKU', type: '核心业务实体', domain: '产品',
      def: '企业管理和销售的具体产品规格，是需求与计划的计划对象。', scene: 'SKU 画像、ABC+XYZ 与卡拉杰克分析、销售与需求分析、知识图谱产品节点。',
      pk: 'sku_code', uid: 'sku_code', version: '1.0', status: '已发布', sources: '外部产品主数据 + BOM 文件反馈（MOCK 演示）',
      deps: [],
      attrs: [
        A('sku_code', 'SKU 编码', '字符', 1, '1.0', '成品唯一标识（推荐业务主键）'),
        A('sku_name', 'SKU 名称', '字符', 1, '1.0', '成品名称'),
        A('product_line', '产品线 / 系列', '枚举', 1, '1.0', '计划与管理的产品层级'),
        A('lifecycle_stage', '产品阶段', '枚举', 1, '1.0', '试产 / 量产'),
        A('lifecycle', '生命周期', '枚举', 1, '1.0', '导入 / 成长 / 成熟 / 衰退 / EOL 收尾'),
        A('annual_demand', '年需求（外部输入）', '数量', 0, '1.0', 'FCST 口径年度需求（外部输入，平台不建计划功能）'),
        A('sku_price', '成品单价', '金额', 0, '1.0', '销售收入口径（由 BOM 成本反推）'),
        A('bom_ref', '对应 BOM', '引用', 1, '1.0', '关联 BOM 结构对象', false),
        A('oem_factory', '指定代工厂', '引用', 1, '1.0', '该 SKU 的 OEM 生产工厂', false)
      ],
      relations: [
        R('REL-SKU-BOM', '由 BOM 组成', 'SKU', 'BOM', 'SKU 与组成结构的关系'),
        R('REL-SKU-OEM', '委外生产于', 'SKU', '工厂', 'SKU 与代工厂的执行关系'),
        R('REL-SKU-SO', '被销售订购', 'SKU', '销售订单', 'SKU 与销售订单的明细关系')
      ]
    },
    {
      code: 'BO-MATERIAL', objCode: 'OBJ-MAT', name: '材料', type: '核心业务实体', domain: '物料',
      def: '企业采购、库存和生产使用的材料（原材料 / 组件 / 替代料统一为材料对象）。', scene: '材料画像、ABC+XYZ 与卡拉杰克分析、物料需求与供应平衡、知识图谱材料节点。',
      pk: 'material_code', uid: 'material_code', version: '1.1', status: '已发布', sources: 'SAP MARA / MARC（MOCK 演示）',
      deps: [],
      attrs: [
        A('material_code', '材料编码', '字符', 1, '1.0', '材料唯一标识（推荐业务主键）'),
        A('material_name', '材料名称', '字符', 1, '1.0', '材料业务名称'),
        A('material_type', '材料类型', '枚举', 1, '1.0', '电子元器件 / 结构件 / 包材 / 辅料 等'),
        A('base_uom', '基本计量单位', '字符', 1, '1.0', '库存与需求的计算单位'),
        A('material_class', '材料分类', '枚举', 1, '1.0', '平台类别（电子 / 显示 / 散热…）'),
        A('moq', 'MOQ', '数量', 0, '1.0', '最小起订量'),
        A('mpq', 'MPQ', '数量', 0, '1.0', '最小包装倍数'),
        A('std_lead_time', '标准采购提前期', '数量(天)', 0, '1.0', '端到端采购提前期（五阶段合计）'),
        A('substitute_flag', '替代料标识', '布尔', 0, '1.0', '是否存在可替代关系'),
        A('obsolete_flag', '淘汰/停用标识', '布尔', 0, '1.0', '是否已停用 / 淘汰（旧款料）'),
        A('procurement_type', '采购类型', '枚举', 0, '1.1', 'v1.1 新增：直送 OEM / 入中心仓后调拨（平台标准属性，需企业确认后生效）')
      ],
      relations: [
        R('REL-MAT-BOM', '被包含于 BOM', '材料', 'BOM', '材料被哪些 BOM 使用'),
        R('REL-MAT-SUP', '由供应商供货', '材料', '供应商供货关系', '材料的供货来源（含工厂 / 价格 / MOQ / 提前期）'),
        R('REL-MAT-SUB', '可替代为材料', '材料', '材料', '材料之间的替代关系（含适用条件 / 比例 / 生效状态）'),
        R('REL-MAT-LOC', '存放于库存地点', '材料', '库存地点', '材料与库存地点的库存归属关系')
      ]
    },
    {
      code: 'BO-SUPPLIER', objCode: 'OBJ-SUP', name: '供应商', type: '核心业务实体', domain: '供应商',
      def: '向企业提供产品或服务的外部组织（材料供应商 + OEM 代工厂）。', scene: '供应商画像、ABC 与卡拉杰克分析、交付与质量表现、知识图谱供应商节点。',
      pk: 'supplier_code', uid: 'supplier_code', version: '1.0', status: '已发布', sources: 'SAP LFA1 / LFM1 + 协同门户（MOCK 演示）',
      deps: [],
      attrs: [
        A('supplier_code', '供应商编码', '字符', 1, '1.0', '供应商唯一标识（推荐业务主键）'),
        A('supplier_name', '供应商名称', '字符', 1, '1.0', '供应商名称'),
        A('supplier_type', '供应商类型', '枚举', 1, '1.0', '材料供应商 / OEM 代工厂'),
        A('region', '所在地区', '字符', 0, '1.0', '地域风险口径来源'),
        A('payment_terms', '结算条件', '字符', 0, '1.0', '结算账期'),
        A('capacity', '月产能', '数量', 0, '1.0', '供应商报备产能（部分缺失）'),
        A('quality_rate', '质量合格率', '比率', 0, '1.0', '近 12 个月质量表现'),
        A('on_time_rate', '交付及时率', '比率', 0, '1.0', '按承诺交期准时到货比例'),
        A('risk_level', '风险等级', '枚举', 0, '1.0', '低 / 中 / 高')
      ],
      relations: [
        R('REL-SUP-MAT', '供应材料', '供应商', '材料', '供应商与材料的供货关系（明细见供应商供货关系对象）'),
        R('REL-SUP-PO', '承接采购订单', '供应商', '采购订单', '供应商与采购订单的履约关系')
      ]
    },
    {
      code: 'BO-CUSTOMER', objCode: 'OBJ-CUS', name: '客户', type: '核心业务实体', domain: '销售',
      def: '购买企业产品或服务的组织或个人。', scene: '销售订单与销售计划的客户维度分析；本企业客户主数据尚未接入平台。',
      pk: 'customer_code', uid: 'customer_code', version: '1.0', status: '已发布', sources: 'SAP 客户主数据（KNA1）（本企业未接入）',
      deps: [],
      attrs: [
        A('customer_code', '客户编码', '字符', 1, '1.0', '客户唯一标识（推荐业务主键）'),
        A('customer_name', '客户名称', '字符', 1, '1.0', '客户名称'),
        A('customer_group', '客户组', '枚举', 0, '1.0', '渠道 / 直客 / 电商 等'),
        A('region', '所在地区', '字符', 0, '1.0', '销售区域')
      ],
      relations: [R('REL-CUS-SO', '下达销售订单', '客户', '销售订单', '客户与销售订单的关系')]
    },
    {
      code: 'BO-PLANT', objCode: 'OBJ-FAC', name: '工厂', type: '核心业务实体', domain: '生产',
      def: '企业生产、采购或库存业务的组织地点（OEM 代工厂 + 品牌方仓库）。', scene: '图谱组织实体、库存与收货地点、产能与委外关联。',
      pk: 'factory_code', uid: 'factory_code', version: '1.0', status: '已发布', sources: 'SAP T001W / 组织架构（MOCK 演示）',
      deps: [],
      attrs: [
        A('factory_code', '工厂编码', '字符', 1, '1.0', '工厂 / 仓唯一标识（推荐业务主键）'),
        A('factory_name', '工厂名称', '字符', 1, '1.0', '工厂 / 仓名称'),
        A('factory_type', '类型', '枚举', 1, '1.0', 'OEM 代工厂 / 品牌方仓库'),
        A('city', '城市', '字符', 0, '1.0', '所在城市（地域风险口径）'),
        A('serving_supplier', '服务供应商', '引用', 0, '1.0', '代工厂与供应商实体的对应关系')
      ],
      relations: [R('REL-PLANT-MAT', '业务范围覆盖材料', '工厂', '材料', '工厂业务范围与材料的归属关系（如需要）')]
    },
    {
      code: 'BO-WAREHOUSE', objCode: 'OBJ-WH', name: '仓库', type: '核心业务实体', domain: '仓储',
      def: '实际管理库存的仓储组织或地点（品牌方中心仓）。', scene: '库存归属、调拨与收货、仓内可用库存判断。',
      pk: 'warehouse_code', uid: 'warehouse_code', version: '1.0', status: '已发布', sources: 'SAP T001W（按类型筛选品牌方仓库，与工厂对象共享数据源）',
      deps: ['BO-PLANT'],
      attrs: [
        A('warehouse_code', '仓库编码', '字符', 1, '1.0', '仓库唯一标识（推荐业务主键）'),
        A('warehouse_name', '仓库名称', '字符', 1, '1.0', '仓库名称'),
        A('warehouse_type', '仓库类型', '枚举', 1, '1.0', '中心仓 / 前置仓 / 委外寄售仓'),
        A('city', '城市', '字符', 0, '1.0', '所在城市')
      ],
      relations: [R('REL-WH-FAC', '隶属工厂', '仓库', '工厂', '仓库与工厂组织的隶属关系')]
    },
    {
      code: 'BO-STORAGE-LOC', objCode: 'OBJ-LOC', name: '库存地点', type: '核心业务实体', domain: '仓储',
      def: '企业库存管理中的逻辑存储地点（收货区 / 质检区 / 可用区 / 冻结区）。', scene: '库存状态细分（可用 / 质检 / 冻结）、按地点计算可用供应。',
      pk: 'storage_loc_code', uid: 'storage_loc_code', version: '1.0', status: '已发布', sources: 'SAP MARD / 库存地点主数据（本企业未接入）',
      deps: ['BO-WAREHOUSE'],
      attrs: [
        A('storage_loc_code', '库存地点编码', '字符', 1, '1.0', '库存地点唯一标识（推荐业务主键）'),
        A('storage_loc_name', '库存地点名称', '字符', 1, '1.0', '库存地点名称'),
        A('loc_status', '地点状态', '枚举', 1, '1.0', '可用 / 质检中 / 冻结 / 不合格'),
        A('warehouse_code', '所属仓库', '引用', 1, '1.0', '所属仓库对象')
      ],
      relations: [R('REL-LOC-WH', '隶属仓库', '库存地点', '仓库', '库存地点与仓库的隶属关系')]
    },
    /* ---- B. 业务结构与关系对象（3） ---- */
    {
      code: 'BO-BOM', objCode: 'OBJ-BOM', name: 'BOM', type: '业务结构与关系', domain: '产品',
      def: '产品与组成材料之间的结构关系（含单台用量、单位、损耗率、生效版本）。', scene: 'BOM 展开物料需求、成本核算、BOM 版本变更影响分析。',
      pk: 'bom_code', uid: 'bom_code', version: '1.1', status: '已发布', sources: 'SAP BOM + OEM 文件反馈（MOCK 演示）',
      deps: ['BO-SKU', 'BO-MATERIAL'],
      notes: '结构 / 关系类型：不能简单按普通主数据实体处理，必须保留“结构”语义。',
      attrs: [
        A('bom_code', 'BOM 编码', '字符', 1, '1.0', 'BOM 唯一标识（推荐业务主键）'),
        A('sku_code', 'SKU 编码', '引用', 1, '1.0', '所属成品'),
        A('material_code', '组件材料编码', '引用', 1, '1.0', '组件材料'),
        A('qty_per', '单台用量', '数量', 1, '1.0', '单位成品用量'),
        A('base_uom', '计量单位', '字符', 1, '1.0', '组件计量单位'),
        A('valid_from', '生效日期', '日期', 0, '1.0', 'BOM 组件生效日期'),
        A('loss_rate', '损耗率', '比率', 0, '1.1', 'v1.1 新增：组件制造损耗率（平台标准属性，需企业确认后生效）')
      ],
      relations: [
        R('REL-BOM-SKU', '属于 SKU', 'BOM', 'SKU', 'BOM 归属的成品'),
        R('REL-BOM-MAT', '包含材料', 'BOM', '材料', 'BOM 使用的组件材料')
      ]
    },
    {
      code: 'BO-SUPPLIER-MATERIAL', objCode: 'OBJ-SUP-MAT', name: '供应商供货关系', type: '业务结构与关系', domain: '采购',
      def: '供应商与材料之间的供货关系（含供货工厂、采购范围、价格 / MOQ / 提前期等）。', scene: '一料多供应商 / 单源识别、供应商集中度与断供影响分析。',
      pk: 'sm_code', uid: 'sm_code', version: '1.0', status: '已发布', sources: 'SAP 采购信息记录（EINA/EINE）+ 协同门户（MOCK 演示）',
      deps: ['BO-SUPPLIER', 'BO-MATERIAL'],
      notes: '结构 / 关系类型：保留“供货关系”语义，不能简单化为一对多字段。',
      attrs: [
        A('sm_code', '供货关系编码', '字符', 1, '1.0', '供货关系唯一标识（推荐业务主键）'),
        A('supplier_code', '供应商编码', '引用', 1, '1.0', '供应商'),
        A('material_code', '材料编码', '引用', 1, '1.0', '材料'),
        A('plant_code', '供货工厂', '引用', 0, '1.0', '供货 / 直送工厂'),
        A('price', '价格', '金额', 0, '1.0', '有效价格'),
        A('moq', 'MOQ', '数量', 0, '1.0', '该供货关系的最小起订量'),
        A('lead_time', '提前期', '数量(天)', 0, '1.0', '该供货关系的采购提前期')
      ],
      relations: [R('REL-SM-SUP', '属于供应商', '供应商供货关系', '供应商', '供货关系的供应方'), R('REL-SM-MAT', '供货材料', '供应商供货关系', '材料', '供货关系的材料对象')]
    },
    {
      code: 'BO-MATERIAL-SUBSTITUTE', objCode: 'OBJ-MAT-SUB', name: '材料替代关系', type: '业务结构与关系', domain: '物料',
      def: '材料之间的替代关系（原材料、替代材料、适用条件、替代比例、生效状态与时间范围）。', scene: '替代料切换建议、断供影响缓解、替代认证状态跟踪。',
      pk: 'sub_code', uid: 'sub_code', version: '1.0', status: '已发布', sources: 'SAP 替代料主数据 + 质量认证记录（MOCK 演示）',
      deps: ['BO-MATERIAL'],
      notes: '结构 / 关系类型：必须能表达适用条件、替代比例、生效状态与时间范围。',
      attrs: [
        A('sub_code', '替代关系编码', '字符', 1, '1.0', '替代关系唯一标识（推荐业务主键）'),
        A('material_code', '原材料编码', '引用', 1, '1.0', '被替代材料'),
        A('sub_material_code', '替代材料编码', '引用', 1, '1.0', '替代材料'),
        A('sub_ratio', '替代比例', '比率', 0, '1.0', '替代转换比例（适用时）'),
        A('valid_from', '生效日期', '日期', 0, '1.0', '替代关系生效日期'),
        A('cert_status', '认证状态', '枚举', 1, '1.0', '已认证 / 认证中 / 未认证')
      ],
      relations: [R('REL-SUB-A', '替代材料', '材料替代关系', '材料', '替代关系的原材料与替代材料')]
    },
    /* ---- C. 业务事务对象（4） ---- */
    {
      code: 'BO-PUR-REQ', objCode: 'OBJ-PR', name: '采购申请', type: '业务事务', domain: '采购',
      def: '企业采购需求申请记录（由净需求生成，等待审批与转采购订单）。', scene: '采购需求生成、审批、转订单跟踪；本企业当前尚未接入 PR 数据。',
      pk: 'pr_no', uid: 'pr_no', version: '1.0', status: '已发布', sources: 'SAP 采购申请（EBAN）（本企业未接入）',
      deps: ['BO-MATERIAL', 'BO-PLANT'],
      attrs: [
        A('pr_no', '采购申请号', '字符', 1, '1.0', '采购申请唯一标识（推荐业务主键）'),
        A('pr_item', '行项目', '字符', 1, '1.0', '申请行'),
        A('material_code', '材料编码', '引用', 1, '1.0', '申请材料'),
        A('plant_code', '工厂', '引用', 1, '1.0', '需求工厂'),
        A('qty', '申请数量', '数量', 1, '1.0', '净需求数量'),
        A('delivery_date', '需求交期', '日期', 1, '1.0', '需求交期')
      ],
      relations: [R('REL-PR-MAT', '申请材料', '采购申请', '材料', '采购申请与材料'), R('REL-PR-PO', '转为采购订单', '采购申请', '采购订单', '申请与订单的转换关系')]
    },
    {
      code: 'BO-PUR-ORDER', objCode: 'OBJ-PO', name: '采购订单', type: '业务事务', domain: '采购',
      def: '企业向供应商发出的采购订单（含交期、收货地点与交付路径）。', scene: '采购执行跟踪、交付表现、收货与 OEM 保障计算。',
      pk: 'po_no', uid: 'po_no', version: '1.0', status: '已发布', sources: 'SAP EKKO / EKPO + EKES（MOCK 演示）',
      deps: ['BO-MATERIAL', 'BO-SUPPLIER', 'BO-PLANT'],
      attrs: [
        A('po_no', '采购订单号', '字符', 1, '1.0', '采购订单唯一标识（推荐业务主键）'),
        A('po_item', '行项目', '字符', 1, '1.0', '订单行'),
        A('material_code', '材料编码', '引用', 1, '1.0', '订单材料'),
        A('supplier_code', '供应商编码', '引用', 1, '1.0', '订单供应商'),
        A('qty_price_amt', '数量 / 单价 / 金额', '数量·金额', 1, '1.0', '数量 × 单价 = 金额'),
        A('dates', '承诺交期 / 实际交期', '日期', 0, '1.0', '交付表现口径'),
        A('receiving', '收货地点（含交付路径）', '引用', 1, '1.0', '直送代工厂 / 入中心仓后调拨')
      ],
      relations: [R('REL-PO-MAT', '采购材料', '采购订单', '材料', '订单与材料'), R('REL-PO-SUP', '来自供应商', '采购订单', '供应商', '订单与供应商')]
    },
    {
      code: 'BO-SALES-ORDER', objCode: 'OBJ-SO', name: '销售订单', type: '业务事务', domain: '销售',
      def: '企业接受客户需求形成的销售订单。', scene: '销售订单冲减预测、订单交付跟踪；本企业客户与销售订单数据尚未接入。',
      pk: 'so_no', uid: 'so_no', version: '1.0', status: '已发布', sources: 'SAP 销售订单（VBAK / VBAP）（本企业未接入）',
      deps: ['BO-CUSTOMER', 'BO-SKU'],
      attrs: [
        A('so_no', '销售订单号', '字符', 1, '1.0', '销售订单唯一标识（推荐业务主键）'),
        A('so_item', '行项目', '字符', 1, '1.0', '订单行'),
        A('customer_code', '客户编码', '引用', 1, '1.0', '下单客户'),
        A('sku_code', 'SKU 编码', '引用', 1, '1.0', '订购成品'),
        A('qty', '订购数量', '数量', 1, '1.0', '订单数量'),
        A('delivery_date', '交付日期', '日期', 1, '1.0', '客户交付日期')
      ],
      relations: [R('REL-SO-SKU', '订购 SKU', '销售订单', 'SKU', '订单与 SKU')]
    },
    {
      code: 'BO-PROD-ORDER', objCode: 'OBJ-WO', name: '生产订单', type: '业务事务', domain: '生产',
      def: '企业组织生产形成的业务单据（本企业以 OEM 委外生产为主，生产订单即委外订单）。', scene: '委外全生命周期、齐套与损耗分析、OEM 物料保障判断。',
      pk: 'prod_order_no', uid: 'prod_order_no', version: '1.0', status: '已发布', sources: 'SAP 生产订单 / 委外协同系统（MOCK 演示）',
      deps: ['BO-SKU', 'BO-PLANT', 'BO-MATERIAL'],
      attrs: [
        A('prod_order_no', '生产订单号', '字符', 1, '1.0', '生产订单唯一标识（推荐业务主键）'),
        A('sku_oem', 'SKU / 代工厂', '引用', 1, '1.0', '生产对象与执行主体'),
        A('qty_kitting', '数量 / 齐套率', '数量·比率', 1, '1.0', '订单量与材料齐套情况'),
        A('issue_consume', '已发料 / 生产消耗', '数量', 0, '1.0', '材料发料与实际消耗'),
        A('loss_leftover', '损耗率 / 余料', '比率·数量', 0, '1.0', '生产损耗与余料管理'),
        A('finished_status', '成品入库 / 订单状态', '数量·枚举', 0, '1.0', '成品交付与订单关闭')
      ],
      relations: [R('REL-WO-SKU', '生产 SKU', '生产订单', 'SKU', '订单与 SKU'), R('REL-WO-PLANT', '由工厂执行', '生产订单', '工厂', '订单与代工厂')]
    },
    /* ---- D. 业务计划对象（3） ---- */
    {
      code: 'BO-SALES-PLAN', objCode: 'OBJ-PLAN-SALE', name: '销售计划', type: '业务计划', domain: '销售',
      def: '企业制定的销售需求计划（按产品线与客户维度组织）。', scene: 'PSI 与销售计划分析、计划与订单差异；平台不建计划管理功能，仅作外部输入。',
      pk: 'sales_plan_id', uid: 'sales_plan_id', version: '1.0', status: '维护中', sources: '企业销售计划文件 / 外部输入（MOCK 演示）',
      deps: ['BO-SKU', 'BO-CUSTOMER'],
      attrs: [
        A('sales_plan_id', '计划记录编码', '字符', 1, '1.0', '计划记录唯一标识'),
        A('product_line', '产品线', '枚举', 1, '1.0', '计划组织维度'),
        A('sku_code', 'SKU 编码', '引用', 0, '1.0', '细化的 SKU'),
        A('period', '计划周期', '字符', 1, '1.0', '周 / 月'),
        A('plan_qty', '计划数量', '数量', 1, '1.0', '计划销售数量')
      ],
      relations: [R('REL-SP-SKU', '计划 SKU', '销售计划', 'SKU', '计划与 SKU')]
    },
    {
      code: 'BO-PROD-PLAN', objCode: 'OBJ-PLAN-PROD', name: '生产计划', type: '业务计划', domain: '生产',
      def: '企业制定的生产安排计划（按工厂 / 周期组织）。', scene: '生产与供应计划分析、产能与齐套预判；仅作外部输入。',
      pk: 'prod_plan_id', uid: 'prod_plan_id', version: '1.0', status: '维护中', sources: '企业生产计划文件 / 外部输入（MOCK 演示）',
      deps: ['BO-SKU', 'BO-PLANT'],
      attrs: [
        A('prod_plan_id', '计划记录编码', '字符', 1, '1.0', '计划记录唯一标识'),
        A('plant_code', '工厂', '引用', 1, '1.0', '生产工厂'),
        A('sku_code', 'SKU 编码', '引用', 0, '1.0', '生产的 SKU'),
        A('period', '计划周期', '字符', 1, '1.0', '周 / 月'),
        A('plan_qty', '计划数量', '数量', 1, '1.0', '计划生产数量')
      ],
      relations: [R('REL-PP-PLANT', '在工厂生产', '生产计划', '工厂', '计划与工厂')]
    },
    {
      code: 'BO-PUR-PLAN', objCode: 'OBJ-PLAN-PUR', name: '采购计划', type: '业务计划', domain: '采购',
      def: '企业制定的采购供应计划（按材料 / 工厂 / 交期组织）。', scene: '采购需求与备料计划、供应风险预判；仅作外部输入。',
      pk: 'pur_plan_id', uid: 'pur_plan_id', version: '1.0', status: '维护中', sources: '企业采购计划文件 / 外部输入（MOCK 演示）',
      deps: ['BO-MATERIAL', 'BO-PLANT'],
      attrs: [
        A('pur_plan_id', '计划记录编码', '字符', 1, '1.0', '计划记录唯一标识'),
        A('material_code', '材料编码', '引用', 1, '1.0', '计划材料'),
        A('plant_code', '工厂', '引用', 1, '1.0', '需求工厂'),
        A('period', '计划周期', '字符', 1, '1.0', '周 / 月'),
        A('plan_qty', '计划数量', '数量', 1, '1.0', '计划采购数量')
      ],
      relations: [R('REL-PPUR-MAT', '计划材料', '采购计划', '材料', '计划与材料')]
    }
  ];

  /* ==========================================================================
   * 二、企业已启用对象（tenant_objects）
   *   code = 企业对象编码（沿用既有 OBJ-* 编码，不迁移；tpl = 来源模板）
   *   status 为基准建模状态；若依赖对象未启用，展示时覆盖为「依赖未满足」
   * ========================================================================*/
  var SEED_TENANT = [
    { code: 'OBJ-SKU', tpl: 'BO-SKU', name: 'SKU', group: 'G-PROD', status: '已建模', inst: 21, tplVersion: '1.0', src: '外部产品主数据（MOCK）', updatedAt: '2026-12-10 06:35', quality: '正常', enabledAt: '2026-10-12' },
    { code: 'OBJ-MAT', tpl: 'BO-MATERIAL', name: '材料', group: 'G-PROD', status: '已建模', inst: 50, tplVersion: '1.0', src: 'SAP MARA / MARC（MOCK）', updatedAt: '2026-12-10 06:35', quality: '预警（1 项来源未接入）', enabledAt: '2026-10-12' },
    { code: 'OBJ-BOM', tpl: 'BO-BOM', name: 'BOM', group: 'G-PROD', status: '已建模', inst: 21, tplVersion: '1.0', src: 'SAP BOM + OEM 反馈（MOCK）', updatedAt: '2026-12-09 22:10', quality: '正常', enabledAt: '2026-10-12' },
    { code: 'OBJ-SUP', tpl: 'BO-SUPPLIER', name: '供应商', group: 'G-PUR', status: '已建模', inst: 12, tplVersion: '1.0', src: 'SAP LFA1 / LFM1（MOCK）', updatedAt: '2026-12-10 06:35', quality: '预警（1 条编码映射失败）', enabledAt: '2026-10-12' },
    { code: 'OBJ-SUP-MAT', tpl: 'BO-SUPPLIER-MATERIAL', name: '供应商供货关系', group: 'G-PUR', status: '数据异常', inst: 60, tplVersion: '1.0', src: '采购信息记录 EINA/EINE（MOCK）', updatedAt: '2026-12-08 18:20', quality: '异常（19 条缺供货工厂 / 业务范围）', enabledAt: '2026-10-15' },
    { code: 'OBJ-PO', tpl: 'BO-PUR-ORDER', name: '采购订单', group: 'G-PUR', status: '已建模', inst: 50, tplVersion: '1.0', src: 'SAP EKKO / EKPO / EKES（MOCK）', updatedAt: '2026-12-10 08:05', quality: '正常', enabledAt: '2026-10-12' },
    { code: 'OBJ-PR', tpl: 'BO-PUR-REQ', name: '采购申请', group: 'G-PUR', status: '未映射', inst: 0, tplVersion: '1.0', src: '未配置', updatedAt: '—', quality: '—', enabledAt: '2026-11-28' },
    { code: 'OBJ-WH', tpl: 'BO-WAREHOUSE', name: '仓库', group: 'G-WH', status: '已建模', inst: 2, tplVersion: '1.0', src: 'SAP T001W（按类型筛选，MOCK）', updatedAt: '2026-12-10 06:35', quality: '正常', enabledAt: '2026-10-20' },
    { code: 'OBJ-FAC', tpl: 'BO-PLANT', name: '工厂', group: 'G-PROD-RUN', status: '已建模', inst: 4, tplVersion: '1.0', src: 'SAP T001W / 组织架构（MOCK）', updatedAt: '2026-12-10 06:35', quality: '正常', enabledAt: '2026-10-12' },
    { code: 'OBJ-SO', tpl: 'BO-SALES-ORDER', name: '销售订单', group: 'G-SALES', status: '未映射', inst: 0, tplVersion: '1.0', src: '未配置', updatedAt: '—', quality: '—', enabledAt: '2026-11-28' },
    { code: 'OBJ-LOC', tpl: 'BO-STORAGE-LOC', name: '库存地点', group: '', status: '待建模', inst: 0, tplVersion: '1.0', src: 'SAP MARD（映射已完成，待生成实例）', updatedAt: '2026-12-05 11:30', quality: '—', enabledAt: '2026-12-05' },
    { code: 'OBJ-WO', tpl: 'BO-PROD-ORDER', name: '生产订单', group: '', status: '已建模', inst: 14, tplVersion: '1.0', src: '委外协同系统（MOCK）', updatedAt: '2026-12-09 18:20', quality: '预警（同步滞后）', enabledAt: '2026-10-18' },
    { code: 'OBJ-MAT-SUB', tpl: 'BO-MATERIAL-SUBSTITUTE', name: '材料替代关系', group: '', status: '已建模', inst: 7, tplVersion: '1.0', src: 'SAP 替代料主数据（MOCK）', updatedAt: '2026-12-07 15:40', quality: '预警（4 项替代待认证）', enabledAt: '2026-10-18' }
  ];

  /* ==========================================================================
   * 三、企业自定义分组（object_groups）——只负责组织与展示，不改变对象语义
   * ========================================================================*/
  var SEED_GROUPS = [
    { id: 'G-PROD', name: '产品与物料', desc: '产品、物料与结构关系', icon: '▣', order: 1 },
    { id: 'G-PUR', name: '采购与供应', desc: '供应商、供货关系与采购单据', icon: '◧', order: 2 },
    { id: 'G-WH', name: '仓储与库存', desc: '仓库与库存地点', icon: '▤', order: 3 },
    { id: 'G-PROD-RUN', name: '生产运营', desc: '工厂与生产执行', icon: '◨', order: 4 },
    { id: 'G-SALES', name: '销售业务', desc: '客户、销售订单与销售计划', icon: '◩', order: 5 }
  ];

  /* ==========================================================================
   * 四、企业扩展属性（object_custom_attributes）——独立于平台标准属性
   * ========================================================================*/
  var SEED_CATTRS = {
    'OBJ-MAT': [
      { id: 'CA-MAT-01', code: 'key_material', name: '是否关键物料', type: '布尔', required: false, desc: '企业口径：影响多条产品线 / 单一来源的关键材料标记', status: '启用' },
      { id: 'CA-MAT-02', code: 'risk_grade', name: '企业采购风险等级', type: '枚举', required: false, desc: '企业自定义：低 / 中 / 高 / 极高（不等同于平台供应风险评分）', status: '启用' }
    ],
    'OBJ-SUP': [
      { id: 'CA-SUP-01', code: 'strategic_flag', name: '战略供应商标记', type: '布尔', required: false, desc: '企业口径：纳入战略合作清单', status: '启用' },
      { id: 'CA-SUP-02', code: 'mgmt_grade', name: '供应商内部管理等级', type: '枚举', required: false, desc: '企业自定义：A / B / C（管理分组，非平台评分）', status: '启用' }
    ]
  };

  /* ==========================================================================
   * 五、企业扩展关系（object_custom_relations）
   * ========================================================================*/
  var SEED_CRELS = [
    { id: 'CR-01', source: 'OBJ-MAT', target: 'OBJ-FAC', code: 'REL-MAT-OWNER-PLANT', name: '材料主责工厂', desc: '企业扩展：材料在企业内的主责采购 / 归属工厂', status: '启用' }
  ];

  /* ==========================================================================
   * 六、模板版本变更记录（object_template_changes）
   * ========================================================================*/
  var CHANGES = [
    {
      tpl: 'BO-MATERIAL', from: '1.0', to: '1.1', type: '新增标准属性', at: '2026-12-01',
      items: [
        { kind: '新增', target: '标准属性', code: 'procurement_type', name: '采购类型', note: '枚举，允许企业扩展；用于区分直送 OEM / 入中心仓后调拨' }
      ],
      note: '平台标准模板增强：支持按采购类型区分实物交付路径。企业确认后生效，企业扩展属性不受影响。'
    },
    {
      tpl: 'BO-BOM', from: '1.0', to: '1.1', type: '新增标准属性', at: '2026-12-01',
      items: [
        { kind: '新增', target: '标准属性', code: 'loss_rate', name: '损耗率', note: '比率，可选填；用于 BOM 展开时计入损耗' }
      ],
      note: '平台标准模板增强：BOM 组件支持损耗率。企业确认后生效。'
    }
  ];

  /* ==========================================================================
   * 七、状态与常量
   * ========================================================================*/
  var STATUSES = [
    { key: '未映射', desc: '已启用，但还没有配置数据来源' },
    { key: '映射中', desc: '正在配置数据源和字段映射' },
    { key: '待建模', desc: '数据映射已完成，尚未形成实际对象实例' },
    { key: '已建模', desc: '已经形成实际对象实例' },
    { key: '数据异常', desc: '数据接入或映射出现问题' },
    { key: '依赖未满足', desc: '必需的依赖对象尚未启用或未完成建模' }
  ];
  var TYPES = ['核心业务实体', '业务结构与关系', '业务事务', '业务计划'];
  var DOMAINS = ['产品', '物料', '采购', '供应商', '仓储', '生产', '销售'];

  /* ==========================================================================
   * 八、运行时状态（可持久化）
   * ========================================================================*/
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function nowStr() {
    var d = new Date();
    function p(n) { return ('0' + n).slice(-2); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function today() {
    var d = new Date();
    function p(n) { return ('0' + n).slice(-2); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function tplOf(code) { return TPL.filter(function (t) { return t.code === code; })[0] || null; }
  function seedState() {
    var tenant = {};
    SEED_TENANT.forEach(function (o) { var c = clone(o); c.ext = (SEED_CATTRS[c.code] || []).length > 0; tenant[c.code] = c; });
    return {
      tenant: tenant,
      groups: clone(SEED_GROUPS),
      cattrs: clone(SEED_CATTRS),
      crels: clone(SEED_CRELS),
      applied: {},
      sub: 'std',
      selTpl: 'BO-MATERIAL',
      selObj: 'OBJ-MAT',
      curGroup: '',
      seq: 100
    };
  }
  var S = seedState();
  var history = [];

  function persist() {
    try { LS.setItem(KEY, JSON.stringify({ tenant: S.tenant, groups: S.groups, cattrs: S.cattrs, crels: S.crels, applied: S.applied, seq: S.seq })); } catch (e) { }
  }
  function load() {
    try {
      var raw = LS.getItem(KEY); if (!raw) return false;
      var d = JSON.parse(raw); if (!d || !d.tenant || !d.groups) return false;
      S.tenant = d.tenant; S.groups = d.groups; S.cattrs = d.cattrs || {}; S.crels = d.crels || []; S.applied = d.applied || {}; S.seq = d.seq || 100;
      return true;
    } catch (e) { return false; }
  }
  function restore() {
    try { LS.removeItem(KEY); } catch (e) { }
    S = seedState(); history = [];
  }

  /* ---------------- 查询 ---------------- */
  function templates() { return TPL.slice(); }
  function tenantList() { return Object.keys(S.tenant).map(function (k) { return S.tenant[k]; }); }
  function tenantObj(code) { return S.tenant[code] || null; }
  function isEnabled(tplCode) { var t = tplOf(tplCode); return !!(t && S.tenant[t.objCode]); }
  function enabledCount() { return tenantList().length; }

  function depsMissing(tplCode) {
    var t = tplOf(tplCode); if (!t) return [];
    return (t.deps || []).filter(function (d) { return !isEnabled(d); });
  }
  function objStatus(code) {
    var o = S.tenant[code]; if (!o) return null;
    var miss = depsMissing(o.tpl);
    if (miss.length) return '依赖未满足';
    return o.status;
  }
  function statusCounts() {
    var c = {}; STATUSES.forEach(function (s) { c[s.key] = 0; });
    tenantList().forEach(function (o) { var s = objStatus(o.code); if (s) c[s] = (c[s] || 0) + 1; });
    return c;
  }
  function typeCounts() {
    var c = {}; TYPES.forEach(function (t) { c[t] = 0; });
    TPL.forEach(function (t) { c[t.type] = (c[t.type] || 0) + 1; });
    return c;
  }
  function domainCounts() {
    var c = {}; DOMAINS.forEach(function (d) { c[d] = 0; });
    TPL.forEach(function (t) { c[t.domain] = (c[t.domain] || 0) + 1; });
    return c;
  }
  function stat() {
    var enabled = enabledCount();
    return {
      tplTotal: TPL.length, tplByType: typeCounts(), tplByDomain: domainCounts(),
      enabled: enabled, notEnabled: TPL.length - enabled,
      groups: S.groups.length, ungrouped: tenantList().filter(function (o) { return !o.group || !S.groups.some(function (g) { return g.id === o.group; }); }).length,
      status: statusCounts(), extObjects: tenantList().filter(function (o) { return (S.cattrs[o.code] || []).length > 0; }).length,
      newVersion: tenantList().filter(function (o) { return versionState(o.code).hasNew; }).length
    };
  }

  /* ---------------- 分组 / 属性 / 关系 读写 ---------------- */
  function groups() { return S.groups.slice().sort(function (a, b) { return a.order - b.order; }); }
  function group(id) { return S.groups.filter(function (g) { return g.id === id; })[0] || null; }
  function groupCount(id) { return tenantList().filter(function (o) { return o.group === id; }).length; }
  function groupName(id) { var g = group(id); return g ? g.name : '未分组'; }
  function objectsIn(gid) {
    return tenantList().filter(function (o) { return gid === '' ? (!o.group || !group(o.group)) : o.group === gid; });
  }
  function createGroup(name, desc, icon) {
    name = String(name || '').trim();
    if (!name) return { err: '分组名称不能为空' };
    if (S.groups.some(function (g) { return g.name === name; })) return { err: '已存在同名分组：' + name };
    var g = { id: 'G-U' + (++S.seq), name: name, desc: desc || '', icon: icon || '◇', order: S.groups.length + 1 };
    S.groups.push(g); persist();
    return { ok: g };
  }
  function renameGroup(id, name) {
    var g = group(id); if (!g) return { err: '分组不存在' };
    name = String(name || '').trim(); if (!name) return { err: '分组名称不能为空' };
    if (S.groups.some(function (x) { return x.id !== id && x.name === name; })) return { err: '已存在同名分组：' + name };
    g.name = name; persist(); return { ok: g };
  }
  function removeGroup(id) {
    var g = group(id); if (!g) return { err: '分组不存在' };
    var moved = 0;
    tenantList().forEach(function (o) { if (o.group === id) { o.group = ''; moved++; } });
    S.groups = S.groups.filter(function (x) { return x.id !== id; });
    persist();
    return { ok: true, moved: moved };
  }
  function moveGroup(id, dir) {
    var list = groups(); var i = list.map(function (g) { return g.id; }).indexOf(id); if (i < 0) return { err: '分组不存在' };
    var j = dir === 'up' ? i - 1 : i + 1; if (j < 0 || j >= list.length) return { err: '已在边界' };
    var a = list[i], b = list[j]; var t = a.order; a.order = b.order; b.order = t;
    persist(); return { ok: true, order: groups().map(function (g) { return g.name; }) };
  }
  function moveObject(code, gid) {
    var o = S.tenant[code]; if (!o) return { err: '对象不存在' };
    if (gid !== '' && !group(gid)) return { err: '目标分组不存在' };
    var from = o.group;
    o.group = gid; persist();
    return { ok: true, from: from, to: gid, groupName: groupName(gid) };
  }
  function stdAttrs(code) {
    var o = S.tenant[code]; if (!o) return [];
    var t = tplOf(o.tpl); if (!t) return [];
    var base = parseFloat(o.tplVersion || '1.0');
    return (t.attrs || []).filter(function (a) { return parseFloat(a.ver || '1.0') <= base; });
  }
  function allStdAttrs(code) {
    var o = S.tenant[code]; if (!o) return [];
    var t = tplOf(o.tpl); return t ? (t.attrs || []).slice() : [];
  }
  function customAttrs(code) { return (S.cattrs[code] || []).slice(); }
  function addCustomAttr(code, spec) {
    if (!S.tenant[code]) return { err: '对象未启用' };
    var name = String((spec && spec.name) || '').trim(); if (!name) return { err: '属性名称不能为空' };
    var dup = (S.cattrs[code] || []).some(function (a) { return a.name === name; });
    var stdDup = stdAttrs(code).some(function (a) { return a.name === name; });
    if (dup || stdDup) return { err: '属性已存在（不允许重复创建同一属性）：' + name };
    var a = { id: 'CA-' + code.replace('OBJ-', '') + '-' + (++S.seq), code: (spec.code || ('ext_' + S.seq)), name: name, type: spec.type || '字符', required: !!spec.required, desc: spec.desc || '', status: '启用', custom: true };
    S.cattrs[code] = (S.cattrs[code] || []).concat([a]);
    var o = S.tenant[code]; o.ext = true;
    persist(); return { ok: a };
  }
  function setCustomAttrStatus(code, id, status) {
    var a = (S.cattrs[code] || []).filter(function (x) { return x.id === id; })[0]; if (!a) return { err: '属性不存在' };
    a.status = status; persist(); return { ok: a };
  }
  function stdRels(code) {
    var o = S.tenant[code]; if (!o) return [];
    var t = tplOf(o.tpl); return t ? (t.relations || []).slice() : [];
  }
  function customRels(code) {
    return S.crels.filter(function (r) { return r.source === code || r.target === code; });
  }
  function addCustomRel(spec) {
    var r = { id: 'CR-' + (++S.seq), source: spec.source, target: spec.target, code: spec.code || ('REL-EXT-' + S.seq), name: spec.name, desc: spec.desc || '', status: '启用' };
    S.crels.push(r); persist(); return { ok: r };
  }

  /* ---------------- 模板版本与升级 ---------------- */
  function changes(tplCode) { return CHANGES.filter(function (c) { return c.tpl === tplCode; }); }
  function versionState(code) {
    var o = S.tenant[code]; if (!o) return { hasNew: false };
    var t = tplOf(o.tpl); if (!t) return { hasNew: false };
    var applied = S.applied[o.tpl];
    var cur = applied || o.tplVersion;
    return { hasNew: parseFloat(t.version) > parseFloat(cur), current: cur, latest: t.version, tpl: o.tpl, changes: changes(o.tpl) };
  }
  function upgradeAvailable(code) { return versionState(code).hasNew; }
  function newVersionList() { return tenantList().filter(function (o) { return versionState(o.code).hasNew; }); }
  function applyUpgrade(code, confirm) {
    var o = S.tenant[code]; if (!o) return { err: '对象不存在' };
    var vs = versionState(code); if (!vs.hasNew) return { err: '当前已是最新模板版本' };
    if (!confirm) return { err: '需要用户确认后才能应用模板升级' };
    S.applied[o.tpl] = vs.latest;
    o.tplVersion = vs.latest;
    var attrsKept = (S.cattrs[code] || []).length;
    persist();
    return { ok: true, from: vs.current, to: vs.latest, extKept: attrsKept, added: (vs.changes[0] || {}).items || [] };
  }

  /* ---------------- 启用对象 ---------------- */
  function recommendGroup(t) {
    var byTpl = {};
    SEED_TENANT.forEach(function (o) { if (o.group) byTpl[o.tpl] = o.group; });
    if (byTpl[t.code]) return byTpl[t.code];
    return {
      '核心业务实体': /SKU|材料|BOM/.test(t.name) ? 'G-PROD' : t.domain === '供应商' ? 'G-PUR' : t.domain === '仓储' ? 'G-WH' : t.domain === '生产' ? 'G-PROD-RUN' : t.domain === '销售' ? 'G-SALES' : 'G-PUR',
      '业务结构与关系': t.domain === '采购' ? 'G-PUR' : 'G-PROD',
      '业务事务': t.domain === '采购' ? 'G-PUR' : t.domain === '生产' ? 'G-PROD-RUN' : 'G-SALES',
      '业务计划': t.domain === '采购' ? 'G-PUR' : t.domain === '生产' ? 'G-PROD-RUN' : 'G-SALES'
    }[t.type] || '';
  }
  function enable(tplCode, opts) {
    opts = opts || {};
    var t = tplOf(tplCode); if (!t) return { err: '模板不存在：' + tplCode };
    if (isEnabled(tplCode)) return { err: '该对象已启用，不能重复创建' };
    var miss = depsMissing(tplCode);
    if (miss.length && !opts.withDeps) {
      return { needConfirm: true, deps: miss.map(function (c) { return (tplOf(c) || {}).name || c; }), depCodes: miss };
    }
    if (miss.length && opts.withDeps) {
      miss.forEach(function (c) { if (!isEnabled(c)) { var ct = tplOf(c); if (ct) doEnable(ct, null); } });
    }
    var created = doEnable(t, opts.group);
    persist();
    return { ok: created, depsEnabled: miss.map(function (c) { return (tplOf(c) || {}).name || c; }) };
  }
  function doEnable(t, gid) {
    var g = gid !== undefined && gid !== null ? gid : recommendGroup(t);
    if (g && !group(g)) g = '';
    var o = {
      code: t.objCode, tpl: t.code, name: t.name, group: g, status: '未映射', inst: 0,
      tplVersion: t.version, src: '未配置', updatedAt: '—', quality: '—', enabledAt: today(), ext: false,
      baseline: { version: t.version, at: today(), tplSnapshot: { attrs: (t.attrs || []).length, relations: (t.relations || []).length, deps: (t.deps || []).slice() } }
    };
    S.tenant[o.code] = o;
    return o;
  }

  global.OBJTPL = {
    KEY: KEY,
    templates: templates, tpl: tplOf, types: TYPES.slice(), domains: DOMAINS.slice(), statuses: STATUSES.slice(),
    tenant: tenantList, obj: tenantObj, isEnabled: isEnabled, enabledCount: enabledCount, objStatus: objStatus, statusOf: objStatus, depsMissing: depsMissing,
    stdAttrs: stdAttrs, allStdAttrs: allStdAttrs, customAttrs: customAttrs, addCustomAttr: addCustomAttr, setCustomAttrStatus: setCustomAttrStatus,
    stdRels: stdRels, customRels: customRels, addCustomRel: addCustomRel,
    groups: groups, group: group, groupCount: groupCount, groupName: groupName, objectsIn: objectsIn,
    createGroup: createGroup, renameGroup: renameGroup, removeGroup: removeGroup, moveGroup: moveGroup, moveObject: moveObject,
    changes: changes, versionState: versionState, upgradeAvailable: upgradeAvailable, newVersionList: newVersionList, applyUpgrade: applyUpgrade,
    enable: enable, typeCounts: typeCounts, domainCounts: domainCounts, statusCounts: statusCounts, stat: stat,
    state: function () { return S; }, persist: persist, load: load, restore: restore, now: nowStr
  };
})(typeof window !== 'undefined' ? window : (typeof global !== 'undefined' ? global : this));
