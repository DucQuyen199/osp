# Packs sectoriels

> Cette traduction française suit le catalogue source généré par `npm run docs` ; les identifiants techniques restent inchangés.

**Langue :** [Tiếng Việt](../../VERTICALS.md) · [English](../en/VERTICALS.md) · [简体中文](../zh-CN/VERTICALS.md) · [Español](../es/VERTICALS.md) · [日本語](../ja/VERTICALS.md) · [Français](VERTICALS.md) · [Index de la documentation](../README.md)

Chaque pack sectoriel est une configuration (modules, terminologie, champs d’extension, rôles, KPI et tableau de bord initial), sans copie du code source. La création d’un tenant avec `vertical` applique le pack et crée son tableau de bord à partir des entités métier configurées. Voir aussi le [catalogue source vietnamien](../../VERTICALS.md).

**22 secteurs :**

## Agriculture et aquaculture (`agriculture`)

Exploitations agricoles, coopératives, transformation agricole et traçabilité des produits.

- **Modules (16) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `agriculture`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `einvoice`, `expense`, `logistics`, `payroll`, `recruitment`
- **Terminologie :** `master-data.party` = Partenaire d’achat/vente ; `master-data.product` = Produits agricoles/Fournitures agricoles
- **Champs d’extension :** `master-data.product`: vietgap_code, origin
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable d’exploitation agricole, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Responsable de validation des achats, Agent d’achat, Chargé de recrutement, Responsable de validation des retours, Agent de traitement des retours
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, agriculture.farm
- **Entités récapitulatives du tableau de bord :** agriculture.crop_cycle, agriculture.harvest, agriculture.farm, inventory.stock_level, purchasing.purchase_order
- **Tableau de bord sectoriel :** Vue d’ensemble agricole ; compte `agriculture.crop_cycle` et répartit par statut
- **KPI configurés :** Cycles de culture en croissance ; Rendement récolté converti ; Cycles de culture échoués

## Automobile et deux-roues (`automotive`)

Concessionnaires, showrooms, garages et centres de service.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `auto-service`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `recruitment`
- **Terminologie :** `auto-service.vehicle` = Véhicule ; `master-data.party` = Propriétaire du véhicule ; `master-data.product` = Pièces/Service
- **Champs d’extension :** `master-data.product`: oem_code, compatible_models
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Technicien, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Responsable de validation des achats, Agent d’achat, Chargé de recrutement, Conseiller de service
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, auto-service.vehicle
- **Entités récapitulatives du tableau de bord :** auto-service.repair_order, auto-service.vehicle, booking.booking, inventory.stock_level, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble du garage ; compte `auto-service.repair_order` et répartit par statut
- **KPI configurés :** Ordres de réparation en cours ; Chiffre d’affaires des ordres de réparation livrés ; Valeur moyenne des ordres de réparation livrés

## Beauté, spa et fitness (`beauty-wellness`)

