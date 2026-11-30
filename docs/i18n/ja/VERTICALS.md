# 業種パッケージ

> 本文は `npm run docs` で生成されるベトナム語原文の翻訳です。モジュール ID とエンティティ識別子は変更していません。

**言語：** [Tiếng Việt](../../VERTICALS.md) · [English](../en/VERTICALS.md) · [简体中文](../zh-CN/VERTICALS.md) · [Español](../es/VERTICALS.md) · [日本語](VERTICALS.md) · [Français](../fr/VERTICALS.md) · [ドキュメント索引](../README.md)

各業種パッケージは、モジュール、用語、拡張フィールド、役割、KPI、初期ダッシュボードをまとめた**設定**であり、ソースコードを複製するものではありません。`vertical` を指定してテナントを作成すると、パッケージ全体が自動で適用され、設定済みの業務エンティティから業種別ダッシュボードが作成されます。

**全22業種：**

## 農業・水産業 (`agriculture`)
農場、協同組合、農産物加工、トレーサビリティ。

- **モジュール（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `agriculture`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `einvoice`, `expense`, `logistics`, `payroll`, `recruitment`
- **用語：** `master-data.party` = 仕入先・販売先；`master-data.product` = 農産物・農業資材
- **拡張フィールド：** `master-data.product`: vietgap_code, origin
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、農場管理者、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、購買承認管理者、購買担当者、採用担当者、返品承認管理者、返品処理担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, agriculture.farm
- **ダッシュボード集計エンティティ：** agriculture.crop_cycle, agriculture.harvest, agriculture.farm, inventory.stock_level, purchasing.purchase_order
- **業種ダッシュボード：** 農業概要；`agriculture.crop_cycle` の件数とステータス別内訳
- **設定済み KPI：** 生育中の作付けサイクル；収穫済み換算生産量；不作となった作期

## 自動車・オートバイ (`automotive`)
販売店、ショールーム、整備工場、サービスセンター。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `auto-service`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `recruitment`
- **用語：** `auto-service.vehicle` = 車両；`master-data.party` = 車両オーナー；`master-data.product` = 部品・サービス
- **拡張フィールド：** `master-data.product`: oem_code, compatible_models
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、技術者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、購買承認管理者、購買担当者、採用担当者、サービスアドバイザー
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, auto-service.vehicle
- **ダッシュボード集計エンティティ：** auto-service.repair_order, auto-service.vehicle, booking.booking, inventory.stock_level, accounting.invoice
- **業種ダッシュボード：** 整備工場概要；`auto-service.repair_order` の件数とステータス別内訳
- **設定済み KPI：** 作業中の修理オーダー；納車済み修理オーダーの売上；納車済み修理オーダーの平均額

