# 行业套件

> 本文为越南语原文（由 `npm run docs` 生成）的译文；模块 ID 和实体标识符保持不变。

**语言：**[Tiếng Việt](../../VERTICALS.md) · [English](../en/VERTICALS.md) · [简体中文](VERTICALS.md) · [Español](../es/VERTICALS.md) · [日本語](../ja/VERTICALS.md) · [Français](../fr/VERTICALS.md) · [文档索引](../README.md)

每个行业套件都是一组**配置**（模块、术语、扩展字段、角色、KPI 和初始仪表板），不会复制源代码。创建带有 `vertical` 的租户时，系统会自动应用整套配置，并根据已配置的业务实体创建行业仪表板。

**22 个行业：**

## 农业・水产养殖 (`agriculture`)
农场、合作社、农产品加工和溯源。

- **模块（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `agriculture`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `einvoice`, `expense`, `logistics`, `payroll`, `recruitment`
- **术语：** `master-data.party` = 采购方/销售方；`master-data.product` = 农产品/农业物资
- **扩展字段：** `master-data.product`: vietgap_code, origin
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、农场经理、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、采购审批经理、采购员、招聘专员、退货审批经理、退货处理员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, agriculture.farm
- **仪表板汇总实体：** agriculture.crop_cycle, agriculture.harvest, agriculture.farm, inventory.stock_level, purchasing.purchase_order
- **行业仪表板：** 农业总览；统计 `agriculture.crop_cycle` 数量并按状态分布
- **已配置 KPI：** 生长中的种植周期；已收获的折算产量；失败的种植季

## 汽车・摩托车 (`automotive`)
汽车经销商、展厅、维修厂和服务中心。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `auto-service`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `recruitment`
- **术语：** `auto-service.vehicle` = 车辆；`master-data.party` = 车主；`master-data.product` = 零件/服务
- **扩展字段：** `master-data.product`: oem_code, compatible_models
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、技术人员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、采购审批经理、采购员、招聘专员、服务顾问
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, auto-service.vehicle
- **仪表板汇总实体：** auto-service.repair_order, auto-service.vehicle, booking.booking, inventory.stock_level, accounting.invoice
- **行业仪表板：** 维修厂总览；统计 `auto-service.repair_order` 数量并按状态分布
- **已配置 KPI：** 处理中维修工单；已交车维修工单收入；已交车维修工单平均价值