Spas, salons, cliniques esthétiques, salles de sport, yoga et centres sportifs.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`, `subscription`
- **Terminologie :** `booking.resource` = Technicien/Salle ; `master-data.party` = Client/Membre ; `master-data.product` = Service/Produit ; `subscription.plan` = Forfait d’adhésion
- **Champs d’extension :** `master-data.party`: skin_type, health_note, birthday
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Réceptionniste, Chargé de recrutement, Technicien
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, booking.service, booking.resource
- **Entités récapitulatives du tableau de bord :** booking.booking, subscription.subscription, pos.pos_order, loyalty.member, marketing.campaign
- **Tableau de bord sectoriel :** Vue d’ensemble beauté et bien-être ; compte `booking.booking` et répartit par statut
- **KPI configurés :** Rendez-vous non honorés ; Valeur des rendez-vous terminés ; Membres actifs

## Construction et aménagement intérieur (`construction`)

Entreprises de travaux, construction, conception et aménagement intérieur.

- **Modules (20) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `project`, `quality`, `purchasing`, `construction`, `contract`, `document`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `payroll`, `recruitment`
- **Terminologie :** `master-data.party` = Maître d’ouvrage/Client ; `master-data.product` = Matériaux de construction ; `project.project` = Chantier
- **Champs d’extension :** `master-data.product`: norm_code, brand
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Métreur, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable maintenance, Technicien de maintenance, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Responsable de validation des achats, Agent d’achat, Chef de projet, Chargé de recrutement, Chef de chantier
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, project.project, construction.site
- **Entités récapitulatives du tableau de bord :** construction.site, construction.boq, construction.progress_claim, project.project, purchasing.purchase_order
- **Tableau de bord sectoriel :** Vue d’ensemble du chantier ; compte `project.project` et répartit par statut
- **KPI configurés :** Projets en cours de construction ; Budget des projets en cours de construction ; Projets terminés

## Commerce en ligne (`ecommerce`)

Boutiques en ligne, marques directes au consommateur et vendeurs sur les marketplaces.

- **Modules (21) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `helpdesk`, `logistics`, `loyalty`, `marketing`, `payments`, `payroll`, `recruitment`
- **Terminologie :** `ecommerce.web_order` = Commande en ligne ; `master-data.party` = Client ; `master-data.product` = Produit
- **Champs d’extension :** `master-data.product`: seo_title, weight_g, marketplace_sku
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Service client, Responsable de validation et paiement des dépenses, Demandeur de dépense, Agent de préparation et livraison, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Opérateur de commandes en ligne, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Responsable de validation des achats, Agent d’achat, Chargé de recrutement, Responsable de validation des retours, Agent de traitement des retours
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, ecommerce.storefront
- **Entités récapitulatives du tableau de bord :** ecommerce.web_order, sales.sales_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble du commerce en ligne ; compte `ecommerce.web_order` et répartit par statut
- **KPI configurés :** Commandes en ligne passées ; Chiffre d’affaires des commandes en ligne passées ; Valeur moyenne des commandes en ligne ; Commandes en ligne annulées

## Éducation et formation (`education`)

Écoles privées, centres de langues et de compétences, et formation en entreprise.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `document`, `einvoice`, `expense`, `lms`, `marketing`, `payroll`, `recruitment`, `school`
- **Terminologie :** `crm.deal` = Dossier d’admission ; `crm.lead` = Élève potentiel ; `master-data.party` = Parent/Élève ; `master-data.product` = Cours/Service
- **Champs d’extension :** `master-data.party`: school_year, learning_goal
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Chargé des admissions, Agent de rapprochement bancaire, Agent de recouvrement des frais de scolarité, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement, Enseignant
- **Entités initiales du tableau de bord :** master-data.party, school.student
- **Entités récapitulatives du tableau de bord :** school.student, school.class_enrollment, school.class_session, school.fee, lms.course, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble des admissions et formations ; compte `school.class_enrollment` et répartit par statut
- **KPI configurés :** Frais de scolarité émis et impayés ; Frais de scolarité encaissés ; Inscriptions actives aux cours

## Événementiel et médias (`events-media`)

Organisateurs d’événements et de conférences, lieux et agences médias.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `project`, `contract`, `sales`, `crm`, `einvoice`, `events`, `expense`, `marketing`, `payroll`, `recruitment`
- **Terminologie :** `events.ticket` = Billet ; `master-data.party` = Invité/Client ; `master-data.product` = Forfait de services
- **Champs d’extension :** `master-data.party`: company, vip_level
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Billetterie, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Producteur d’événements, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, events.event
- **Entités récapitulatives du tableau de bord :** events.event, events.ticket, crm.deal, project.project, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble des événements ; compte `events.ticket` et répartit par statut
- **KPI configurés :** Billets vendus en attente de contrôle ; Billets contrôlés ; Prix moyen des billets vendus

## Finance et assurance (`finance`)

Crédit à la consommation, microcrédit et agences d’assurance.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `insurance`, `lending`, `workflow-approval`, `payroll`, `recruitment`
- **Terminologie :** `crm.deal` = Dossier de prêt/assurance ; `master-data.party` = Emprunteur/Assuré ; `master-data.product` = Produit financier
- **Champs d’extension :** `master-data.party`: national_id, monthly_income, credit_score
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Chargé de décaissement / paiement, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Conseiller en assurance, Chargé de crédit / Recouvrement, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement, Évaluateur
- **Entités initiales du tableau de bord :** master-data.party, lending.loan
- **Entités récapitulatives du tableau de bord :** lending.loan, insurance.policy, insurance.claim, accounting.invoice, accounting.payment
- **Tableau de bord sectoriel :** Vue d’ensemble du crédit et de l’assurance ; compte `lending.loan` et répartit par statut
- **KPI configurés :** Prêts en défaut ; Capital total des prêts en défaut ; Prêts décaissés

## Restaurants et cafés (F&B) (`fnb`)

Restaurants, cafés, chaînes de boissons et cuisines centrales.

- **Modules (17) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **Terminologie :** `master-data.party` = Client du restaurant ; `master-data.product` = Plat/Ingrédient ; `restaurant.table_order` = Commande de table
- **Champs d’extension :** `master-data.product`: allergens, prep_time_min
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Caissier, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Personnel de cuisine, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Responsable de validation des achats, Agent d’achat, Chargé de recrutement, Serveur
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, restaurant.table, restaurant.menu_item
- **Entités récapitulatives du tableau de bord :** restaurant.table_order, restaurant.kitchen_ticket, pos.pos_order, inventory.stock_level, purchasing.purchase_order
- **Tableau de bord sectoriel :** Vue d’ensemble du restaurant ; compte `restaurant.table_order` et répartit par statut
- **KPI configurés :** Chiffre d’affaires des commandes de table terminées ; Valeur moyenne des commandes de table terminées ; Commandes de table en cours de service

## Santé et cliniques (`healthcare`)

Cliniques généralistes et spécialisées, dentisterie, esthétique et laboratoires.

- **Modules (16) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `clinic`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **Terminologie :** `master-data.branch` = Établissement de soins ; `master-data.party` = Patient ; `master-data.product` = Médicament/Service médical
- **Champs d’extension :** `master-data.party`: national_id, emergency_contact; `master-data.product`: active_ingredient, requires_prescription
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Médecin, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Pharmacien, Réceptionniste, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, clinic.patient
- **Entités récapitulatives du tableau de bord :** clinic.encounter, clinic.prescription, booking.booking, inventory.stock_level, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble de la clinique ; compte `clinic.encounter` et répartit par statut
- **KPI configurés :** Frais de consultation terminés ; Consultations terminées ; Frais moyens par consultation terminée

## Services et réparations à domicile (`home-services`)

Climatisation, réparation, nettoyage, maintenance et installation à domicile.

- **Modules (17) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `loyalty`, `payroll`, `recruitment`
- **Terminologie :** `field-service.work_order` = Ordre de travail ; `master-data.party` = Client ; `master-data.product` = Matériel/Service
- **Champs d’extension :** `master-data.party`: service_address, access_note
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Régulateur, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement, Technicien
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, booking.service
- **Entités récapitulatives du tableau de bord :** field-service.work_order, booking.booking, helpdesk.ticket, inventory.stock_level, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble des interventions ; compte `field-service.work_order` et répartit par statut
- **KPI configurés :** Valeur des ordres de service terminés ; Valeur moyenne des tickets de service terminés ; Tickets de service répartis

## Hôtellerie et hébergement (`hospitality`)

Hôtels, resorts, chambres chez l’habitant et maisons d’hôtes.

- **Modules (16) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `einvoice`, `expense`, `hotel`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **Terminologie :** `master-data.branch` = Établissement d’hébergement ; `master-data.party` = Client hébergé ; `master-data.product` = Service/Matériel
- **Champs d’extension :** `master-data.party`: passport_no, nationality
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Réceptionniste, Responsable du recrutement, Personnel d’entretien, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, hotel.room_type, hotel.room
- **Entités récapitulatives du tableau de bord :** hotel.reservation, hotel.room, restaurant.table_order, pos.pos_order, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble de l’hôtel ; compte `hotel.reservation` et répartit par statut
- **KPI configurés :** Chiffre d’affaires des réservations clôturées ; Tarif moyen par nuit des séjours clôturés ; Clients actuellement hébergés

## Transport et logistique (`logistics`)

Transporteurs, transitaires, entrepôts et services de livraison.

- **Modules (17) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `maintenance`, `payroll`, `recruitment`
- **Terminologie :** `logistics.shipment` = Expédition ; `master-data.party` = Donneur d’ordre ; `master-data.product` = Service de transport
- **Champs d’extension :** `master-data.party`: contract_rate_tier
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Régulateur transport, Chauffeur, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable maintenance, Technicien de maintenance, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement, Responsable de validation des retours, Agent de traitement des retours
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, logistics.vehicle
- **Entités récapitulatives du tableau de bord :** logistics.shipment, logistics.route, inventory.stock_move, sales.sales_order, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble de la livraison ; compte `logistics.shipment` et répartit par statut
- **KPI configurés :** Expéditions livrées ; Livraisons échouées ; Expéditions en cours de régulation

## Production industrielle (`manufacturing`)

Usines, ateliers, fabrication à façon et assemblage.

- **Modules (19) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `manufacturing`, `payroll`, `recruitment`
- **Terminologie :** `master-data.party` = Client ; `master-data.product` = Matières/Produits finis
- **Champs d’extension :** `master-data.product`: drawing_no, spec, shelf_life_days
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable maintenance, Technicien de maintenance, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Planificateur de production, Responsable de validation des achats, Agent d’achat, Contrôleur qualité, Approbateur d’acceptation conditionnelle, Chargé de recrutement, Responsable de validation des retours, Agent de traitement des retours, Technicien de maintenance
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse, manufacturing.bom
- **Entités récapitulatives du tableau de bord :** manufacturing.production_order, manufacturing.rework_order, quality.inspection, inventory.stock_level, purchasing.purchase_order
- **Tableau de bord sectoriel :** Vue d’ensemble de la production ; compte `manufacturing.production_order` et répartit par statut
- **KPI configurés :** Ordres de production terminés ; Production conforme des ordres terminés ; Quantité de rebuts des ordres terminés

## Organisations à but non lucratif et secteur public (`ngo-government`)

ONG, associations caritatives, associations et organismes publics.

- **Modules (16) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `communication`, `bi`, `budget`, `case-management`, `charity`, `project`, `document`, `einvoice`, `expense`, `workflow-approval`, `payroll`, `recruitment`
- **Terminologie :** `case-management.case` = Dossier ; `charity.beneficiary` = Bénéficiaire ; `master-data.party` = Donateur/Bénéficiaire ; `master-data.product` = Élément
- **Champs d’extension :** `master-data.party`: national_id, ward
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable financier, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de programme, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, charity.program
- **Entités récapitulatives du tableau de bord :** charity.program, charity.donation, charity.disbursement, case-management.case, budget.budget
- **Tableau de bord sectoriel :** Vue d’ensemble des programmes ; compte `charity.disbursement` et répartit par statut
- **KPI configurés :** Fonds décaissés ; Nombre de décaissements versés ; Montant moyen des décaissements versés

## Pharmacies (`pharmacy`)

Pharmacies, chaînes de pharmacies et matériel médical.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `pharmacy`, `recruitment`
- **Terminologie :** `master-data.party` = Client ; `master-data.product` = Médicaments/Matériel médical
- **Champs d’extension :** `master-data.product`: active_ingredient, registration_no, requires_prescription, storage_condition
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Pharmacien, Responsable de validation des achats, Agent d’achat, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse
- **Entités récapitulatives du tableau de bord :** pharmacy.prescription, pos.pos_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble de la pharmacie ; compte `pharmacy.prescription` et répartit par statut
- **KPI configurés :** Ordonnances délivrées ; Ordonnances partiellement délivrées ; Ordonnances en attente de délivrance

## Services professionnels (`professional-services`)

Cabinets juridiques, comptables/audit, de conseil, agences et architecture.

- **Modules (17) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `case-management`, `project`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **Terminologie :** `case-management.case` = Dossier/Affaire ; `master-data.party` = Client ; `master-data.product` = Service
- **Champs d’extension :** `master-data.party`: industry, engagement_partner
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Spécialiste, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Associé / Chef d’équipe, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, case-management.case
- **Entités récapitulatives du tableau de bord :** case-management.case, case-management.time_entry, project.project, crm.deal, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble des services professionnels ; compte `case-management.time_entry` et répartit par statut
- **KPI configurés :** Valeur des heures non facturées ; Heures non facturées ; Chiffre d’affaires des heures facturées

## Immobilier (`real-estate`)

Agences immobilières, promoteurs et gestion locative.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `marketing`, `payroll`, `real-estate`, `recruitment`
- **Terminologie :** `crm.deal` = Affaire ; `crm.lead` = Client intéressé ; `master-data.party` = Client/Bailleur ; `master-data.product` = Service
- **Champs d’extension :** `master-data.party`: budget_range, preferred_area
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent immobilier, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable locatif, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, real-estate.property
- **Entités récapitulatives du tableau de bord :** real-estate.property, real-estate.reservation, real-estate.lease, real-estate.rent_cycle, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble de l’immobilier ; compte `real-estate.lease` et répartit par statut
- **KPI configurés :** Baux en cours ; Biens proposés à la vente ; Biens vendus

## Commerce de détail (`retail`)

Magasins, chaînes de détail, supérettes, mode et électronique.

- **Modules (19) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`
- **Terminologie :** `master-data.branch` = Magasin ; `master-data.party` = Client ; `master-data.product` = Marchandise
- **Champs d’extension :** `master-data.product`: brand, barcode, size, color
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Caissier, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Responsable de validation des achats, Agent d’achat, Chargé de recrutement, Responsable de validation des retours, Agent de traitement des retours, Magasinier
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse
- **Entités récapitulatives du tableau de bord :** pos.pos_order, sales.sales_order, inventory.stock_level, ecommerce.web_order, crm.deal, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble du commerce de détail ; compte `pos.pos_order` et répartit par statut
- **KPI configurés :** Chiffre d’affaires POS réalisé ; Valeur moyenne des commandes POS terminées ; Commandes POS remboursées