## 美容・スパ・ジム (`beauty-wellness`)
スパ、サロン、美容施術、ジム、ヨガ、スポーツセンター。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`, `subscription`
- **用語：** `booking.resource` = 施術者・部屋；`master-data.party` = 顧客・会員；`master-data.product` = サービス・商品；`subscription.plan` = 会員プラン
- **拡張フィールド：** `master-data.party`: skin_type, health_note, birthday
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、受付、採用担当者、施術者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, booking.service, booking.resource
- **ダッシュボード集計エンティティ：** booking.booking, subscription.subscription, pos.pos_order, loyalty.member, marketing.campaign
- **業種ダッシュボード：** ビューティー・ウェルネス概要；`booking.booking` の件数とステータス別内訳
- **設定済み KPI：** 無断キャンセル予約数；完了した予約の金額；有効会員数

## 建設・内装 (`construction`)
建設業者、施工会社、設計・内装会社。

- **モジュール（20）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `project`, `quality`, `purchasing`, `construction`, `contract`, `document`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `payroll`, `recruitment`
- **用語：** `master-data.party` = 発注者・顧客；`master-data.product` = 建設資材；`project.project` = 建設プロジェクト
- **拡張フィールド：** `master-data.product`: norm_code, brand
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、積算担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、保全管理者、保全技術者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、購買承認管理者、購買担当者、プロジェクト管理者、採用担当者、現場監督
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, project.project, construction.site
- **ダッシュボード集計エンティティ：** construction.site, construction.boq, construction.progress_claim, project.project, purchasing.purchase_order
- **業種ダッシュボード：** 現場概要；`project.project` の件数とステータス別内訳
- **設定済み KPI：** 施工中のプロジェクト；施工中プロジェクトの予算；完了したプロジェクト

## Eコマース (`ecommerce`)
オンラインショップ、D2Cブランド、マーケットプレイス出店者。

- **モジュール（21）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `helpdesk`, `logistics`, `loyalty`, `marketing`, `payments`, `payroll`, `recruitment`
- **用語：** `ecommerce.web_order` = オンライン注文；`master-data.party` = 顧客；`master-data.product` = 商品
- **拡張フィールド：** `master-data.product`: seo_title, weight_g, marketplace_sku
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、カスタマーサポート、経費承認・支払管理者、支払申請担当、梱包・配送担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、オンライン注文運用担当、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、購買承認管理者、購買担当者、採用担当者、返品承認管理者、返品処理担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, ecommerce.storefront
- **ダッシュボード集計エンティティ：** ecommerce.web_order, sales.sales_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **業種ダッシュボード：** Eコマース概要；`ecommerce.web_order` の件数とステータス別内訳
- **設定済み KPI：** 受注済みオンライン注文数；受注済みオンライン注文の売上；受注済みオンライン注文の平均額；キャンセル済みオンライン注文数

## 教育・研修 (`education`)
私立学校、語学スクール、スキル研修センター、企業研修。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `document`, `einvoice`, `expense`, `lms`, `marketing`, `payroll`, `recruitment`, `school`
- **用語：** `crm.deal` = 入学相談案件；`crm.lead` = 入学見込み者；`master-data.party` = 保護者・受講生；`master-data.product` = コース・サービス
- **拡張フィールド：** `master-data.party`: school_year, learning_goal
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、入学募集担当、銀行照合担当、授業料徴収担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者、教員
- **ダッシュボード初期設定エンティティ：** master-data.party, school.student
- **ダッシュボード集計エンティティ：** school.student, school.class_enrollment, school.class_session, school.fee, lms.course, accounting.invoice
- **業種ダッシュボード：** 入学募集・教育概要；`school.class_enrollment` の件数とステータス別内訳
- **設定済み KPI：** 請求済み未収授業料；回収済み授業料；開講中クラスの受講登録数

## イベント・メディア (`events-media`)
イベント・会議主催者、劇場・音楽ホール、メディア代理店。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `project`, `contract`, `sales`, `crm`, `einvoice`, `events`, `expense`, `marketing`, `payroll`, `recruitment`
- **用語：** `events.ticket` = チケット；`master-data.party` = 招待客・顧客；`master-data.product` = サービスパッケージ
- **拡張フィールド：** `master-data.party`: company, vip_level
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、チケット販売担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、イベント制作担当者、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, events.event
- **ダッシュボード集計エンティティ：** events.event, events.ticket, crm.deal, project.project, accounting.invoice
- **業種ダッシュボード：** イベント概要；`events.ticket` の件数とステータス別内訳
- **設定済み KPI：** 販売済み・入場待ちチケット数；入場済みチケット数；販売済みチケットの平均価格

## 金融・保険 (`finance`)
消費者金融会社、マイクロファイナンス、保険代理店。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `insurance`, `lending`, `workflow-approval`, `payroll`, `recruitment`
- **用語：** `crm.deal` = 融資・保険案件；`master-data.party` = 借入人・保険契約者；`master-data.product` = 金融商品
- **拡張フィールド：** `master-data.party`: national_id, monthly_income, credit_score
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、融資実行・支払担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、保険コンサルタント、融資・債権回収担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者、与信審査担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, lending.loan
- **ダッシュボード集計エンティティ：** lending.loan, insurance.policy, insurance.claim, accounting.invoice, accounting.payment
- **業種ダッシュボード：** 融資・保険概要；`lending.loan` の件数とステータス別内訳
- **設定済み KPI：** 不良債権中の融資件数；不良債権中の融資元本合計；融資実行済み件数

## 飲食店・カフェ（F&B） (`fnb`)
レストラン、カフェ、ドリンクチェーン、セントラルキッチン。

- **モジュール（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **用語：** `master-data.party` = 来店客；`master-data.product` = 料理・食材；`restaurant.table_order` = テーブル注文
- **拡張フィールド：** `master-data.product`: allergens, prep_time_min
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、レジ担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、調理担当、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、購買承認管理者、購買担当者、採用担当者、ホール担当
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, restaurant.table, restaurant.menu_item
- **ダッシュボード集計エンティティ：** restaurant.table_order, restaurant.kitchen_ticket, pos.pos_order, inventory.stock_level, purchasing.purchase_order
- **業種ダッシュボード：** レストラン概要；`restaurant.table_order` の件数とステータス別内訳
- **設定済み KPI：** 完了したテーブル注文の売上；完了したテーブル注文の平均額；提供中のテーブル注文数

## 医療・クリニック (`healthcare`)
総合・専門クリニック、歯科、美容医療、検査機関。

- **モジュール（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `clinic`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **用語：** `master-data.branch` = 診療拠点；`master-data.party` = 患者；`master-data.product` = 医薬品・医療サービス
- **拡張フィールド：** `master-data.party`: national_id, emergency_contact; `master-data.product`: active_ingredient, requires_prescription
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、医師、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、薬剤師、受付、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, clinic.patient
- **ダッシュボード集計エンティティ：** clinic.encounter, clinic.prescription, booking.booking, inventory.stock_level, accounting.invoice
- **業種ダッシュボード：** クリニック概要；`clinic.encounter` の件数とステータス別内訳
- **設定済み KPI：** 診療完了分の診療費；完了した診療件数；完了診療1件あたりの平均費用

## 訪問サービス・修理 (`home-services`)
空調修理、修理、清掃、保守、顧客宅での設置サービス。

- **モジュール（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `loyalty`, `payroll`, `recruitment`
- **用語：** `field-service.work_order` = 作業指示；`master-data.party` = 顧客；`master-data.product` = 資材・サービス
- **拡張フィールド：** `master-data.party`: service_address, access_note
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、配車・調整担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者、技術者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, booking.service
- **ダッシュボード集計エンティティ：** field-service.work_order, booking.booking, helpdesk.ticket, inventory.stock_level, accounting.invoice
- **業種ダッシュボード：** フィールドサービス概要；`field-service.work_order` の件数とステータス別内訳
- **設定済み KPI：** 完了したサービス作業指示の金額；完了したサービスチケットの平均額；割当済みサービスチケット数

## ホテル・宿泊業 (`hospitality`)
ホテル、リゾート、民宿、旅館。

- **モジュール（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `einvoice`, `expense`, `hotel`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **用語：** `master-data.branch` = 宿泊施設；`master-data.party` = 宿泊客；`master-data.product` = サービス・備品
- **拡張フィールド：** `master-data.party`: passport_no, nationality
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、受付、採用管理者、客室清掃担当、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, hotel.room_type, hotel.room
- **ダッシュボード集計エンティティ：** hotel.reservation, hotel.room, restaurant.table_order, pos.pos_order, accounting.invoice
- **業種ダッシュボード：** ホテル概要；`hotel.reservation` の件数とステータス別内訳
- **設定済み KPI：** チェックアウト済み予約の売上；チェックアウト済み予約の平均宿泊単価；滞在中の宿泊客数

## 運輸・物流 (`logistics`)
運送、貨物輸送、倉庫、宅配会社。

- **モジュール（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `maintenance`, `payroll`, `recruitment`
- **用語：** `logistics.shipment` = 運送状；`master-data.party` = 荷主；`master-data.product` = 輸送サービス
- **拡張フィールド：** `master-data.party`: contract_rate_tier
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、運行管理者、運転手、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、保全管理者、保全技術者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者、返品承認管理者、返品処理担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, logistics.vehicle
- **ダッシュボード集計エンティティ：** logistics.shipment, logistics.route, inventory.stock_move, sales.sales_order, accounting.invoice
- **業種ダッシュボード：** 配送概要；`logistics.shipment` の件数とステータス別内訳
- **設定済み KPI：** 配達済み運送状数；配達失敗の運送状数；配車中の運送状数

## 製造業 (`manufacturing`)
工場、製造現場、加工、組立。

- **モジュール（19）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `manufacturing`, `payroll`, `recruitment`
- **用語：** `master-data.party` = 顧客；`master-data.product` = 資材・完成品
- **拡張フィールド：** `master-data.product`: drawing_no, spec, shelf_life_days
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、保全管理者、保全技術者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、生産計画担当、購買承認管理者、購買担当者、品質管理担当（QC）、条件付き受入承認者、採用担当者、返品承認管理者、返品処理担当者、保全エンジニア
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse, manufacturing.bom
- **ダッシュボード集計エンティティ：** manufacturing.production_order, manufacturing.rework_order, quality.inspection, inventory.stock_level, purchasing.purchase_order
- **業種ダッシュボード：** 製造概要；`manufacturing.production_order` の件数とステータス別内訳
- **設定済み KPI：** 完了した製造オーダー数；完了オーダーの良品生産数；完了オーダーの不良品数

## 非営利団体・公共機関 (`ngo-government`)
NGO、慈善基金、協会、行政機関。

- **モジュール（16）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `communication`, `bi`, `budget`, `case-management`, `charity`, `project`, `document`, `einvoice`, `expense`, `workflow-approval`, `payroll`, `recruitment`
- **用語：** `case-management.case` = ケース；`charity.beneficiary` = 受益者；`master-data.party` = 資金提供者・対象者；`master-data.product` = 項目
- **拡張フィールド：** `master-data.party`: national_id, ward
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、財務担当者、採用管理者、人事管理者、人事担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、プログラム担当者、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, charity.program
- **ダッシュボード集計エンティティ：** charity.program, charity.donation, charity.disbursement, case-management.case, budget.budget
- **業種ダッシュボード：** プログラム概要；`charity.disbursement` の件数とステータス別内訳
- **設定済み KPI：** 支払済み助成金額；支払済み助成件数；支払済み助成の平均額

## 薬局 (`pharmacy`)
薬局チェーン、薬局、医療機器販売。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `pharmacy`, `recruitment`
- **用語：** `master-data.party` = 顧客；`master-data.product` = 医薬品・医療資材
- **拡張フィールド：** `master-data.product`: active_ingredient, registration_no, requires_prescription, storage_condition
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、薬剤師、購買承認管理者、購買担当者、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse
- **ダッシュボード集計エンティティ：** pharmacy.prescription, pos.pos_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **業種ダッシュボード：** 薬局概要；`pharmacy.prescription` の件数とステータス別内訳
- **設定済み KPI：** 調剤済み処方箋数；一部調剤済み処方箋数；調剤待ち処方箋数

## プロフェッショナルサービス (`professional-services`)
法律、会計・監査、コンサルティング、代理店、建築設計。

- **モジュール（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `case-management`, `project`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **用語：** `case-management.case` = 案件・ケース；`master-data.party` = 依頼人・顧客；`master-data.product` = サービス
- **拡張フィールド：** `master-data.party`: industry, engagement_partner
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、専門担当者、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、パートナー・チームリーダー、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, case-management.case
- **ダッシュボード集計エンティティ：** case-management.case, case-management.time_entry, project.project, crm.deal, accounting.invoice
- **業種ダッシュボード：** プロフェッショナルサービス概要；`case-management.time_entry` の件数とステータス別内訳
- **設定済み KPI：** 未請求工数の金額；未請求工数；請求済み工数の売上

## 不動産 (`real-estate`)
不動産仲介、デベロッパー、賃貸管理。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `marketing`, `payroll`, `real-estate`, `recruitment`
- **用語：** `crm.deal` = 取引；`crm.lead` = 見込み顧客；`master-data.party` = 顧客・家主；`master-data.product` = サービス
- **拡張フィールド：** `master-data.party`: budget_range, preferred_area
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、不動産仲介担当、銀行照合担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、賃貸管理者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, real-estate.property
- **ダッシュボード集計エンティティ：** real-estate.property, real-estate.reservation, real-estate.lease, real-estate.rent_cycle, accounting.invoice
- **業種ダッシュボード：** 不動産概要；`real-estate.lease` の件数とステータス別内訳
- **設定済み KPI：** 有効な賃貸契約；販売中の物件；売却済み物件

## 小売 (`retail`)
店舗、小売チェーン、ミニスーパー、アパレル、家電量販店。

- **モジュール（19）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`
- **用語：** `master-data.branch` = 店舗；`master-data.party` = 顧客；`master-data.product` = 商品
- **拡張フィールド：** `master-data.product`: brand, barcode, size, color
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、レジ担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、購買承認管理者、購買担当者、採用担当者、返品承認管理者、返品処理担当者、倉庫管理者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse
- **ダッシュボード集計エンティティ：** pos.pos_order, sales.sales_order, inventory.stock_level, ecommerce.web_order, crm.deal, accounting.invoice
- **業種ダッシュボード：** 小売概要；`pos.pos_order` の件数とステータス別内訳
- **設定済み KPI：** 完了した POS 売上；完了した POS 注文の平均額；返金済み POS 注文数

