# Catálogo de sectores

> Esta página es una traducción del catálogo original en vietnamita. El original se genera con `npm run docs`; esta traducción mantiene sin cambios los identificadores técnicos.

**Idioma:** [Tiếng Việt](../../VERTICALS.md) · [English](../en/VERTICALS.md) · [简体中文](../zh-CN/VERTICALS.md) · [Español](VERTICALS.md) · [日本語](../ja/VERTICALS.md) · [Français](../fr/VERTICALS.md) · [Índice de documentación](../README.md)

Cada paquete sectorial es una **configuración** (módulos, terminología, campos adicionales, roles, KPI y paneles iniciales); no duplica el código fuente. Al crear un tenant con `vertical`, el sistema aplica automáticamente el paquete y crea un panel sectorial inicial a partir de las entidades empresariales configuradas.

**22 sectores:**

## Agricultura y acuicultura (`agriculture`)
Explotaciones agrícolas, cooperativas, transformación de productos agropecuarios y trazabilidad.

- **Módulos (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `agriculture`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `einvoice`, `expense`, `logistics`, `payroll`, `recruitment`

- **Términos:** `master-data.party` = Proveedor o cliente de compra/venta; `master-data.product` = Producto agrícola o insumo agropecuario

- **Campos adicionales:** `master-data.product`: vietgap_code, origin

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Gerente de explotación agrícola, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de aprobación de compras, Especialista de compras, Especialista de selección, Responsable de aprobación de devoluciones, Especialista en gestión de devoluciones

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, agriculture.farm

- **Entidades de resumen del panel:** agriculture.crop_cycle, agriculture.harvest, agriculture.farm, inventory.stock_level, purchasing.purchase_order

- **Panel sectorial:** Resumen agrícola; cuenta `agriculture.crop_cycle` y muestra la distribución por estado

- **KPI configurados:** Ciclos de cultivo en crecimiento; Producción cosechada equivalente; Campañas agrícolas fallidas


## Automoción: automóviles y motocicletas (`automotive`)
Concesionarios, salas de exposición, talleres y centros de servicio posventa.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `auto-service`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `recruitment`

- **Términos:** `auto-service.vehicle` = Vehículo; `master-data.party` = Propietario del vehículo; `master-data.product` = Repuesto o servicio

- **Campos adicionales:** `master-data.product`: oem_code, compatible_models

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Técnico, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de aprobación de compras, Especialista de compras, Especialista de selección, Asesor de servicio

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, auto-service.vehicle

- **Entidades de resumen del panel:** auto-service.repair_order, auto-service.vehicle, booking.booking, inventory.stock_level, accounting.invoice

- **Panel sectorial:** Resumen del taller; cuenta `auto-service.repair_order` y muestra la distribución por estado

- **KPI configurados:** Órdenes de reparación en curso; Ingresos de reparaciones entregadas; Valor medio de las reparaciones entregadas


## Belleza, spa y bienestar (`beauty-wellness`)
Spas, salones, estética, gimnasios, yoga y centros deportivos.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`, `subscription`

- **Términos:** `booking.resource` = Profesional o sala; `master-data.party` = Cliente o miembro; `master-data.product` = Servicio o producto; `subscription.plan` = Plan de membresía

- **Campos adicionales:** `master-data.party`: skin_type, health_note, birthday

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Recepcionista, Especialista de selección, Técnico

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, booking.service, booking.resource

- **Entidades de resumen del panel:** booking.booking, subscription.subscription, pos.pos_order, loyalty.member, marketing.campaign

- **Panel sectorial:** Resumen de bienestar y cuidado personal; cuenta `booking.booking` y muestra la distribución por estado

- **KPI configurados:** Citas con ausencia; Importe de citas completadas; Miembros activos


## Construcción e interiorismo (`construction`)
Contratistas, obras, diseño e interiorismo.

- **Módulos (20):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `project`, `quality`, `purchasing`, `construction`, `contract`, `document`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `payroll`, `recruitment`

- **Términos:** `master-data.party` = Promotor o cliente; `master-data.product` = Material de construcción; `project.project` = Obra

- **Campos adicionales:** `master-data.product`: norm_code, brand

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Especialista en presupuestos, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de mantenimiento, Técnico de mantenimiento, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de aprobación de compras, Especialista de compras, Director de proyectos, Especialista de selección, Jefe de obra

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, project.project, construction.site

- **Entidades de resumen del panel:** construction.site, construction.boq, construction.progress_claim, project.project, purchasing.purchase_order

- **Panel sectorial:** Resumen de obra; cuenta `project.project` y muestra la distribución por estado

- **KPI configurados:** Proyectos en ejecución; Presupuesto de proyectos en ejecución; Proyectos completados


## Comercio electrónico (`ecommerce`)
Tiendas en línea, marcas D2C y vendedores en marketplaces.

- **Módulos (21):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `helpdesk`, `logistics`, `loyalty`, `marketing`, `payments`, `payroll`, `recruitment`

- **Términos:** `ecommerce.web_order` = Pedido en línea; `master-data.party` = Cliente; `master-data.product` = Producto

- **Campos adicionales:** `master-data.product`: seo_title, weight_g, marketplace_sku

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Atención al cliente, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Preparación y envío, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Operaciones de pedidos en línea, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de aprobación de compras, Especialista de compras, Especialista de selección, Responsable de aprobación de devoluciones, Especialista en gestión de devoluciones

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, ecommerce.storefront

- **Entidades de resumen del panel:** ecommerce.web_order, sales.sales_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice

- **Panel sectorial:** Resumen de comercio electrónico; cuenta `ecommerce.web_order` y muestra la distribución por estado

- **KPI configurados:** Pedidos en línea realizados; Ventas de pedidos en línea; Importe medio de pedidos en línea; Pedidos en línea cancelados


## Educación y formación (`education`)
Colegios privados, academias de idiomas, centros de formación en competencias y capacitación empresarial.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `document`, `einvoice`, `expense`, `lms`, `marketing`, `payroll`, `recruitment`, `school`

- **Términos:** `crm.deal` = Expediente de admisión; `crm.lead` = Estudiante potencial; `master-data.party` = Tutor o estudiante; `master-data.product` = Curso o servicio

- **Campos adicionales:** `master-data.party`: school_year, learning_goal

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Admisiones, Especialista en conciliación bancaria, Cobro de matrículas, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección, Docente

- **Entidades para configurar el panel:** master-data.party, school.student, school.course_class, school.class_enrollment

- **Entidades de resumen del panel:** school.student, school.class_enrollment, school.class_session, school.fee, lms.course, accounting.invoice

- **Panel sectorial:** Resumen de admisiones y formación; cuenta `school.class_enrollment` y muestra la distribución por estado

- **KPI configurados:** Matrículas emitidas pendientes de cobro; Matrículas cobradas; Inscripciones activas en clases


## Eventos y medios (`events-media`)
Organizadores de eventos y conferencias, teatros y salas de conciertos, y agencias de comunicación.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `project`, `contract`, `sales`, `crm`, `einvoice`, `events`, `expense`, `marketing`, `payroll`, `recruitment`

- **Términos:** `events.ticket` = Entrada; `master-data.party` = Invitado o cliente; `master-data.product` = Paquete de servicios

- **Campos adicionales:** `master-data.party`: company, vip_level

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Venta de entradas, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Producción de eventos, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, events.event

- **Entidades de resumen del panel:** events.event, events.ticket, crm.deal, project.project, accounting.invoice

- **Panel sectorial:** Resumen de eventos; cuenta `events.ticket` y muestra la distribución por estado

- **KPI configurados:** Entradas vendidas pendientes de acceso; Entradas con acceso registrado; Precio medio de las entradas vendidas


## Finanzas y seguros (`finance`)
Entidades de crédito al consumo, microfinanzas y agencias de seguros.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `insurance`, `lending`, `workflow-approval`, `payroll`, `recruitment`

- **Términos:** `crm.deal` = Expediente de préstamo o seguro; `master-data.party` = Cliente prestatario o tomador de seguro; `master-data.product` = Producto financiero

- **Campos adicionales:** `master-data.party`: national_id, monthly_income, credit_score

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Desembolsos y pagos, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Asesor de seguros, Responsable de crédito y cobros, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección, Analista de riesgos

- **Entidades para configurar el panel:** master-data.party, lending.loan, insurance.policy

- **Entidades de resumen del panel:** lending.loan, insurance.policy, insurance.claim, accounting.invoice, accounting.payment

- **Panel sectorial:** Resumen de crédito y seguros; cuenta `lending.loan` y muestra la distribución por estado

- **KPI configurados:** Préstamos en mora; Principal total de préstamos en mora; Préstamos desembolsados


## Restauración y cafeterías (F&B) (`fnb`)
Restaurantes, cafeterías, cadenas de bebidas y cocinas centrales.

- **Módulos (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`

- **Términos:** `master-data.party` = Comensal; `master-data.product` = Plato o ingrediente; `restaurant.table_order` = Pedido de mesa

- **Campos adicionales:** `master-data.product`: allergens, prep_time_min

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Cajero, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Personal de cocina, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de aprobación de compras, Especialista de compras, Especialista de selección, Personal de sala

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, restaurant.table, restaurant.menu_item

- **Entidades de resumen del panel:** restaurant.table_order, restaurant.kitchen_ticket, pos.pos_order, inventory.stock_level, purchasing.purchase_order

- **Panel sectorial:** Resumen del restaurante; cuenta `restaurant.table_order` y muestra la distribución por estado

- **KPI configurados:** Ingresos de pedidos de mesa completados; Importe medio de pedidos de mesa completados; Pedidos de mesa en servicio


## Salud y clínicas (`healthcare`)
Clínicas generales y especializadas, odontología, medicina estética y laboratorios.

- **Módulos (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `clinic`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`

- **Términos:** `master-data.branch` = Centro de atención; `master-data.party` = Paciente; `master-data.product` = Medicamento o servicio médico

- **Campos adicionales:** `master-data.party`: national_id, emergency_contact; `master-data.product`: active_ingredient, requires_prescription

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Médico, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Farmacéutico, Recepcionista, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, clinic.patient

- **Entidades de resumen del panel:** clinic.encounter, clinic.prescription, booking.booking, inventory.stock_level, accounting.invoice

- **Panel sectorial:** Resumen de la clínica; cuenta `clinic.encounter` y muestra la distribución por estado

- **KPI configurados:** Honorarios de consultas completadas; Consultas completadas; Honorarios medios por consulta completada


## Servicios a domicilio y reparaciones (`home-services`)
Climatización, reparaciones, limpieza, mantenimiento e instalaciones en el domicilio del cliente.

- **Módulos (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `loyalty`, `payroll`, `recruitment`

- **Términos:** `field-service.work_order` = Orden de trabajo; `master-data.party` = Cliente; `master-data.product` = Material o servicio

- **Campos adicionales:** `master-data.party`: service_address, access_note

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Coordinador, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección, Técnico

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, booking.service

- **Entidades de resumen del panel:** field-service.work_order, booking.booking, helpdesk.ticket, inventory.stock_level, accounting.invoice

- **Panel sectorial:** Resumen de servicios a domicilio; cuenta `field-service.work_order` y muestra la distribución por estado

- **KPI configurados:** Importe de órdenes de servicio completadas; Importe medio de partes de servicio completadas; Órdenes de servicio asignadas


## Hoteles y alojamientos (`hospitality`)
Hoteles, resorts, alojamientos rurales y hostales.

- **Módulos (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `einvoice`, `expense`, `hotel`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`

- **Términos:** `master-data.branch` = Establecimiento de alojamiento; `master-data.party` = Huésped; `master-data.product` = Servicio o suministro

- **Campos adicionales:** `master-data.party`: passport_no, nationality

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Recepcionista, Responsable de selección, Personal de limpieza, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, hotel.room_type, hotel.room

- **Entidades de resumen del panel:** hotel.reservation, hotel.room, restaurant.table_order, pos.pos_order, accounting.invoice

- **Panel sectorial:** Resumen del hotel; cuenta `hotel.reservation` y muestra la distribución por estado

- **KPI configurados:** Ingresos de reservas con salida registrada; Tarifa media por noche de reservas con salida; Huéspedes alojados


## Transporte y logística (`logistics`)
Empresas de transporte, carga, almacenamiento y mensajería.

- **Módulos (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `maintenance`, `payroll`, `recruitment`

- **Términos:** `logistics.shipment` = Envío; `master-data.party` = Propietario de la carga; `master-data.product` = Servicio de transporte

- **Campos adicionales:** `master-data.party`: contract_rate_tier

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Despachador, Conductor, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de mantenimiento, Técnico de mantenimiento, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección, Responsable de aprobación de devoluciones, Especialista en gestión de devoluciones

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, logistics.vehicle

- **Entidades de resumen del panel:** logistics.shipment, logistics.route, inventory.stock_move, sales.sales_order, accounting.invoice

- **Panel sectorial:** Resumen de transporte y logística; cuenta `logistics.shipment` y muestra la distribución por estado

- **KPI configurados:** Envíos entregados; Envíos fallidos; Envíos en despacho


## Fabricación (`manufacturing`)
Fábricas, talleres, mecanizado y montaje.

- **Módulos (19):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `manufacturing`, `payroll`, `recruitment`

- **Términos:** `master-data.party` = Cliente; `master-data.product` = Material o producto terminado

- **Campos adicionales:** `master-data.product`: drawing_no, spec, shelf_life_days

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de mantenimiento, Técnico de mantenimiento, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Planificador de producción, Responsable de aprobación de compras, Especialista de compras, Inspector de control de calidad (QC), Aprobador de aceptación condicional, Especialista de selección, Responsable de aprobación de devoluciones, Especialista en gestión de devoluciones, Técnico de mantenimiento

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse, manufacturing.bom

- **Entidades de resumen del panel:** manufacturing.production_order, manufacturing.rework_order, quality.inspection, inventory.stock_level, purchasing.purchase_order

- **Panel sectorial:** Resumen de producción; cuenta `manufacturing.production_order` y muestra la distribución por estado

- **KPI configurados:** Órdenes de producción completadas; Unidades conformes de órdenes completadas; Unidades defectuosas de órdenes completadas


## Organizaciones sin ánimo de lucro y sector público (`ngo-government`)
ONG, fundaciones benéficas, asociaciones y organismos de administración pública.

- **Módulos (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `communication`, `bi`, `budget`, `case-management`, `charity`, `project`, `document`, `einvoice`, `expense`, `workflow-approval`, `payroll`, `recruitment`

- **Términos:** `case-management.case` = Expediente; `charity.beneficiary` = Beneficiario; `master-data.party` = Donante o colectivo destinatario; `master-data.product` = Partida

- **Campos adicionales:** `master-data.party`: national_id, ward

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable financiero, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de programa, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, charity.program

- **Entidades de resumen del panel:** charity.program, charity.donation, charity.disbursement, case-management.case, budget.budget

- **Panel sectorial:** Resumen de programas; cuenta `charity.disbursement` y muestra la distribución por estado

- **KPI configurados:** Importe desembolsado y pagado; Desembolsos pagados; Importe medio de desembolsos pagados


## Farmacias (`pharmacy`)
Farmacias, cadenas farmacéuticas y material médico.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `pharmacy`, `recruitment`

- **Términos:** `master-data.party` = Cliente; `master-data.product` = Medicamento o material médico

- **Campos adicionales:** `master-data.product`: active_ingredient, registration_no, requires_prescription, storage_condition

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Farmacéutico, Responsable de aprobación de compras, Especialista de compras, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse

- **Entidades de resumen del panel:** pharmacy.prescription, pos.pos_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice

- **Panel sectorial:** Resumen de farmacia; cuenta `pharmacy.prescription` y muestra la distribución por estado

- **KPI configurados:** Prescripciones dispensadas; Prescripciones dispensadas parcialmente; Prescripciones pendientes de dispensación


## Servicios profesionales (`professional-services`)
Abogacía, contabilidad y auditoría, consultoría, agencias y arquitectura.

- **Módulos (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `case-management`, `project`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`

- **Términos:** `case-management.case` = Asunto o expediente; `master-data.party` = Cliente o representado; `master-data.product` = Servicio

- **Campos adicionales:** `master-data.party`: industry, engagement_partner

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Especialista, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Socio o jefe de equipo, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, case-management.case

- **Entidades de resumen del panel:** case-management.case, case-management.time_entry, project.project, crm.deal, accounting.invoice

- **Panel sectorial:** Resumen de servicios profesionales; cuenta `case-management.time_entry` y muestra la distribución por estado

- **KPI configurados:** Valor de horas no facturadas; Horas no facturadas; Ingresos de horas facturadas


## Bienes raíces e inmobiliaria (`real-estate`)
Agencias inmobiliarias, promotores y administración de alquileres.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `marketing`, `payroll`, `real-estate`, `recruitment`

- **Términos:** `crm.deal` = Operación; `crm.lead` = Cliente potencial; `master-data.party` = Cliente o propietario; `master-data.product` = Servicio

- **Campos adicionales:** `master-data.party`: budget_range, preferred_area

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Agente inmobiliario, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de alquileres, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, real-estate.property

- **Entidades de resumen del panel:** real-estate.property, real-estate.reservation, real-estate.lease, real-estate.rent_cycle, accounting.invoice

- **Panel sectorial:** Resumen inmobiliario; cuenta `real-estate.lease` y muestra la distribución por estado

- **KPI configurados:** Arrendamientos vigentes; Inmuebles anunciados; Inmuebles vendidos


## Comercio minorista (`retail`)
Tiendas, cadenas minoristas, supermercados de proximidad, moda y electrónica.

- **Módulos (19):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`

- **Términos:** `master-data.branch` = Tienda; `master-data.party` = Cliente; `master-data.product` = Artículo

- **Campos adicionales:** `master-data.product`: brand, barcode, size, color

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Cajero, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de aprobación de compras, Especialista de compras, Especialista de selección, Responsable de aprobación de devoluciones, Especialista en gestión de devoluciones, Responsable de almacén

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse

- **Entidades de resumen del panel:** pos.pos_order, sales.sales_order, inventory.stock_level, ecommerce.web_order, crm.deal, accounting.invoice

- **Panel sectorial:** Resumen minorista; cuenta `pos.pos_order` y muestra la distribución por estado

- **KPI configurados:** Ingresos de ventas POS completadas; Importe medio de pedidos POS completados; Pedidos POS reembolsados


## Tecnología y SaaS (`saas-technology`)
Empresas de software, servicios de TI y startups de productos digitales.

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `project`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `marketing`, `payments`, `payroll`, `recruitment`, `subscription`

- **Términos:** `master-data.party` = Cliente; `master-data.product` = Plan o complemento; `subscription.subscription` = Suscripción

- **Campos adicionales:** `master-data.party`: plan_tier, mrr, tech_contact

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Éxito del cliente, Ingeniero, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección

- **Entidades para configurar el panel:** master-data.party, subscription.plan

- **Entidades de resumen del panel:** subscription.subscription, helpdesk.ticket, payments.payment_txn, project.project, accounting.invoice

- **Panel sectorial:** Resumen de SaaS; cuenta `subscription.subscription` y muestra la distribución por estado

- **KPI configurados:** Suscripciones activas; Suscripciones pausadas; Suscripciones canceladas


## Telecomunicaciones, servicios públicos e ISP (`utilities-isp`)
Proveedores de internet, televisión, agua potable, electricidad y otros servicios públicos.

- **Módulos (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `payroll`, `recruitment`, `subscription`, `utilities`

- **Términos:** `master-data.party` = Abonado; `master-data.product` = Plan o servicio; `subscription.subscription` = Abono

- **Campos adicionales:** `master-data.party`: service_address, zone

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Lectura de contadores, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Especialista de selección, Soporte al cliente, Emisión y cobro de facturas de servicios públicos

- **Entidades para configurar el panel:** master-data.party, utilities.meter

- **Entidades de resumen del panel:** utilities.meter, utilities.utility_bill, utilities.meter_reading, field-service.work_order, accounting.invoice

- **Panel sectorial:** Resumen de servicios públicos; cuenta `utilities.utility_bill` y muestra la distribución por estado

- **KPI configurados:** Facturas de servicios emitidas pendientes de cobro; Cargos cobrados; Facturas de servicios pendientes de cobro


## Venta al por mayor y distribución (`wholesale`)
Distribuidores, agencias, mayoristas y empresas de bienes de consumo de alta rotación (FMCG).

- **Módulos (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `workflow-approval`, `payroll`, `recruitment`

- **Términos:** `master-data.party` = Cliente o distribuidor; `master-data.product` = Artículo

- **Campos adicionales:** `master-data.party`: credit_limit, payment_term_days, sales_region

- **Roles específicos:** Responsable de cierres contables, Contable de aprobación de cobros y pagos, Especialista en ajustes de cobros y pagos, Especialista en conciliación bancaria, Coordinador de entregas, Responsable de aprobación y pago de gastos, Especialista en solicitudes de pago, Responsable de selección, Responsable de recursos humanos, Especialista de recursos humanos, Responsable de aprobación de inventarios, Responsable de recuento de almacén, Responsable de aprobación y pago de nóminas, Especialista de nóminas, Responsable de políticas salariales y aportaciones, Responsable de aprobación de compras, Especialista de compras, Especialista de selección, Responsable de ventas, Responsable de aprobación de devoluciones, Especialista en gestión de devoluciones

- **Entidades para configurar el panel:** master-data.party, master-data.product, inventory.warehouse

- **Entidades de resumen del panel:** crm.deal, sales.sales_order, purchasing.purchase_order, logistics.shipment, inventory.stock_level

- **Panel sectorial:** Resumen de venta mayorista; cuenta `sales.sales_order` y muestra la distribución por estado

- **KPI configurados:** Pedidos mayoristas entregados; Ventas de pedidos mayoristas entregados; Importe medio de pedidos mayoristas entregados