## 美容・水疗・健身 (`beauty-wellness`)
水疗、美容沙龙、美容护理、健身房、瑜伽馆和体育中心。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`, `subscription`
- **术语：** `booking.resource` = 技师/房间；`master-data.party` = 客户/会员；`master-data.product` = 服务/产品；`subscription.plan` = 会员套餐
- **扩展字段：** `master-data.party`: skin_type, health_note, birthday
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、前台接待、招聘专员、技师
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, booking.service, booking.resource
- **仪表板汇总实体：** booking.booking, subscription.subscription, pos.pos_order, loyalty.member, marketing.campaign
- **行业仪表板：** 护理与健康总览；统计 `booking.booking` 数量并按状态分布
- **已配置 KPI：** 预约未到次数；已完成预约金额；活跃会员

## 建筑・室内装修 (`construction`)
承包商、施工、设计与室内装修企业。

- **模块（20）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `project`, `quality`, `purchasing`, `construction`, `contract`, `document`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `payroll`, `recruitment`
- **术语：** `master-data.party` = 项目业主/客户；`master-data.product` = 建筑材料；`project.project` = 工程项目
- **扩展字段：** `master-data.product`: norm_code, brand
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、预算员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、维护经理、维护技术员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、采购审批经理、采购员、项目经理、招聘专员、施工现场指挥
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, project.project, construction.site
- **仪表板汇总实体：** construction.site, construction.boq, construction.progress_claim, project.project, purchasing.purchase_order
- **行业仪表板：** 施工现场总览；统计 `project.project` 数量并按状态分布
- **已配置 KPI：** 施工中的项目；施工中项目预算；已完成项目

## 电子商务 (`ecommerce`)
网店、D2C 品牌和电商平台卖家。

- **模块（21）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `helpdesk`, `logistics`, `loyalty`, `marketing`, `payments`, `payroll`, `recruitment`
- **术语：** `ecommerce.web_order` = 网店订单；`master-data.party` = 客户；`master-data.product` = 产品
- **扩展字段：** `master-data.product`: seo_title, weight_g, marketplace_sku
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、客户服务、费用审批与付款经理、付款申请专员、包装与配送员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、网店订单运营、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、采购审批经理、采购员、招聘专员、退货审批经理、退货处理员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, ecommerce.storefront
- **仪表板汇总实体：** ecommerce.web_order, sales.sales_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **行业仪表板：** 电商总览；统计 `ecommerce.web_order` 数量并按状态分布
- **已配置 KPI：** 已下单的网店订单；已下单网店订单销售额；已下单网店订单平均金额；已取消网店订单

## 教育・培训 (`education`)
民办学校、语言中心、技能培训中心和企业培训。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `document`, `einvoice`, `expense`, `lms`, `marketing`, `payroll`, `recruitment`, `school`
- **术语：** `crm.deal` = 招生档案；`crm.lead` = 潜在学员；`master-data.party` = 家长/学员；`master-data.product` = 课程/服务
- **扩展字段：** `master-data.party`: school_year, learning_goal
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、招生专员、银行对账专员、学费收款员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员、教师
- **仪表板初始化实体：** master-data.party, school.student
- **仪表板汇总实体：** school.student, school.class_enrollment, school.class_session, school.fee, lms.course, accounting.invoice
- **行业仪表板：** 招生与教学总览；统计 `school.class_enrollment` 数量并按状态分布
- **已配置 KPI：** 已开具但未收取的学费；已收学费；进行中的班级报名

## 活动・媒体 (`events-media`)
活动与会议主办方、剧院/音乐厅和媒体代理机构。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `project`, `contract`, `sales`, `crm`, `einvoice`, `events`, `expense`, `marketing`, `payroll`, `recruitment`
- **术语：** `events.ticket` = 门票；`master-data.party` = 嘉宾/客户；`master-data.product` = 服务套餐
- **扩展字段：** `master-data.party`: company, vip_level
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、售票员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、活动制作人员、招聘专员
- **仪表板初始化实体：** master-data.party, events.event
- **仪表板汇总实体：** events.event, events.ticket, crm.deal, project.project, accounting.invoice
- **行业仪表板：** 活动总览；统计 `events.ticket` 数量并按状态分布
- **已配置 KPI：** 已售且待检票的门票；已检票门票；已售门票平均票价

## 金融・保险 (`finance`)
消费金融公司、小额信贷机构和保险代理机构。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `insurance`, `lending`, `workflow-approval`, `payroll`, `recruitment`
- **术语：** `crm.deal` = 贷款/保险档案；`master-data.party` = 借款客户/投保人；`master-data.product` = 金融产品
- **扩展字段：** `master-data.party`: national_id, monthly_income, credit_score
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、放款/付款专员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、保险顾问、信贷/催收专员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员、信贷审查员
- **仪表板初始化实体：** master-data.party, lending.loan
- **仪表板汇总实体：** lending.loan, insurance.policy, insurance.claim, accounting.invoice, accounting.payment
- **行业仪表板：** 信贷与保险总览；统计 `lending.loan` 数量并按状态分布
- **已配置 KPI：** 不良贷款数量；处于不良状态贷款的本金总额；已放款贷款

## 餐饮・咖啡馆（F&B） (`fnb`)
餐厅、咖啡馆、饮品连锁和中央厨房。

- **模块（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **术语：** `master-data.party` = 顾客；`master-data.product` = 菜品/原料；`restaurant.table_order` = 餐桌订单
- **扩展字段：** `master-data.product`: allergens, prep_time_min
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、收银员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、厨房人员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、采购审批经理、采购员、招聘专员、服务员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, restaurant.table, restaurant.menu_item
- **仪表板汇总实体：** restaurant.table_order, restaurant.kitchen_ticket, pos.pos_order, inventory.stock_level, purchasing.purchase_order
- **行业仪表板：** 餐厅总览；统计 `restaurant.table_order` 数量并按状态分布
- **已配置 KPI：** 已完成餐桌订单收入；已完成餐桌订单平均金额；正在服务的餐桌订单

## 医疗・诊所 (`healthcare`)
综合/专科诊所、牙科、美容医疗和检验机构。

- **模块（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `clinic`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **术语：** `master-data.branch` = 诊疗网点；`master-data.party` = 患者；`master-data.product` = 药品/医疗服务
- **扩展字段：** `master-data.party`: national_id, emergency_contact; `master-data.product`: active_ingredient, requires_prescription
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、医生、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、药剂师、前台接待、招聘专员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, clinic.patient
- **仪表板汇总实体：** clinic.encounter, clinic.prescription, booking.booking, inventory.stock_level, accounting.invoice
- **行业仪表板：** 诊所总览；统计 `clinic.encounter` 数量并按状态分布
- **已配置 KPI：** 已完成诊疗费用；已完成就诊次数；每次已完成就诊的平均费用

## 上门服务・维修 (`home-services`)
空调制冷、维修、清洁、保养及客户上门安装服务。

- **模块（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `loyalty`, `payroll`, `recruitment`
- **术语：** `field-service.work_order` = 工作工单；`master-data.party` = 客户；`master-data.product` = 物料/服务
- **扩展字段：** `master-data.party`: service_address, access_note
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、调度员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员、技术人员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, booking.service
- **仪表板汇总实体：** field-service.work_order, booking.booking, helpdesk.ticket, inventory.stock_level, accounting.invoice
- **行业仪表板：** 上门服务总览；统计 `field-service.work_order` 数量并按状态分布
- **已配置 KPI：** 已完成服务工单金额；已完成服务工单平均金额；已派工服务工单

## 酒店・住宿旅游 (`hospitality`)
酒店、度假村、民宿和旅馆。

- **模块（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `einvoice`, `expense`, `hotel`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **术语：** `master-data.branch` = 住宿网点；`master-data.party` = 住客；`master-data.product` = 服务/物资
- **扩展字段：** `master-data.party`: passport_no, nationality
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、前台接待、招聘经理、客房服务员、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, hotel.room_type, hotel.room
- **仪表板汇总实体：** hotel.reservation, hotel.room, restaurant.table_order, pos.pos_order, accounting.invoice
- **行业仪表板：** 酒店总览；统计 `hotel.reservation` 数量并按状态分布
- **已配置 KPI：** 已退房预订收入；已退房预订平均每晚房价；在住宾客

## 运输・物流 (`logistics`)
运输、货运、仓储和快递公司。

- **模块（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `maintenance`, `payroll`, `recruitment`
- **术语：** `logistics.shipment` = 运单；`master-data.party` = 货主；`master-data.product` = 运输服务
- **扩展字段：** `master-data.party`: contract_rate_tier
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、调度员、司机、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、维护经理、维护技术员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员、退货审批经理、退货处理员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, logistics.vehicle
- **仪表板汇总实体：** logistics.shipment, logistics.route, inventory.stock_move, sales.sales_order, accounting.invoice
- **行业仪表板：** 运输配送总览；统计 `logistics.shipment` 数量并按状态分布
- **已配置 KPI：** 已送达运单；配送失败运单；调度中的运单

## 制造业 (`manufacturing`)
工厂、车间、加工和装配企业。

- **模块（19）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `manufacturing`, `payroll`, `recruitment`
- **术语：** `master-data.party` = 客户；`master-data.product` = 物料/成品
- **扩展字段：** `master-data.product`: drawing_no, spec, shelf_life_days
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、维护经理、维护技术员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、生产计划员、采购审批经理、采购员、质量检验员（QC）、有条件接收审批员、招聘专员、退货审批经理、退货处理员、维护工程师
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse, manufacturing.bom
- **仪表板汇总实体：** manufacturing.production_order, manufacturing.rework_order, quality.inspection, inventory.stock_level, purchasing.purchase_order
- **行业仪表板：** 生产总览；统计 `manufacturing.production_order` 数量并按状态分布
- **已配置 KPI：** 已完成生产订单；已完成订单合格产量；已完成订单废品产量

## 非营利组织・政府机构 (`ngo-government`)
非政府组织、慈善基金会、协会和公共行政机构。

- **模块（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `communication`, `bi`, `budget`, `case-management`, `charity`, `project`, `document`, `einvoice`, `expense`, `workflow-approval`, `payroll`, `recruitment`
- **术语：** `case-management.case` = 案件档案；`charity.beneficiary` = 受益人；`master-data.party` = 资助方/相关对象；`master-data.product` = 项目类别
- **扩展字段：** `master-data.party`: national_id, ward
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、财务专员、招聘经理、人力资源经理、人事专员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、项目专员、招聘专员
- **仪表板初始化实体：** master-data.party, charity.program
- **仪表板汇总实体：** charity.program, charity.donation, charity.disbursement, case-management.case, budget.budget
- **行业仪表板：** 项目总览；统计 `charity.disbursement` 数量并按状态分布
- **已配置 KPI：** 已支付拨款金额；已支付拨款笔数；已支付拨款平均金额

## 药店 (`pharmacy`)
药店、连锁药房和医疗器械零售商。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `pharmacy`, `recruitment`
- **术语：** `master-data.party` = 客户；`master-data.product` = 药品/医疗物资
- **扩展字段：** `master-data.product`: active_ingredient, registration_no, requires_prescription, storage_condition
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、药剂师、采购审批经理、采购员、招聘专员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse
- **仪表板汇总实体：** pharmacy.prescription, pos.pos_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **行业仪表板：** 药房总览；统计 `pharmacy.prescription` 数量并按状态分布
- **已配置 KPI：** 已配发处方；部分配发处方；待配发处方

## 专业服务 (`professional-services`)
法律、会计与审计、咨询、代理机构和建筑设计。

- **模块（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `case-management`, `project`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **术语：** `case-management.case` = 案件/档案；`master-data.party` = 委托人/客户；`master-data.product` = 服务
- **扩展字段：** `master-data.party`: industry, engagement_partner
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、专业顾问、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、合伙人/团队负责人、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员
- **仪表板初始化实体：** master-data.party, case-management.case
- **仪表板汇总实体：** case-management.case, case-management.time_entry, project.project, crm.deal, accounting.invoice
- **行业仪表板：** 专业服务总览；统计 `case-management.time_entry` 数量并按状态分布
- **已配置 KPI：** 未开票工时金额；未开票工时；已开票工时收入

## 房地产 (`real-estate`)
房地产经纪机构、开发商和租赁管理公司。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `marketing`, `payroll`, `real-estate`, `recruitment`
- **术语：** `crm.deal` = 交易；`crm.lead` = 意向客户；`master-data.party` = 客户/房东；`master-data.product` = 服务
- **扩展字段：** `master-data.party`: budget_range, preferred_area
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、房地产经纪、银行对账专员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、租赁管理者、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员
- **仪表板初始化实体：** master-data.party, real-estate.property
- **仪表板汇总实体：** real-estate.property, real-estate.reservation, real-estate.lease, real-estate.rent_cycle, accounting.invoice
- **行业仪表板：** 房地产总览；统计 `real-estate.lease` 数量并按状态分布
- **已配置 KPI：** 生效中的租赁合同；挂牌出售房产；已售房产

## 零售 (`retail`)
商店、零售连锁、便利超市、服装和家电卖场。

- **模块（19）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`
- **术语：** `master-data.branch` = 门店；`master-data.party` = 客户；`master-data.product` = 商品
- **扩展字段：** `master-data.product`: brand, barcode, size, color
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、收银员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、采购审批经理、采购员、招聘专员、退货审批经理、退货处理员、仓库管理员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse
- **仪表板汇总实体：** pos.pos_order, sales.sales_order, inventory.stock_level, ecommerce.web_order, crm.deal, accounting.invoice
- **行业仪表板：** 零售总览；统计 `pos.pos_order` 数量并按状态分布
- **已配置 KPI：** 已完成 POS 销售额；已完成 POS 订单平均金额；已退款 POS 订单