## テクノロジー・SaaS (`saas-technology`)
ソフトウェア会社、ITサービス、デジタル製品スタートアップ。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `project`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `marketing`, `payments`, `payroll`, `recruitment`, `subscription`
- **用語：** `master-data.party` = 顧客；`master-data.product` = プラン・アドオン；`subscription.subscription` = サブスクリプション
- **拡張フィールド：** `master-data.party`: plan_tier, mrr, tech_contact
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、カスタマーサクセス、エンジニア、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, subscription.plan
- **ダッシュボード集計エンティティ：** subscription.subscription, helpdesk.ticket, payments.payment_txn, project.project, accounting.invoice
- **業種ダッシュボード：** SaaS概要；`subscription.subscription` の件数とステータス別内訳
- **設定済み KPI：** 有効なサブスクリプション；一時停止中のサブスクリプション；解約済みサブスクリプション

## 通信・電力・水道・ISP (`utilities-isp`)
インターネット、テレビ、上水道、電力などの公益サービス事業者。

- **モジュール（17）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `payroll`, `recruitment`, `subscription`, `utilities`
- **用語：** `master-data.party` = 契約者；`master-data.product` = プラン・サービス；`subscription.subscription` = 契約
- **拡張フィールド：** `master-data.party`: service_address, zone
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、検針担当、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、採用担当者、カスタマーサポート、公共料金の請求・徴収担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, utilities.meter
- **ダッシュボード集計エンティティ：** utilities.meter, utilities.utility_bill, utilities.meter_reading, field-service.work_order, accounting.invoice
- **業種ダッシュボード：** 公益サービス概要；`utilities.utility_bill` の件数とステータス別内訳
- **設定済み KPI：** 発行済み未収の公共料金請求書；回収済み利用料；支払待ちの公共料金請求書