## Technologie et SaaS (`saas-technology`)

Éditeurs de logiciels, services informatiques et startups de produits numériques.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `project`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `marketing`, `payments`, `payroll`, `recruitment`, `subscription`
- **Terminologie :** `master-data.party` = Client ; `master-data.product` = Forfait/Option ; `subscription.subscription` = Abonnement
- **Champs d’extension :** `master-data.party`: plan_tier, mrr, tech_contact
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Spécialiste de la réussite client, Ingénieur, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement
- **Entités initiales du tableau de bord :** master-data.party, subscription.plan
- **Entités récapitulatives du tableau de bord :** subscription.subscription, helpdesk.ticket, payments.payment_txn, project.project, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble SaaS ; compte `subscription.subscription` et répartit par statut
- **KPI configurés :** Abonnements actifs ; Abonnements suspendus ; Abonnements résiliés

## Services publics, télécoms et FAI (`utilities-isp`)

Fournisseurs d’internet, de télévision, d’eau, d’électricité et de services publics.

- **Modules (17) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `payroll`, `recruitment`, `subscription`, `utilities`
- **Terminologie :** `master-data.party` = Abonné ; `master-data.product` = Forfait/Service ; `subscription.subscription` = Abonné
- **Champs d’extension :** `master-data.party`: service_address, zone
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Releveur de compteur, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Chargé de recrutement, Assistance clientèle, Agent de facturation et de recouvrement des services
- **Entités initiales du tableau de bord :** master-data.party, utilities.meter
- **Entités récapitulatives du tableau de bord :** utilities.meter, utilities.utility_bill, utilities.meter_reading, field-service.work_order, accounting.invoice
- **Tableau de bord sectoriel :** Vue d’ensemble des services publics ; compte `utilities.utility_bill` et répartit par statut
- **KPI configurés :** Factures de services émises et impayées ; Factures de services encaissées ; Factures de services en attente de recouvrement