## 科技・SaaS (`saas-technology`)
软件公司、IT 服务商和数字产品初创企业。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `project`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `marketing`, `payments`, `payroll`, `recruitment`, `subscription`
- **术语：** `master-data.party` = 客户；`master-data.product` = 套餐/附加组件；`subscription.subscription` = 订阅
- **扩展字段：** `master-data.party`: plan_tier, mrr, tech_contact
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、客户成功专员、工程师、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员
- **仪表板初始化实体：** master-data.party, subscription.plan
- **仪表板汇总实体：** subscription.subscription, helpdesk.ticket, payments.payment_txn, project.project, accounting.invoice
- **行业仪表板：** SaaS 总览；统计 `subscription.subscription` 数量并按状态分布
- **已配置 KPI：** 活跃订阅；暂停订阅；已取消订阅

## 电信・电力・供水・ISP (`utilities-isp`)
互联网、电视、自来水、电力和公用事业服务商。

- **模块（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `payroll`, `recruitment`, `subscription`, `utilities`
- **术语：** `master-data.party` = 订户；`master-data.product` = 套餐/服务；`subscription.subscription` = 订阅
- **扩展字段：** `master-data.party`: service_address, zone
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、抄表员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、招聘专员、客户支持、公用事业账单开具与收款员
- **仪表板初始化实体：** master-data.party, utilities.meter
- **仪表板汇总实体：** utilities.meter, utilities.utility_bill, utilities.meter_reading, field-service.work_order, accounting.invoice
- **行业仪表板：** 公用事业总览；统计 `utilities.utility_bill` 数量并按状态分布
- **已配置 KPI：** 已开具但未收款的公用事业账单；已收取的服务费；待收款公用事业账单

## 批发・分销 (`wholesale`)
分销商、代理商、批发商和快速消费品（FMCG）企业。

- **模块（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `workflow-approval`, `payroll`, `recruitment`
- **术语：** `master-data.party` = 客户/经销商；`master-data.product` = 商品
- **扩展字段：** `master-data.party`: credit_limit, payment_term_days, sales_region
- **专属角色：** 会计结账主管、收付款审批会计、收支调整专员、银行对账专员、配送调度员、费用审批与付款经理、付款申请专员、招聘经理、人力资源经理、人事专员、库存盘点审批经理、仓库盘点员、薪资审批与发放经理、薪资专员、薪酬与缴款政策经理、采购审批经理、采购员、招聘专员、销售负责人、退货审批经理、退货处理员
- **仪表板初始化实体：** master-data.party, master-data.product, inventory.warehouse
- **仪表板汇总实体：** crm.deal, sales.sales_order, purchasing.purchase_order, logistics.shipment, inventory.stock_level
- **行业仪表板：** 批发总览；统计 `sales.sales_order` 数量并按状态分布
- **已配置 KPI：** 已交付批发订单；已交付批发订单销售额；已交付批发订单平均金额