## 卸売・流通 (`wholesale`)
卸売業者、代理店、販売代理店、FMCG企業。

- **モジュール（18）：** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `workflow-approval`, `payroll`, `recruitment`
- **用語：** `master-data.party` = 顧客・販売店；`master-data.product` = 商品
- **拡張フィールド：** `master-data.party`: credit_limit, payment_term_days, sales_region
- **専用ロール：** 会計締め管理者、入出金承認担当、収支調整担当、銀行照合担当、配送調整担当、経費承認・支払管理者、支払申請担当、採用管理者、人事管理者、人事担当者、棚卸承認管理者、倉庫棚卸担当者、給与承認・支給管理者、給与担当者、給与・納付ポリシー管理者、購買承認管理者、購買担当者、採用担当者、営業責任者、返品承認管理者、返品処理担当者
- **ダッシュボード初期設定エンティティ：** master-data.party, master-data.product, inventory.warehouse
- **ダッシュボード集計エンティティ：** crm.deal, sales.sales_order, purchasing.purchase_order, logistics.shipment, inventory.stock_level
- **業種ダッシュボード：** 卸売概要；`sales.sales_order` の件数とステータス別内訳
- **設定済み KPI：** 配送済み卸売注文数；配送済み卸売注文の売上；配送済み卸売注文の平均額