## Vente en gros et distribution (`wholesale`)

Distributeurs, revendeurs, grossistes et entreprises de produits de grande consommation.

- **Modules (18) :** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `workflow-approval`, `payroll`, `recruitment`
- **Terminologie :** `master-data.party` = Client/Revendeur ; `master-data.product` = Article
- **Champs d’extension :** `master-data.party`: credit_limit, payment_term_days, sales_region
- **Rôles configurés :** Responsable de clôture comptable, Approbateur des décaissements comptables, Agent d’ajustement de caisse, Agent de rapprochement bancaire, Régulateur de livraison, Responsable de validation et paiement des dépenses, Demandeur de dépense, Responsable du recrutement, Responsable RH, Spécialiste RH, Responsable de validation des inventaires, Agent d’inventaire, Responsable de validation et paiement de la paie, Spécialiste paie, Responsable des règles de paie et cotisations, Responsable de validation des achats, Agent d’achat, Chargé de recrutement, Responsable commercial, Responsable de validation des retours, Agent de traitement des retours
- **Entités initiales du tableau de bord :** master-data.party, master-data.product, inventory.warehouse
- **Entités récapitulatives du tableau de bord :** crm.deal, sales.sales_order, purchasing.purchase_order, logistics.shipment, inventory.stock_level
- **Tableau de bord sectoriel :** Vue d’ensemble du commerce de gros ; compte `sales.sales_order` et répartit par statut
- **KPI configurés :** Commandes de gros livrées ; Chiffre d’affaires des commandes de gros livrées ; Valeur moyenne des commandes de gros livrées
