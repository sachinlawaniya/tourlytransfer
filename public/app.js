const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving";

const I18N = {
  en: {
    err_dropoff: "Please enter a dropoff address to see your fixed quote.",
    err_pickup: "Please enter a pickup address to see your fixed quote.",
    err_identical_locations: "Pickup and dropoff locations cannot be the same. Please choose distinct locations.",
    err_name: "Please enter the lead passenger's name.",
    err_phone: "Please enter a valid mobile phone number for driver coordination.",
    err_pickup_addr: "Please provide an exact pickup address or hotel name.",
    err_dropoff_addr: "Please provide an exact dropoff address or destination.",
    err_datetime: "Please choose a pickup date and time.",
    err_time_past: "Pickup time is in the past — please choose an upcoming date and time.",
    err_time_past_2: "Pickup time is in the past — please go back and choose an upcoming date and time.",
    err_min_notice_12h: "Bookings require at least 12 hours advance notice. Please select a pickup time at least 12 hours from now.",
    err_email: "Please enter a valid email address for your booking confirmation.",
    swap_to_airport: "⇆ Swap to Airport → City",
    swap_to_city: "⇆ Swap to City → Airport",
    placeholder_dropoff_hotel: "Hotel name or street address in Vienna",
    placeholder_pickup_hotel: "Enter pickup hotel or street address",
    btn_preparing: "Preparing secure payment…",
    btn_redirecting: "Redirecting to secure payment…",
    btn_pay_confirm: "Pay & Confirm Booking",
    calc_route_wait: "Calculating route & price…",
    err_payment_start: "Could not start the payment — please try again or contact us.",
    err_payment_unreachable: "Could not reach the payment service — please check your connection and try again.",
    cookie_text: 'We use cookies to optimize your route calculation and booking experience. By continuing, you agree to our <a href="{privacyUrl}">Privacy Policy</a>.',
    cookie_accept: "Accept",
    cookie_reject: "Reject",
    payment_label: "Payment",
    paid_amount: "Paid — €{amount}",
    paid_plain: "Paid",
    reassurance_airport: "Secure payment by card · Chauffeur will wait up to 60 minutes free of charge · Free cancellation up to 12 h before pickup",
    reassurance_other: "Secure payment by card · Chauffeur will wait 15 minutes free of charge · Free cancellation up to 24 h before pickup",
    breakdown_title: "Fare Breakdown & Extras",
    breakdown_base_fare: "Base Journey Rate",
    breakdown_child_seat: "Child Safety Seat(s)",
    breakdown_promo_discount: "Promotional Discount (WELCOME10 -10%)",
    breakdown_total_amount: "Total Amount to Pay",
    breakdown_included: "Included in package",
    breakdown_tolls_included: "Highway tolls & vignette included in fixed package"
  },
  de: {
    err_dropoff: "Bitte geben Sie eine Zieladresse ein, um Ihren Festpreis zu sehen.",
    err_pickup: "Bitte geben Sie eine Abholadresse ein, um Ihren Festpreis zu sehen.",
    err_identical_locations: "Abhol- und Zielort dürfen nicht identisch sein. Bitte wählen Sie unterschiedliche Adressen.",
    err_name: "Bitte geben Sie den Namen des Hauptpassagiers ein.",
    err_phone: "Bitte geben Sie eine Mobilnummer für die Chauffeur-Koordination an.",
    err_pickup_addr: "Bitte geben Sie eine genaue Abholadresse oder einen Hotelnamen an.",
    err_dropoff_addr: "Bitte geben Sie eine genaue Zieladresse an.",
    err_datetime: "Bitte wählen Sie ein Abholdatum und eine Uhrzeit.",
    err_time_past: "Die Abholzeit liegt in der Vergangenheit — bitte wählen Sie ein zukünftiges Datum und eine Uhrzeit.",
    err_time_past_2: "Die Abholzeit liegt in der Vergangenheit — bitte wählen Sie ein zukünftiges Datum und eine Uhrzeit.",
    err_min_notice_12h: "Buchungen erfordern mindestens 12 Stunden Vorlaufzeit. Bitte wählen Sie eine Abholzeit, die mindestens 12 Stunden in der Zukunft liegt.",
    err_email: "Bitte geben Sie eine gültige E-Mail-Adresse für Ihre Buchungsbestätigung ein.",
    swap_to_airport: "⇆ Zu Flughafen → Stadt wechseln",
    swap_to_city: "⇆ Zu Stadt → Flughafen wechseln",
    placeholder_dropoff_hotel: "Hotelname oder Straßenadresse in Wien",
    placeholder_pickup_hotel: "Abholadresse oder Hotel in Wien eingeben",
    btn_preparing: "Sichere Zahlung wird vorbereitet…",
    btn_redirecting: "Weiterleitung zur sicheren Zahlung…",
    btn_pay_confirm: "Bezahlen & Buchung bestätigen",
    calc_route_wait: "Routen- und Preisberechnung…",
    err_payment_start: "Zahlung konnte nicht gestartet werden — bitte versuchen Sie es erneut oder kontaktieren Sie uns.",
    err_payment_unreachable: "Zahlungsdienst nicht erreichbar — bitte prüfen Sie Ihre Verbindung und versuchen Sie es erneut.",
    cookie_text: 'Wir verwenden Cookies, um Ihre Routenberechnung und Ihr Buchungserlebnis zu optimieren. Mit der weiteren Nutzung stimmen Sie unserer <a href="{privacyUrl}">Datenschutzerklärung</a> zu.',
    cookie_accept: "Akzeptieren",
    cookie_reject: "Ablehnen",
    payment_label: "Zahlung",
    paid_amount: "Bezahlt — €{amount}",
    paid_plain: "Bezahlt",
    reassurance_airport: "Sichere Kartenzahlung · Chauffeur wartet bis zu 60 Min. kostenlos am Flughafen · Kostenlose Stornierung bis 12 Std. vor Abholung",
    reassurance_other: "Sichere Kartenzahlung · 15 Min. kostenlose Wartezeit · Kostenlose Stornierung bis 24 Std. vor Abholung",
    breakdown_title: "Preisaufschlüsselung & Extras",
    breakdown_base_fare: "Fahrpreis Basis",
    breakdown_child_seat: "Kindersitz(e)",
    breakdown_promo_discount: "Aktionsrabatt (WELCOME10 -10%)",
    breakdown_total_amount: "Gesamtbetrag zu zahlen",
    breakdown_included: "Inklusive",
    breakdown_tolls_included: "Mautgebühren & Vignette im Paketpreis enthalten"
  },
  fr: {
    err_dropoff: "Veuillez saisir une adresse de dépose pour voir votre tarif fixe.",
    err_pickup: "Veuillez saisir une adresse de prise en charge pour voir votre tarif fixe.",
    err_identical_locations: "Les lieux de prise en charge et de dépose ne peuvent pas être identiques.",
    err_name: "Veuillez saisir le nom du passager principal.",
    err_phone: "Veuillez saisir un numéro de téléphone portable.",
    err_pickup_addr: "Veuillez indiquer une adresse de prise en charge exacte.",
    err_dropoff_addr: "Veuillez indiquer une adresse de dépose exacte.",
    err_datetime: "Veuillez choisir une date et une heure de prise en charge.",
    err_time_past: "L'heure de prise en charge est déjà passée.",
    err_time_past_2: "L'heure de prise en charge est déjà passée.",
    err_min_notice_12h: "Les réservations nécessitent au moins 12 heures de préavis. Veuillez choisir une heure au moins 12 heures à l'avance.",
    err_email: "Veuillez saisir une adresse e-mail valide.",
    swap_to_airport: "⇆ Passer à Aéroport → Ville",
    swap_to_city: "⇆ Passer à Ville → Aéroport",
    placeholder_dropoff_hotel: "Nom de l'hôtel ou adresse",
    placeholder_pickup_hotel: "Indiquez l'hôtel ou l'adresse",
    btn_preparing: "Préparation du paiement sécurisé…",
    btn_redirecting: "Redirection vers le paiement sécurisé…",
    btn_pay_confirm: "Payer et confirmer la réservation",
    calc_route_wait: "Calcul de l'itinéraire…",
    err_payment_start: "Impossible de démarrer le paiement.",
    err_payment_unreachable: "Service de paiement injoignable.",
    cookie_text: 'Nous utilisons des cookies. En continuant, vous acceptez notre <a href="{privacyUrl}">politique de confidentialité</a>.',
    cookie_accept: "Accepter",
    cookie_reject: "Refuser",
    payment_label: "Paiement",
    paid_amount: "Payé — €{amount}",
    paid_plain: "Payé",
    reassurance_airport: "Paiement sécurisé · Jusqu'à 60 min d'attente gratuite à l'aéroport · Annulation gratuite jusqu'à 12 h avant",
    reassurance_other: "Paiement sécurisé · 15 min d'attente gratuite · Annulation gratuite jusqu'à 24 h avant",
    breakdown_title: "Détail du tarif & Extras",
    breakdown_base_fare: "Tarif de base",
    breakdown_child_seat: "Siège(s) enfant",
    breakdown_promo_discount: "Remise promotionnelle (WELCOME10 -10%)",
    breakdown_total_amount: "Montant total à payer",
    breakdown_included: "Inclus",
    breakdown_tolls_included: "Péages et vignette inclus dans le forfait"
  },
  es: {
    err_dropoff: "Introduzca una dirección de destino para ver su precio fijo.",
    err_pickup: "Introduzca una dirección de recogida para ver su precio fijo.",
    err_identical_locations: "El punto de recogida y el destino no pueden ser iguales.",
    err_name: "Por favor introduzca el nombre del pasajero principal.",
    err_phone: "Por favor introduzca un número de teléfono válido.",
    err_pickup_addr: "Por favor proporcione la dirección de recogida exacta.",
    err_dropoff_addr: "Por favor proporcione la dirección de destino exacta.",
    err_datetime: "Elija una fecha y hora de recogida.",
    err_time_past: "La hora de recogida ya pasó.",
    err_time_past_2: "La hora de recogida ya pasó.",
    err_min_notice_12h: "Las reservas requieren al menos 12 horas de antelación. Seleccione una hora con al menos 12 horas de margen.",
    err_email: "Introduzca una dirección de correo válida.",
    swap_to_airport: "⇆ Cambiar a Aeropuerto → Ciudad",
    swap_to_city: "⇆ Cambiar a Ciudad → Aeropuerto",
    placeholder_dropoff_hotel: "Nombre del hotel o dirección",
    placeholder_pickup_hotel: "Indique el hotel o dirección",
    btn_preparing: "Preparando el pago seguro…",
    btn_redirecting: "Redirigiendo al pago seguro…",
    btn_pay_confirm: "Pagar y confirmar la reserva",
    calc_route_wait: "Calculando ruta y precio…",
    err_payment_start: "No se pudo iniciar el pago.",
    err_payment_unreachable: "No se pudo contactar con el servicio de pago.",
    cookie_text: 'Utilizamos cookies. Al continuar, acepta nuestra <a href="{privacyUrl}">Política de Privacidad</a>.',
    cookie_accept: "Aceptar",
    cookie_reject: "Rechazar",
    payment_label: "Pago",
    paid_amount: "Pagado — €{amount}",
    paid_plain: "Pagado",
    reassurance_airport: "Pago seguro · Hasta 60 min de espera gratuita en el aeropuerto · Cancelación gratuita hasta 12 h antes",
    reassurance_other: "Pago seguro · 15 min de espera gratuita · Cancelación gratuita hasta 24 h antes",
    breakdown_title: "Desglose de tarifa y extras",
    breakdown_base_fare: "Tarifa base de viaje",
    breakdown_child_seat: "Silla(s) de seguridad para niños",
    breakdown_promo_discount: "Descuento promocional (WELCOME10 -10%)",
    breakdown_total_amount: "Monto total a pagar",
    breakdown_included: "Incluido",
    breakdown_tolls_included: "Peajes y viñeta incluidos en el paquete"
  },
  it: {
    err_dropoff: "Inserisci un indirizzo di destinazione per vedere il tuo prezzo fisso.",
    err_pickup: "Inserisci un indirizzo di ritiro per vedere il tuo prezzo fisso.",
    err_identical_locations: "Il punto di ritiro e la destinazione non possono coincidere.",
    err_name: "Inserisci il nome del passeggero principale.",
    err_phone: "Inserisci un numero di cellulare valido.",
    err_pickup_addr: "Fornisci un indirizzo esatto di partenza.",
    err_dropoff_addr: "Fornisci un indirizzo esatto di destinazione.",
    err_datetime: "Scegli una data e un orario di ritiro.",
    err_time_past: "L'orario di ritiro è nel passato.",
    err_time_past_2: "L'orario di ritiro è nel passato.",
    err_min_notice_12h: "Le prenotazioni richiedono almeno 12 ore di preavviso. Seleziona un orario con almeno 12 ore di anticipo.",
    err_email: "Inserisci un indirizzo email valido.",
    swap_to_airport: "⇆ Passa a Aeroporto → Città",
    swap_to_city: "⇆ Passa a Città → Aeroporto",
    placeholder_dropoff_hotel: "Nome dell'hotel o indirizzo",
    placeholder_pickup_hotel: "Inserisci hotel o indirizzo di ritiro",
    btn_preparing: "Preparazione del pagamento sicuro…",
    btn_redirecting: "Reindirizzamento al pagamento sicuro…",
    btn_pay_confirm: "Paga e conferma la prenotazione",
    calc_route_wait: "Calcolo del percorso…",
    err_payment_start: "Impossibile avviare il pagamento.",
    err_payment_unreachable: "Servizio di pagamento non raggiungibile.",
    cookie_text: 'Utilizziamo i cookie. Continuando, accetti la nostra <a href="{privacyUrl}">Informativa sulla Privacy</a>.',
    cookie_accept: "Accetta",
    cookie_reject: "Rifiuta",
    payment_label: "Pagamento",
    paid_amount: "Pagato — €{amount}",
    paid_plain: "Pagato",
    reassurance_airport: "Pagamento sicuro con carta · Fino a 60 min di attesa gratuita in aeroporto · Cancellazione gratuita fino a 12 ore prima",
    reassurance_other: "Pagamento sicuro con carta · 15 min di attesa gratuita · Cancellazione gratuita fino a 24 ore prima",
    breakdown_title: "Dettaglio tariffa ed extra",
    breakdown_base_fare: "Tariffa base del viaggio",
    breakdown_child_seat: "Seggiolino/i per bambini",
    breakdown_promo_discount: "Sconto promozionale (WELCOME10 -10%)",
    breakdown_total_amount: "Importo totale da pagare",
    breakdown_included: "Incluso",
    breakdown_tolls_included: "Pedaggi e vignetta inclusi nel pacchetto"
  },
  zh: {
    err_dropoff: "请输入送达地址以查看固定价格。",
    err_pickup: "请输入接送地址以查看固定价格。",
    err_identical_locations: "接送地点与送达地点不能相同，请选择不同地址。",
    err_name: "请输入主要乘客姓名。",
    err_phone: "请输入有效的手机号码以便司机联络。",
    err_pickup_addr: "请输入详细的上车地址或酒店名称。",
    err_dropoff_addr: "请输入详细的送达地址。",
    err_datetime: "请选择接送日期和时间。",
    err_time_past: "接送时间已过 — 请选择未来的日期和时间。",
    err_time_past_2: "接送时间已过 — 请返回并选择未来的日期和时间。",
    err_min_notice_12h: "预订需要至少提前12小时通知。请选择至少在12小时后的上车时间。",
    err_email: "请输入有效的电子邮件地址以接收预订确认。",
    swap_to_airport: "⇆ 切换为 机场 → 市区",
    swap_to_city: "⇆ 切换为 市区 → 机场",
    placeholder_dropoff_hotel: "维也纳酒店名称或街道地址",
    placeholder_pickup_hotel: "输入上车酒店或地址",
    btn_preparing: "正在准备安全支付…",
    btn_redirecting: "正在跳转至安全支付…",
    btn_pay_confirm: "支付并确认预订",
    calc_route_wait: "正在计算路线与价格…",
    err_payment_start: "无法启动支付 — 请重试或联系我们。",
    err_payment_unreachable: "无法连接支付服务 — 请检查网络连接后重试。",
    cookie_text: '我们使用 Cookie 来优化您的路线计算和预订体验。继续使用即表示您同意我们的<a href="{privacyUrl}">隐私政策</a>。',
    cookie_accept: "接受",
    cookie_reject: "拒绝",
    payment_label: "支付",
    paid_amount: "已支付 — €{amount}",
    paid_plain: "已支付",
    reassurance_airport: "安全信用卡支付 · 机场免费等待最长60分钟 · 行程开始前12小时免费取消",
    reassurance_other: "安全信用卡支付 · 市区免费等待15分钟 · 行程开始前24小时免费取消",
    breakdown_title: "费用明细与附加服务",
    breakdown_base_fare: "基础行程费用",
    breakdown_child_seat: "儿童安全座椅",
    breakdown_promo_discount: "优惠码折扣 (WELCOME10 -10%)",
    breakdown_total_amount: "最终应付总额",
    breakdown_included: "已包含",
    breakdown_tolls_included: "套餐内已包含高速公路通行费与通行贴纸"
  },
  ar: {
    err_dropoff: "يرجى إدخال عنوان الوجهة لعرض السعر الثابت.",
    err_pickup: "يرجى إدخال عنوان الانطلاق لعرض السعر الثابت.",
    err_identical_locations: "لا يمكن أن يكون موقع الانطلاق والوجهة متطابقين.",
    err_name: "يرجى إدخال اسم الراكب الرئيسي.",
    err_phone: "يرجى إدخال رقم هاتف محمول صالح للتنسيق مع السائق.",
    err_pickup_addr: "يرجى تحديد عنوان الانطلاق أو اسم الفندق بدقة.",
    err_dropoff_addr: "يرجى تحديد عنوان الوجهة بدقة.",
    err_datetime: "يرجى اختيار تاريخ ووقت الانطلاق.",
    err_time_past: "وقت الانطلاق المحدد في الماضي — يرجى اختيار موعد قادم.",
    err_time_past_2: "وقت الانطلاق في الماضي — يرجى العودة واختيار موعد قادم.",
    err_min_notice_12h: "يتطلب الحجز مهلة 12 ساعة مقدماً على الأقل. يرجى اختيار وقت بعد 12 ساعة من الآن.",
    err_email: "يرجى إدخال عنوان بريد إلكتروني صالح لتأكيد الحجز.",
    swap_to_airport: "⇆ التبديل إلى: المطار ← المدينة",
    swap_to_city: "⇆ التبديل إلى: المدينة ← المطار",
    placeholder_dropoff_hotel: "اسم الفندق أو عنوان الشارع في فيينا",
    placeholder_pickup_hotel: "أدخل الفندق أو عنوان الانطلاق",
    btn_preparing: "جارٍ تجهيز الدفع الآمن…",
    btn_redirecting: "جارٍ التحويل إلى الدفع الآمن…",
    btn_pay_confirm: "ادفع وأكد الحجز",
    calc_route_wait: "جارٍ احتساب المسار والسعر…",
    err_payment_start: "تعذر بدء عملية الدفع — يرجى المحاولة مرة أخرى أو الاتصال بنا.",
    err_payment_unreachable: "تعذر الاتصال بخدمة الدفع — يرجى التحقق من اتصالك والمحاولة مجدداً.",
    cookie_text: 'نستخدم ملفات تعريف الارتباط لتحسين تجربة الحساب والحجز. بمتابعتك، فإنك توافق على <a href="{privacyUrl}">سياسة الخصوصية</a> الخاصة بنا.',
    cookie_accept: "قبول",
    cookie_reject: "رفض",
    payment_label: "الدفع",
    paid_amount: "تم الدفع — €{amount}",
    paid_plain: "تم الدفع",
    reassurance_airport: "دفع آمن بالبطاقة · انتظار مجاني للسائق حتى 60 دقيقة في المطار · إلغاء مجاني حتى 12 ساعة قبل الموعد",
    reassurance_other: "دفع آمن بالبطاقة · انتظار مجاني لمدة 15 دقيقة · إلغاء مجاني حتى 24 ساعة قبل الموعد",
    breakdown_title: "تفاصيل الأجرة والإضافات",
    breakdown_base_fare: "سعر الرحلة الأساسي",
    breakdown_child_seat: "مقعد / مقاعد أمان الأطفال",
    breakdown_promo_discount: "خصم الرمز الترويجي (WELCOME10 -10%)",
    breakdown_total_amount: "المبلغ الإجمالي للدفع",
    breakdown_included: "مشمول",
    breakdown_tolls_included: "رسوم الطرق السريعة وتصريح المرور مشمولة في الباقة"
  }
};

function currentLang() {
  const lang = (document.documentElement.lang || "en").split("-")[0];
  return I18N[lang] ? lang : "en";
}

function t(key, vars) {
  let str = I18N[currentLang()][key] || I18N.en[key] || key;
  return vars && Object.keys(vars).forEach(k => {
    str = str.replace(`{${k}}`, vars[k]);
  }), str;
}

function rootRelative(path) {
  return "en" === currentLang() ? path : "../" + path;
}

function homeBookingUrl() {
  const lang = currentLang();
  return ("en" === lang ? "/" : `/${lang}/`) + "#booking-calculator";
}

// Unambiguous Location Dictionary (Issue 1)
const KNOWN_LOCATIONS = {
  "vienna international airport": { lat: 48.1103, lon: 16.5697, label: "Vienna International Airport (VIE), Schwechat" },
  "vienna airport": { lat: 48.1103, lon: 16.5697, label: "Vienna International Airport (VIE), Schwechat" },
  "flughafen wien": { lat: 48.1103, lon: 16.5697, label: "Flughafen Wien-Schwechat (VIE)" },
  "vie": { lat: 48.1103, lon: 16.5697, label: "Vienna International Airport (VIE)" },
  "schwechat airport": { lat: 48.1103, lon: 16.5697, label: "Vienna International Airport (VIE)" },
  "vienna airport (vie)": { lat: 48.1103, lon: 16.5697, label: "Vienna International Airport (VIE)" },
  "vienna city centre": { lat: 48.2082, lon: 16.3738, label: "Vienna City Centre, 1010 Wien, Austria" },
  "vienna city center": { lat: 48.2082, lon: 16.3738, label: "Vienna City Centre, 1010 Wien, Austria" },
  "vienna center": { lat: 48.2082, lon: 16.3738, label: "Vienna City Centre, 1010 Wien, Austria" },
  "vienna": { lat: 48.2082, lon: 16.3738, label: "Vienna, Austria" },
  "wien": { lat: 48.2082, lon: 16.3738, label: "Wien, Österreich" },
  "wien zentrum": { lat: 48.2082, lon: 16.3738, label: "Wien Innere Stadt (Zentrum), Österreich" },
  "wien innenstadt": { lat: 48.2082, lon: 16.3738, label: "Wien Innere Stadt, Österreich" },
  "stephansplatz": { lat: 48.2085, lon: 16.3731, label: "Stephansplatz, 1010 Wien, Austria" },
  "vienna central station": { lat: 48.1851, lon: 16.3764, label: "Wien Hauptbahnhof, Vienna" },
  "wien hauptbahnhof": { lat: 48.1851, lon: 16.3764, label: "Wien Hauptbahnhof, Vienna" },
  "salzburg": { lat: 47.8095, lon: 13.0550, label: "Salzburg, Austria" },
  "salzburg city centre": { lat: 47.8095, lon: 13.0550, label: "Salzburg City Centre, Austria" },
  "budapest": { lat: 47.4979, lon: 19.0402, label: "Budapest, Hungary" },
  "prague": { lat: 50.0755, lon: 14.4378, label: "Prague, Czech Republic" },
  "bratislava": { lat: 48.1486, lon: 17.1077, label: "Bratislava, Slovakia" },
  "hallstatt": { lat: 47.5622, lon: 13.6493, label: "Hallstatt, Austria" },
  "graz": { lat: 47.0707, lon: 15.4395, label: "Graz, Austria" },
  "linz": { lat: 48.3069, lon: 14.2858, label: "Linz, Austria" },
  "innsbruck": { lat: 47.2692, lon: 11.4041, label: "Innsbruck, Austria" },
  "mariazell": { lat: 47.7736, lon: 15.3186, label: "Mariazell, Austria" },
  "mauthausen": { lat: 48.2411, lon: 14.5161, label: "Mauthausen, Austria" },
  "sonnentherme": { lat: 47.5003, lon: 16.5978, label: "Sonnentherme Lutzmannsburg, Austria" },
  "lutzmannsburg": { lat: 47.5003, lon: 16.5978, label: "Lutzmannsburg, Austria" },
  "munich": { lat: 48.1351, lon: 11.5820, label: "Munich, Germany" },
  "kitzbühel": { lat: 47.4464, lon: 12.3922, label: "Kitzbühel, Austria" },
  "kitzbuhel": { lat: 47.4464, lon: 12.3922, label: "Kitzbühel, Austria" }
};

function areLocationsIdentical(pickup, dropoff) {
  if (!pickup || !dropoff) return false;
  const p = pickup.toLowerCase().replace(/[^a-z0-9]/g, " ").trim();
  const d = dropoff.toLowerCase().replace(/[^a-z0-9]/g, " ").trim();
  if (p === d) return true;
  const isPAirport = /airport|flughafen|schwechat|vie\b/.test(p);
  const isDAirport = /airport|flughafen|schwechat|vie\b/.test(d);
  if (isPAirport && isDAirport) {
    const pNon = p.replace(/airport|flughafen|schwechat|vie|vienna|wien|international/g, "").trim();
    const dNon = d.replace(/airport|flughafen|schwechat|vie|vienna|wien|international/g, "").trim();
    if (!pNon && !dNon) return true;
  }
  return false;
}

function initLangSwitcher() {
  const switcher = document.getElementById("lang-switcher") || document.querySelector(".lang-switcher");
  if (!switcher) return;
  const btn = document.getElementById("lang-switcher-btn") || switcher.querySelector(".lang-switcher-btn") || switcher.querySelector("button");
  if (!btn) return;
  
  // Carry query parameters across languages (Issue 7)
  const searchStr = window.location.search;
  if (searchStr) {
    switcher.querySelectorAll(".lang-switcher-menu a").forEach(a => {
      try {
        const url = new URL(a.href, window.location.origin);
        if (url.pathname.includes("booking") || url.pathname === "/" || url.pathname.startsWith("/de")) {
          a.href = url.pathname + searchStr;
        }
      } catch (err) {}
    });
  }

  btn.addEventListener("click", e => {
    e.stopPropagation();
    const isOpen = switcher.classList.toggle("open");
    btn.setAttribute("aria-expanded", String(isOpen));
  });
  document.addEventListener("click", e => {
    switcher.contains(e.target) || (switcher.classList.remove("open"), btn.setAttribute("aria-expanded", "false"));
  });
  document.addEventListener("keydown", e => {
    "Escape" === e.key && (switcher.classList.remove("open"), btn.setAttribute("aria-expanded", "false"));
  });
}

function geocodeAddress(query, limit) {
  const norm = query.toLowerCase().trim();
  if (KNOWN_LOCATIONS[norm]) {
    return Promise.resolve([{
      label: KNOWN_LOCATIONS[norm].label,
      lat: KNOWN_LOCATIONS[norm].lat,
      lon: KNOWN_LOCATIONS[norm].lon
    }]);
  }
  
  let q = query.trim();
  if (!/(austria|österreich|vienna|wien|salzburg|budapest|prague|prag|bratislava|graz|linz|germany|deutschland|hungary|czech)/i.test(q)) {
    q += ", Austria";
  }

  const params = new URLSearchParams({
    q: q,
    format: "json",
    limit: String(limit || 1),
    countrycodes: "at,de,hu,cz,sk"
  });

  return fetch(`${NOMINATIM_URL}?${params.toString()}`, {
    headers: { "Accept-Language": "en,de" }
  }).then(r => r.ok ? r.json() : []).then(results => {
    return (results || []).map(r => ({
      label: r.display_name,
      lat: parseFloat(r.lat),
      lon: parseFloat(r.lon)
    }));
  }).catch(() => []);
}

function initAddressAutocomplete() {
  const fields = document.querySelectorAll("[data-places-field]");
  if (!fields.length) return;
  fields.forEach(input => {
    const list = document.createElement("ul");
    list.className = "geo-suggestions";
    list.hidden = true;
    input.insertAdjacentElement("afterend", list);
    input.parentElement.style.position = input.parentElement.style.position || "relative";
    let debounceTimer = null, requestId = 0;
    function closeList() {
      list.hidden = true;
      list.innerHTML = "";
    }
    input.addEventListener("input", () => {
      const query = input.value.trim();
      clearTimeout(debounceTimer);
      if (query.length < 3) return void closeList();
      debounceTimer = setTimeout(() => {
        const thisRequest = ++requestId;
        geocodeAddress(query, 5).then(results => {
          if (thisRequest === requestId) {
            if (results.length) {
              list.innerHTML = "";
              results.forEach(r => {
                const li = document.createElement("li");
                li.textContent = r.label;
                li.addEventListener("mousedown", e => {
                  e.preventDefault();
                  input.value = r.label;
                  input.dataset.lat = r.lat;
                  input.dataset.lon = r.lon;
                  closeList();
                });
                list.appendChild(li);
              });
              list.hidden = false;
            } else {
              closeList();
            }
          }
        });
      }, 400);
    });
    input.addEventListener("blur", () => setTimeout(closeList, 150));
  });
}

const FLEET_RATES = {
  sedan_business: { name: "Business Sedan (E-Class)", base: 0, perKm: 1.90, perHour: 55, maxPassengers: 3, maxLuggage: 2 },
  sedan_first: { name: "First Class Sedan (S-Class)", base: 0, perKm: 2.70, perHour: 85, maxPassengers: 3, maxLuggage: 2 },
  van_business: { name: "VIP Executive Van (V-Class)", base: 0, perKm: 2.03, perHour: 65, maxPassengers: 7, maxLuggage: 7 },
  sprinter_vip: { name: "VIP Group Minibus (Sprinter)", base: 0, perKm: null, perHour: null, maxPassengers: 16, maxLuggage: 14 },
  armored: { name: "Armored Luxury Vehicle", base: 0, perKm: null, perHour: null, maxPassengers: 3, maxLuggage: 3 }
};
const CHILD_SEAT_PRICE = 10;

const ROUTE_DATA = {
  vienna_vie: { distance: 22, duration: 25, label: "Vienna Airport (VIE) to Vienna Center" },
  vienna_salzburg: { distance: 300, duration: 180, label: "Vienna to Salzburg", fromPrice: 595 },
  vienna_hallstatt: { distance: 290, duration: 200, label: "Vienna to Hallstatt", fromPrice: 595 },
  vienna_budapest: { distance: 245, duration: 150, label: "Vienna to Budapest", fromPrice: 575 },
  vienna_prague: { distance: 330, duration: 210, label: "Vienna to Prague", fromPrice: 528 },
  vienna_bratislava: { distance: 80, duration: 60, label: "Vienna to Bratislava", fromPrice: 223 },
  vienna_graz: { distance: 200, duration: 130, label: "Vienna to Graz", fromPrice: 380 },
  vienna_innsbruck: { distance: 480, duration: 295, label: "Vienna to Innsbruck", fromPrice: 912 },
  vienna_munich: { distance: 435, duration: 270, label: "Vienna to Munich", fromPrice: 841.50 },
  vienna_mariazell: { distance: 135, duration: 110, label: "Vienna to Mariazell", fromPrice: 256.50 },
  vienna_mauthausen: { distance: 165, duration: 115, label: "Vienna to Mauthausen", fromPrice: 313.50 },
  vienna_sonnentherme: { distance: 105, duration: 80, label: "Vienna to Sonnentherme", fromPrice: 199.50 },
  vienna_linz: { distance: 185, duration: 120, label: "Vienna to Linz", fromPrice: 351.50 },
  vienna_zell_am_see: { distance: 395, duration: 255, label: "Vienna to Zell am See & Kaprun", fromPrice: 750.50 },
  vienna_kitzbuhel: { distance: 380, duration: 255, label: "Vienna to Kitzbühel", fromPrice: 722 },
  vienna_semmering: { distance: 100, duration: 75, label: "Vienna to Semmering & Rax", fromPrice: 190 },
  vienna_wachau: { distance: 90, duration: 90, label: "Vienna to Wachau Valley", fromPrice: 416 },
  vienna_sightseeing: { distance: 25, duration: 60, label: "Vienna Panoramic Sightseeing", fromPrice: 208 }
};

function formatPrice(price) {
  return Number.isInteger(price) ? String(price) : price.toFixed(2);
}

let activeResolvedRoute = null;

function resolveRouteMetrics(tab, params, pickup, dropoff) {
  activeResolvedRoute = null;
  const serviceParam = (params && typeof params.get === "function") ? (params.get("service") || "") : "";
  return fetch("/payment/quote.php", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      tab: tab,
      pickup: pickup,
      dropoff: dropoff,
      route: (params && typeof params.get === "function") ? (params.get("route") || "") : "",
      hours: (params && typeof params.get === "function") ? (params.get("hours") || "") : "",
      service: serviceParam
    })
  }).then(r => r.json().then(data => {
    if (!r.ok || !data.prices) throw { serverMessage: data.error };
    activeResolvedRoute = {
      distance: data.distance,
      duration: data.duration,
      isLocal: data.isLocal,
      basePrices: data.basePrices || data.prices,
      prices: data.prices,
      breakdowns: data.breakdowns || null,
      surcharge: data.surcharge,
      childSeatPrice: data.childSeatPrice || 10
    };
    return activeResolvedRoute;
  }));
}

function getVehicleBasePrice(vehicleKey) {
  const basePrices = activeResolvedRoute && (activeResolvedRoute.basePrices || activeResolvedRoute.prices);
  if (!basePrices || !Object.prototype.hasOwnProperty.call(basePrices, vehicleKey) || basePrices[vehicleKey] === null) return null;
  return basePrices[vehicleKey];
}

function getVehiclePrice(vehicleKey, tab, params) {
  const base = getVehicleBasePrice(vehicleKey);
  if (base === null) return null;
  const surcharge = activeResolvedRoute && activeResolvedRoute.surcharge;
  const extraSurcharge = (surcharge && !surcharge.included && surcharge.amount > 0) ? surcharge.amount : 0;
  const seatCheckbox = document.getElementById("baby-seat-checkbox");
  const seatCount = document.getElementById("child-seat-count");
  const childSeatTotal = (seatCheckbox && seatCheckbox.checked) ? (CHILD_SEAT_PRICE * (parseInt(seatCount ? seatCount.value : "1", 10) || 1)) : 0;

  const subtotal = Math.round((base + extraSurcharge + childSeatTotal) * 100) / 100;
  const promoInput = document.getElementById("booking-promo-code");
  const promoCode = promoInput ? promoInput.value.trim().toLowerCase() : "";
  if (promoCode && promoCode !== "welcome10") return null;
  const discount = promoCode === "welcome10" ? Math.round(base * 0.10 * 100) / 100 : 0;
  return Math.max(35, Math.round((subtotal - discount) * 100) / 100);
}

function initRouteMap(tab, pickup, dropoff) {
  const card = document.getElementById("route-map-card"),
        mapEl = document.getElementById("route-map"),
        statsEl = document.getElementById("route-map-stats");
  if (!card || !mapEl || !window.L || !pickup || !dropoff) return;
  if (areLocationsIdentical(pickup, dropoff)) {
    card.hidden = true;
    return;
  }

  Promise.all([geocodeAddress(pickup, 1), geocodeAddress(dropoff, 1)]).then(([pRes, dRes]) => {
    const origin = pRes[0], destination = dRes[0];
    if (!origin || !destination) return;
    const coordPath = `${origin.lon},${origin.lat};${destination.lon},${destination.lat}`;
    const routeParams = new URLSearchParams({ overview: "full", geometries: "geojson" });

    return fetch(`${OSRM_URL}/${coordPath}?${routeParams.toString()}`).then(r => r.ok ? r.json() : null).then(data => {
      const route = data && data.routes && data.routes[0];
      if (!route) return;
      card.hidden = false;
      const map = L.map(mapEl, { zoomControl: true, attributionControl: true });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 18,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
      }).addTo(map);

      const latLngs = route.geometry.coordinates.map(c => [c[1], c[0]]);
      const line = L.polyline(latLngs, { color: "#b3966b", weight: 4 }).addTo(map);
      L.marker([origin.lat, origin.lon]).addTo(map);
      L.marker([destination.lat, destination.lon]).addTo(map);
      map.invalidateSize();
      map.fitBounds(line.getBounds(), { padding: [24, 24] });

      if (statsEl) {
        const km = (route.distance / 1e3).toFixed(0);
        const mins = Math.round(route.duration / 60);
        const durationText = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} mins`;
        statsEl.textContent = `Driving route: ${km} km · about ${durationText}. Your fixed quote below covers the complete journey.`;
      }
    });
  }).catch(() => {});
}

function initNavDropdowns() {
  const dropdownParents = document.querySelectorAll(".nav-links > li.has-dropdown");
  if (dropdownParents.length === 0) return;
  dropdownParents.forEach(li => {
    li.querySelector(":scope > a").addEventListener("click", e => {
      window.matchMedia("(hover: hover)").matches || li.classList.contains("open") || (
        e.preventDefault(),
        dropdownParents.forEach(other => other.classList.remove("open")),
        li.classList.add("open")
      );
    });
  });
  document.addEventListener("click", e => {
    dropdownParents.forEach(li => {
      li.contains(e.target) || li.classList.remove("open");
    });
  });
}

function highlightActiveNav() {
  const normalize = path => (path.split("/").pop() || "index").replace(/\.html$/, "") || "index";
  const currentPath = normalize(window.location.pathname);
  document.querySelectorAll(".nav-links a, .mobile-menu-links a").forEach(link => {
    const linkPath = normalize(link.getAttribute("href").split("#")[0].split("?")[0]);
    linkPath && linkPath === currentPath && link.classList.add("active");
  });
}

function initHeaderScroll() {
  const header = document.querySelector("header");
  header && window.addEventListener("scroll", () => {
    window.scrollY > 50 ? header.classList.add("scrolled") : header.classList.remove("scrolled");
  });
}

function initMobileMenu() {
  const menuToggle = document.querySelector(".menu-toggle");
  if (!menuToggle) return;
  if (document.getElementById("mobile-menu")) return;

  const isAr = currentLang() === "ar";
  const curLang = currentLang();

  const accordionRow = (icon, label, items) => `
    <li class="has-sub">
      <button type="button" class="mobile-row mobile-sub-toggle" aria-expanded="false" aria-label="Toggle ${label}">
        <span class="mobile-row-icon"><i class="fas ${icon}"></i></span>
        <span class="mobile-row-label">${label}</span>
        <span class="chevron">&#9662;</span>
      </button>
      <ul class="mobile-submenu" hidden>
        ${items.map(([text, href]) => `<li><a href="${href}">${text}</a></li>`).join("")}
      </ul>
    </li>
  `;
  const flatRow = (icon, label, href) => `
    <li><a class="mobile-row" href="${href}">
      <span class="mobile-row-icon"><i class="fas ${icon}"></i></span>
      <span class="mobile-row-label">${label}</span>
      <i class="fas ${isAr ? "fa-chevron-left" : "fa-chevron-right"} chevron" style="font-size: 0.75rem;"></i>
    </a></li>
  `;

  const servicesItems = isAr ? [
    ["توصيل مطار فيينا", "/airport-transfer"],
    ["تنقلات خاصة في النمسا", "/austria-private-transfers"],
    ["خدمة سائق فيينا", "/chauffeur-service"],
    ["خدمة سائق بالساعة", "/hourly-chauffeur"],
    ["سائق خاص للشركات", "/corporate-chauffeur"],
    ["نقل الفعاليات والمجموعات", "/event-transportation"],
    ["أسطول السيارات الفاخرة", "/fleet"]
  ] : [
    ["Vienna Airport Transfer", "/airport-transfer"],
    ["Austria Private Transfers", "/austria-private-transfers"],
    ["Vienna Chauffeur Service", "/chauffeur-service"],
    ["Hourly Chauffeur Service", "/hourly-chauffeur"],
    ["Corporate Chauffeur", "/corporate-chauffeur"],
    ["Event & Group Transportation", "/event-transportation"],
    ["Luxury Vehicle Fleet", "/fleet"]
  ];

  // All 8 private tours matching desktop navbar
  const toursItems = isAr ? [
    ["جولة سياحية في فيينا", "/vienna-sightseeing-tour"],
    ["جولات خاصة مخصصة", "/custom-private-tours"],
    ["رحلة يومية إلى هالشتات", "/hallstatt-day-trip"],
    ["رحلة يومية إلى سالزبورغ", "/salzburg-day-trip"],
    ["رحلة يومية إلى وادي فاخاو", "/wachau-valley-day-trip"],
    ["رحلة إلى براتيسلافا", "/bratislava-day-trip"],
    ["رحلة إلى بودابست", "/budapest-day-trip"],
    ["رحلة إلى براغ", "/prague-day-trip"]
  ] : [
    ["Vienna Sightseeing Tour", "/vienna-sightseeing-tour"],
    ["Custom Private Tours", "/custom-private-tours"],
    ["Hallstatt Day Trip", "/hallstatt-day-trip"],
    ["Salzburg Day Trip", "/salzburg-day-trip"],
    ["Wachau Valley Day Trip", "/wachau-valley-day-trip"],
    ["Bratislava Day Trip", "/bratislava-day-trip"],
    ["Budapest Day Trip", "/budapest-day-trip"],
    ["Prague Day Trip", "/prague-day-trip"]
  ];

  const intercityItems = isAr ? [
    ["نظرة عامة على التنقلات", "/austria-private-transfers"],
    ["فيينا ⇋ سالزبورغ", "/vienna-salzburg-transfer"],
    ["فيينا ⇋ غراتس", "/vienna-graz-transfer"],
    ["فيينا ⇋ لينز", "/vienna-linz-transfer"],
    ["فيينا ⇋ إنسبروك", "/vienna-innsbruck-transfer"],
    ["فيينا ⇋ كيتزبوهيل", "/vienna-kitzbuhel-transfer"],
    ["فيينا ⇋ زيل أم زي وكابرون", "/vienna-zell-am-see-kaprun-transfer"],
    ["فيينا ⇋ سيميرينغ وراكس", "/vienna-semmering-rax-ski-transfer"],
    ["فيينا ⇋ بودابست", "/vienna-budapest-transfer"],
    ["فيينا ⇋ براغ", "/vienna-prague-transfer"],
    ["فيينا ⇋ براتيسلافا", "/vienna-bratislava-transfer"]
  ] : [
    ["Austria Transfers (Overview)", "/austria-private-transfers"],
    ["Vienna ⇋ Salzburg", "/vienna-salzburg-transfer"],
    ["Vienna ⇋ Graz", "/vienna-graz-transfer"],
    ["Vienna ⇋ Linz", "/vienna-linz-transfer"],
    ["Vienna ⇋ Innsbruck", "/vienna-innsbruck-transfer"],
    ["Vienna ⇋ Kitzbühel", "/vienna-kitzbuhel-transfer"],
    ["Vienna ⇋ Zell am See & Kaprun", "/vienna-zell-am-see-kaprun-transfer"],
    ["Vienna ⇋ Semmering & Rax", "/vienna-semmering-rax-ski-transfer"],
    ["Vienna ⇋ Budapest", "/vienna-budapest-transfer"],
    ["Vienna ⇋ Prague", "/vienna-prague-transfer"],
    ["Vienna ⇋ Bratislava", "/vienna-bratislava-transfer"]
  ];

  const aboutItems = isAr ? [
    ["من نحن", "/about"],
    ["المدونة ومقالات السفر", "/blog"]
  ] : [
    ["About TourlyTransfer", "/about"],
    ["Travel Insights & Blog", "/blog"]
  ];

  const overlayHtml = `
    <div class="mobile-menu-overlay" id="mobile-menu" ${isAr ? 'dir="rtl"' : ''}>
      <div class="mobile-menu-topbar">
        <a href="${homeBookingUrl().split("#")[0]}" class="logo">Tourly<span>Transfer</span></a>
        <button class="mobile-menu-close" aria-label="Close Menu">&times;</button>
      </div>
      <div class="mobile-menu-body">
        <div class="mobile-lang-bar">
          <div class="mobile-lang-label"><i class="fas fa-globe"></i> ${isAr ? "اختر اللغة" : "Select Language"}</div>
          <div class="mobile-lang-list">
            <a href="/" class="mobile-lang-btn ${curLang === 'en' ? 'active' : ''}">English</a>
            <a href="/de/" class="mobile-lang-btn ${curLang === 'de' ? 'active' : ''}">Deutsch</a>
            <a href="/fr/" class="mobile-lang-btn ${curLang === 'fr' ? 'active' : ''}">Français</a>
            <a href="/es/" class="mobile-lang-btn ${curLang === 'es' ? 'active' : ''}">Español</a>
            <a href="/it/" class="mobile-lang-btn ${curLang === 'it' ? 'active' : ''}">Italiano</a>
            <a href="/zh/" class="mobile-lang-btn ${curLang === 'zh' ? 'active' : ''}">中文</a>
            <a href="/ar/" class="mobile-lang-btn ${curLang === 'ar' ? 'active' : ''}">العربية</a>
          </div>
        </div>
        <a href="${homeBookingUrl()}" class="mobile-menu-cta"><i class="fas fa-car"></i> ${isAr ? "احجز رحلتك الخاصة" : "Book Your Transfer"}</a>
        <ul class="mobile-menu-links">
          ${accordionRow("fa-car", isAr ? "خدماتنا" : "Services", servicesItems)}
          ${accordionRow("fa-landmark", isAr ? "جولات فيينا والرحلات اليومية" : "Vienna Tours", toursItems)}
          ${accordionRow("fa-route", isAr ? "تنقلات بين المدن" : "City-to-City Transfers", intercityItems)}
          ${flatRow("fa-briefcase", isAr ? "خدمات الأعمال" : "For Business", "/business")}
          ${accordionRow("fa-users", isAr ? "من نحن والمدونة" : "About Us", aboutItems)}
        </ul>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML("beforeend", overlayHtml);
  const overlay = document.getElementById("mobile-menu");
  const closeBtn = overlay.querySelector(".mobile-menu-close");

  function closeMobileMenu() {
    overlay.classList.remove("open");
    document.body.style.overflow = "";
    document.body.classList.remove("mobile-menu-open");
  }

  menuToggle.addEventListener("click", e => {
    e.preventDefault();
    overlay.classList.add("open");
    document.body.style.overflow = "hidden";
    document.body.classList.add("mobile-menu-open");
  });

  closeBtn.addEventListener("click", (e) => {
    e.preventDefault();
    closeMobileMenu();
  });

  // Tap outside menu body closes overlay
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) {
      closeMobileMenu();
    }
  });

  // Allow natural browser navigation without WebKit event cancellation
  overlay.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", (e) => {
      const href = link.getAttribute("href");
      if (!href || href === "#" || href.startsWith("javascript:")) return;
      setTimeout(closeMobileMenu, 150);
    });
  });

  // Exclusive Accordion Interaction: One open accordion at a time
  overlay.querySelectorAll(".mobile-sub-toggle").forEach(toggle => {
    toggle.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const parentLi = toggle.closest(".has-sub");
      if (!parentLi) return;
      const submenu = parentLi.querySelector(".mobile-submenu");
      if (!submenu) return;
      const isAlreadyOpen = parentLi.classList.contains("open");

      // Auto-collapse any other open accordions
      overlay.querySelectorAll(".has-sub").forEach(other => {
        if (other !== parentLi) {
          other.classList.remove("open");
          const otherToggle = other.querySelector(".mobile-sub-toggle");
          if (otherToggle) otherToggle.setAttribute("aria-expanded", "false");
          const otherSub = other.querySelector(".mobile-submenu");
          if (otherSub) otherSub.hidden = true;
        }
      });

      // Toggle clicked accordion
      if (isAlreadyOpen) {
        parentLi.classList.remove("open");
        toggle.setAttribute("aria-expanded", "false");
        submenu.hidden = true;
      } else {
        parentLi.classList.add("open");
        toggle.setAttribute("aria-expanded", "true");
        submenu.hidden = false;
      }
    });
  });
}

function initBookingWidget() {
  const bookingForm = document.getElementById("actual-booking-form");
  if (!bookingForm) return;

  bookingForm.querySelectorAll(".form-group").forEach(group => {
    group.addEventListener("click", e => {
      const control = group.querySelector("input, select");
      control && e.target !== control && control.focus();
    });
  });

  const tabButtons = document.querySelectorAll(".tab-btn");
  const serviceTypeInput = document.getElementById("service-type");
  const routeRow = document.getElementById("route-row");
  const addressRow = document.getElementById("address-row");
  const hoursRow = document.getElementById("hours-row");
  const pickupInput = document.getElementById("pickup-addr");
  const dropoffInput = document.getElementById("dropoff-addr");
  const routeSelect = document.getElementById("route-select");
  const hoursInput = document.getElementById("hours-input");
  const swapDirectionBtn = document.getElementById("swap-direction-btn");
  const errorLine = document.getElementById("booking-error-line");

  const routeOptionPrices = {
    vienna_salzburg: 595,
    vienna_hallstatt: 595,
    vienna_budapest: 575,
    vienna_prague: 528,
    vienna_bratislava: 223,
    vienna_graz: 380,
    vienna_innsbruck: 912,
    vienna_munich: 841.50,
    vienna_mariazell: 256.50,
    vienna_mauthausen: 313.50,
    vienna_sonnentherme: 199.50,
    vienna_linz: 351.50,
    vienna_zell_am_see: 750.50,
    vienna_kitzbuhel: 722,
    vienna_semmering: 190,
    vienna_wachau: 416,
    vienna_sightseeing: 208
  };
  const extraRouteOptions = [
    ["vienna_innsbruck", "Vienna to Innsbruck"],
    ["vienna_munich", "Vienna to Munich"],
    ["vienna_mariazell", "Vienna to Mariazell"],
    ["vienna_mauthausen", "Vienna to Mauthausen"],
    ["vienna_sonnentherme", "Vienna to Sonnentherme"],
    ["vienna_linz", "Vienna to Linz"],
    ["vienna_zell_am_see", "Vienna to Zell am See & Kaprun"],
    ["vienna_kitzbuhel", "Vienna to Kitzbühel"],
    ["vienna_semmering", "Vienna to Semmering & Rax"],
    ["vienna_wachau", "Vienna to Wachau Valley"],
    ["vienna_sightseeing", "Vienna Panoramic Sightseeing"]
  ];
  extraRouteOptions.forEach(([value, label]) => {
    if (!routeSelect.querySelector(`option[value="${value}"]`)) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      routeSelect.appendChild(option);
    }
  });
  Array.from(routeSelect.options).forEach(option => {
    let baseLabel = option.textContent.replace(/\s*\([^)]*\)\s*$/, "").trim();
    baseLabel = baseLabel.replace(/\s*(?:⇋|⇆|⇄)\s*/g, " to ");
    const price = routeOptionPrices[option.value];
    if (price !== undefined) option.textContent = `${baseLabel} (one way · from €${formatPrice(price)})`;
  });

  const hourlyLabels = {
    en: ["2 Hours (minimum)", "3 Hours", "4 Hours", "6 Hours", "8 Hours (full day)", "10 Hours"],
    de: ["2 Stunden (Minimum)", "3 Stunden", "4 Stunden", "6 Stunden", "8 Stunden (ganztags)", "10 Stunden"],
    fr: ["2 heures (minimum)", "3 heures", "4 heures", "6 heures", "8 heures (journée complète)", "10 heures"],
    es: ["2 horas (mínimo)", "3 horas", "4 horas", "6 horas", "8 horas (día completo)", "10 horas"],
    it: ["2 ore (minimo)", "3 ore", "4 ore", "6 ore", "8 ore (giornata intera)", "10 ore"],
    zh: ["2小时（最低）", "3小时", "4小时", "6小时", "8小时（全天）", "10小时"],
    ar: ["ساعتان (الحد الأدنى)", "3 ساعات", "4 ساعات", "6 ساعات", "8 ساعات (يوم كامل)", "10 ساعات"]
  };
  const hourlyHours = [2, 3, 4, 6, 8, 10];
  const hourlyPrices = [110, 165, 220, 330, 440, 550];
  const labelsForLanguage = hourlyLabels[currentLang()] || hourlyLabels.en;
  const selectedHours = Number(hoursInput.value) || 3;
  hoursInput.replaceChildren();
  hourlyHours.forEach((hours, index) => {
    const option = document.createElement("option");
    option.value = String(hours);
    option.textContent = `${labelsForLanguage[index]} — €${formatPrice(hourlyPrices[index])} E-Class`;
    option.selected = hours === selectedHours || (selectedHours === 5 && hours === 6);
    hoursInput.appendChild(option);
  });

  // ── Luxury In-Place Custom Select (Fixes iOS Safari floating picker) ──
  function initCustomSelect(nativeSelect) {
    if (!nativeSelect) return null;
    if (nativeSelect.__ttCustomSelect) return nativeSelect.__ttCustomSelect;

    // Avoid double-wrapping
    if (nativeSelect.parentElement && nativeSelect.parentElement.classList.contains("tt-custom-select")) {
      return nativeSelect.__ttCustomSelect;
    }

    // Hide native select visually while keeping it alive for forms & JS
    nativeSelect.classList.add("tt-native-hidden");
    nativeSelect.setAttribute("tabindex", "-1");
    nativeSelect.setAttribute("aria-hidden", "true");

    // Wrapper
    const wrapper = document.createElement("div");
    wrapper.className = "tt-custom-select";
    nativeSelect.parentNode.insertBefore(wrapper, nativeSelect);
    wrapper.appendChild(nativeSelect);

    // Trigger button
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "tt-custom-select-trigger";
    trigger.setAttribute("role", "combobox");
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");

    const textSpan = document.createElement("span");
    textSpan.className = "tt-custom-select-text";
    trigger.appendChild(textSpan);

    const arrowSpan = document.createElement("span");
    arrowSpan.className = "tt-custom-select-arrow";
    arrowSpan.setAttribute("aria-hidden", "true");
    arrowSpan.innerHTML = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M2.5 4.5L6 8L9.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    trigger.appendChild(arrowSpan);

    wrapper.appendChild(trigger);

    // Dropdown menu
    const menu = document.createElement("div");
    menu.className = "tt-custom-select-menu";
    menu.setAttribute("role", "listbox");
    wrapper.appendChild(menu);

    function parseLabel(text) {
      let title = text || "";
      let subtitle = "";
      if (title.includes(" (") && title.endsWith(")")) {
        const idx = title.indexOf(" (");
        subtitle = title.substring(idx + 2, title.length - 1).trim();
        title = title.substring(0, idx).trim();
      } else if (title.includes(" — ")) {
        const parts = title.split(" — ");
        title = parts[0].trim();
        subtitle = parts.slice(1).join(" — ").trim();
      }
      return { title, subtitle };
    }

    function renderOptions() {
      menu.replaceChildren();
      const options = Array.from(nativeSelect.options);
      const selectedIndex = nativeSelect.selectedIndex >= 0 ? nativeSelect.selectedIndex : 0;

      options.forEach((opt, idx) => {
        const optDiv = document.createElement("div");
        const isSelected = idx === selectedIndex;
        optDiv.className = "tt-custom-select-option" + (isSelected ? " is-selected" : "");
        optDiv.setAttribute("role", "option");
        optDiv.setAttribute("data-value", opt.value);
        optDiv.setAttribute("aria-selected", isSelected ? "true" : "false");

        const { title, subtitle } = parseLabel(opt.textContent);

        const content = document.createElement("div");
        content.className = "tt-cs-opt-content";

        const titleEl = document.createElement("div");
        titleEl.className = "tt-cs-opt-title";
        titleEl.textContent = title;
        content.appendChild(titleEl);

        if (subtitle) {
          const descEl = document.createElement("div");
          descEl.className = "tt-cs-opt-desc";
          descEl.textContent = subtitle;
          content.appendChild(descEl);
        }

        optDiv.appendChild(content);

        const checkEl = document.createElement("span");
        checkEl.className = "tt-cs-opt-check";
        checkEl.setAttribute("aria-hidden", "true");
        checkEl.textContent = "✓";
        optDiv.appendChild(checkEl);

        optDiv.addEventListener("click", (e) => {
          e.stopPropagation();
          selectValue(opt.value);
          closeDropdown();
          trigger.focus();
        });

        menu.appendChild(optDiv);
      });

      updateTriggerText();
    }

    function updateTriggerText() {
      const activeOption = nativeSelect.options[nativeSelect.selectedIndex] || nativeSelect.options[0];
      textSpan.textContent = activeOption ? activeOption.textContent : "";
    }

    function selectValue(val) {
      if (nativeSelect.value !== val) {
        nativeSelect.value = val;
        nativeSelect.dispatchEvent(new Event("change", { bubbles: true }));
        nativeSelect.dispatchEvent(new Event("input", { bubbles: true }));
      }
      syncState();
    }

    function syncState() {
      updateTriggerText();
      const curVal = nativeSelect.value;
      const allOpts = menu.querySelectorAll(".tt-custom-select-option");
      allOpts.forEach(opt => {
        const match = opt.getAttribute("data-value") === curVal;
        opt.classList.toggle("is-selected", match);
        opt.setAttribute("aria-selected", match ? "true" : "false");
      });
    }

    function openDropdown() {
      document.querySelectorAll(".tt-custom-select.is-open").forEach(other => {
        if (other !== wrapper) {
          other.classList.remove("is-open");
          const otherTrigger = other.querySelector(".tt-custom-select-trigger");
          if (otherTrigger) otherTrigger.setAttribute("aria-expanded", "false");
        }
      });
      wrapper.classList.add("is-open");
      trigger.setAttribute("aria-expanded", "true");
      const activeOpt = menu.querySelector(".tt-custom-select-option.is-selected");
      if (activeOpt) {
        activeOpt.scrollIntoView({ block: "nearest" });
      }
    }

    function closeDropdown() {
      wrapper.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
    }

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      if (wrapper.classList.contains("is-open")) {
        closeDropdown();
      } else {
        openDropdown();
      }
    });

    trigger.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
        e.preventDefault();
        if (!wrapper.classList.contains("is-open")) {
          openDropdown();
        } else if (e.key === "ArrowDown") {
          const next = nativeSelect.selectedIndex + 1;
          if (next < nativeSelect.options.length) {
            selectValue(nativeSelect.options[next].value);
          }
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev = nativeSelect.selectedIndex - 1;
        if (prev >= 0) {
          selectValue(nativeSelect.options[prev].value);
        }
      } else if (e.key === "Escape") {
        closeDropdown();
      }
    });

    nativeSelect.addEventListener("change", syncState);

    const instance = {
      sync: () => {
        renderOptions();
        syncState();
      },
      close: closeDropdown,
      open: openDropdown,
      select: selectValue
    };

    nativeSelect.__ttCustomSelect = instance;

    if (window.MutationObserver) {
      const observer = new MutationObserver(() => {
        instance.sync();
      });
      observer.observe(nativeSelect, { childList: true, subtree: true, characterData: true });
    }

    renderOptions();
    return instance;
  }

  window.initCustomSelect = initCustomSelect;

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".tt-custom-select")) {
      document.querySelectorAll(".tt-custom-select.is-open").forEach(el => {
        el.classList.remove("is-open");
        const t = el.querySelector(".tt-custom-select-trigger");
        if (t) t.setAttribute("aria-expanded", "false");
      });
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      document.querySelectorAll(".tt-custom-select.is-open").forEach(el => {
        el.classList.remove("is-open");
        const t = el.querySelector(".tt-custom-select-trigger");
        if (t) t.setAttribute("aria-expanded", "false");
      });
    }
  });

  if (routeSelect) initCustomSelect(routeSelect);
  if (hoursInput) initCustomSelect(hoursInput);

  function showBookingError(msg) {
    errorLine.textContent = msg;
    errorLine.hidden = false;
  }
  function clearBookingError() {
    errorLine.hidden = true;
  }

  let activeTab = "airport";

  function switchToTab(tabKey) {
    const button = [...tabButtons].find(b => b.dataset.tab === tabKey);
    if (!button) return;
    tabButtons.forEach(btn => btn.classList.remove("active"));
    button.classList.add("active");
    activeTab = tabKey;
    clearBookingError();

    // Close any open custom select menus when switching tabs
    document.querySelectorAll(".tt-custom-select.is-open").forEach(el => {
      el.classList.remove("is-open");
      const tr = el.querySelector(".tt-custom-select-trigger");
      if (tr) tr.setAttribute("aria-expanded", "false");
    });

    const swapParent = swapDirectionBtn ? swapDirectionBtn.parentElement : null;

    if ("airport" === activeTab) {
      serviceTypeInput.value = "Airport Transfer";
      routeRow.style.display = "none";
      addressRow.style.display = "grid";
      hoursRow.style.display = "none";
      pickupInput.value = "Vienna International Airport";
      pickupInput.placeholder = "";
      dropoffInput.value = "";
      dropoffInput.placeholder = t("placeholder_dropoff_hotel");
      if (swapDirectionBtn) {
        swapDirectionBtn.style.display = "inline-block";
        swapDirectionBtn.classList.remove("is-hidden");
        swapDirectionBtn.textContent = t("swap_to_city");
      }
      if (swapParent) {
        swapParent.style.display = "block";
        swapParent.classList.remove("is-hidden");
      }
    } else if ("intercity" === activeTab) {
      serviceTypeInput.value = "City-to-City";
      routeRow.style.display = "block";
      addressRow.style.display = "none";
      hoursRow.style.display = "none";
      if (swapDirectionBtn) {
        swapDirectionBtn.style.display = "none";
        swapDirectionBtn.classList.add("is-hidden");
      }
      if (swapParent) {
        swapParent.style.display = "none";
        swapParent.classList.add("is-hidden");
      }
      if (routeSelect && routeSelect.__ttCustomSelect) {
        routeSelect.__ttCustomSelect.sync();
      }
    } else if ("hourly" === activeTab) {
      serviceTypeInput.value = "Hourly Hire";
      routeRow.style.display = "none";
      addressRow.style.display = "grid";
      hoursRow.style.display = "block";
      pickupInput.value = "";
      pickupInput.placeholder = t("placeholder_pickup_hotel");
      dropoffInput.value = "Hourly Disposal";
      if (swapDirectionBtn) {
        swapDirectionBtn.style.display = "none";
        swapDirectionBtn.classList.add("is-hidden");
      }
      if (swapParent) {
        swapParent.style.display = "none";
        swapParent.classList.add("is-hidden");
      }
      if (hoursInput && hoursInput.__ttCustomSelect) {
        hoursInput.__ttCustomSelect.sync();
      }
    }
  }

  swapDirectionBtn.addEventListener("click", () => {
    if (/airport|flughafen|vie\b/i.test(pickupInput.value)) {
      const cityValue = dropoffInput.value;
      pickupInput.value = cityValue;
      pickupInput.placeholder = t("placeholder_pickup_hotel");
      dropoffInput.value = "Vienna International Airport";
      dropoffInput.placeholder = "";
      swapDirectionBtn.textContent = t("swap_to_airport");
    } else {
      const cityValue = pickupInput.value;
      pickupInput.value = "Vienna International Airport";
      pickupInput.placeholder = "";
      dropoffInput.value = cityValue;
      dropoffInput.placeholder = t("placeholder_dropoff_hotel");
      swapDirectionBtn.textContent = t("swap_to_city");
    }
    clearBookingError();
  });

  tabButtons.forEach(button => {
    button.addEventListener("click", e => {
      e.preventDefault();
      switchToTab(button.dataset.tab);
    });
  });

  // Restore journey details from URL parameters (Issue 3 & Issue 5)
  const fullSearch = window.location.search || (window.location.hash.includes("?") ? "?" + window.location.hash.split("?")[1] : "");
  const initialParams = new URLSearchParams(fullSearch);
  const initialTab = initialParams.get("tab");
  const initialRoute = initialParams.get("route");
  const initialPickup = initialParams.get("pickup");
  const initialDropoff = initialParams.get("dropoff");
  const initialHours = initialParams.get("hours");
  const initialDate = initialParams.get("date");
  const initialTime = initialParams.get("time");
  let selectedVehicleParam = initialParams.get("vehicle") || initialParams.get("fleet");

  // Handle Fleet card links (?vehicle=...#booking-calculator or /#booking-calculator?vehicle=...) smoothly on same page
  document.querySelectorAll('a[href*="booking-calculator"][href*="vehicle="]').forEach(link => {
    link.addEventListener("click", e => {
      try {
        const u = new URL(link.href, window.location.href);
        if (u.pathname !== window.location.pathname && u.pathname !== "/") return;
        const v = u.searchParams.get("vehicle") || (u.hash.includes("?") ? new URLSearchParams(u.hash.split("?")[1]).get("vehicle") : "");
        if (!v) return;
        e.preventDefault();
        selectedVehicleParam = v;
        if (window.history && window.history.replaceState) {
          window.history.replaceState(null, "", `?vehicle=${encodeURIComponent(v)}#booking-calculator`);
        }
        const calcEl = document.getElementById("booking-calculator");
        if (calcEl) {
          calcEl.scrollIntoView({ behavior: "smooth", block: "center" });
          calcEl.style.transition = "box-shadow 0.35s ease";
          calcEl.style.boxShadow = "0 0 0 3px #D4AF37, 0 18px 40px rgba(24, 5, 20, 0.25)";
          setTimeout(() => { calcEl.style.boxShadow = ""; }, 1800);
        }
      } catch (err) {}
    });
  });

  if (initialTab && ["airport", "intercity", "hourly"].includes(initialTab)) {
    switchToTab(initialTab);
    if ("intercity" === initialTab && initialRoute && routeSelect && routeSelect.querySelector(`option[value="${initialRoute}"]`)) {
      routeSelect.value = initialRoute;
      if (routeSelect.__ttCustomSelect) routeSelect.__ttCustomSelect.sync();
    }
    if (initialPickup && pickupInput) pickupInput.value = initialPickup;
    if (initialDropoff && dropoffInput) dropoffInput.value = initialDropoff;
    if (initialHours && hoursInput) {
      hoursInput.value = initialHours;
      if (hoursInput.__ttCustomSelect) hoursInput.__ttCustomSelect.sync();
    }
  }

  const dateInput = document.getElementById("pickup-date");
  const timeInput = document.getElementById("pickup-time");

  function toDateStr(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  const MIN_ADVANCE_MS = 12 * 60 * 60 * 1000; // Minimum 12 hours advance booking

  function getMinPickupTime() {
    return new Date(Date.now() + MIN_ADVANCE_MS);
  }

  function parseLocalDateTime(dVal, tVal) {
    if (!dVal || !tVal) return null;
    const dParts = dVal.split("-").map(Number);
    const tParts = tVal.split(":").map(Number);
    if (dParts.length !== 3 || tParts.length < 2) return null;
    const dateObj = new Date(dParts[0], dParts[1] - 1, dParts[2], tParts[0], tParts[1], 0, 0);
    return isNaN(dateObj.getTime()) ? null : dateObj;
  }

  function isValidNotice(dVal, tVal) {
    const dt = parseLocalDateTime(dVal, tVal);
    if (!dt) return false;
    return dt.getTime() >= getMinPickupTime().getTime();
  }

  const minPickup = getMinPickupTime();
  dateInput.min = toDateStr(minPickup);

  if (initialDate && initialTime && isValidNotice(initialDate, initialTime)) {
    dateInput.value = initialDate;
    timeInput.value = initialTime;
  } else {
    // Default pickup: exactly 12 hours from now, rounded up to next 15 minutes
    const defaultPickup = new Date(Date.now() + MIN_ADVANCE_MS);
    const remMinutes = defaultPickup.getMinutes() % 15;
    if (remMinutes !== 0) {
      defaultPickup.setMinutes(defaultPickup.getMinutes() + (15 - remMinutes), 0, 0);
    } else {
      defaultPickup.setSeconds(0, 0);
    }
    dateInput.value = toDateStr(defaultPickup);
    timeInput.value = `${String(defaultPickup.getHours()).padStart(2, "0")}:${String(defaultPickup.getMinutes()).padStart(2, "0")}`;
  }

  function checkNoticeNotice() {
    if (!dateInput.value || !timeInput.value) return;
    if (!isValidNotice(dateInput.value, timeInput.value)) {
      showBookingError(t("err_min_notice_12h"));
    } else {
      clearBookingError();
    }
  }

  dateInput.addEventListener("change", checkNoticeNotice);
  timeInput.addEventListener("change", checkNoticeNotice);
  dateInput.addEventListener("input", checkNoticeNotice);
  timeInput.addEventListener("input", checkNoticeNotice);

  [pickupInput, dropoffInput, routeSelect, hoursInput].forEach(input => {
    input && input.addEventListener("input", clearBookingError);
  });

  bookingForm.addEventListener("submit", e => {
    e.preventDefault();
    const dateVal = dateInput.value;
    const timeVal = timeInput.value;

    if ("airport" === activeTab && "" === dropoffInput.value.trim()) return void showBookingError(t("err_dropoff"));
    if ("hourly" === activeTab && "" === pickupInput.value.trim()) return void showBookingError(t("err_pickup"));

    // Reject identical locations (Issue 2)
    if ("airport" === activeTab && areLocationsIdentical(pickupInput.value, dropoffInput.value)) {
      return void showBookingError(t("err_identical_locations"));
    }

    if (!dateVal || !timeVal) return void showBookingError(t("err_datetime"));
    if (new Date(`${dateVal}T${timeVal}`) < new Date()) return void showBookingError(t("err_time_past"));
    if (!isValidNotice(dateVal, timeVal)) return void showBookingError(t("err_min_notice_12h"));

    clearBookingError();

    let pickupText = pickupInput.value;
    let dropoffText = dropoffInput.value;

    if ("intercity" === activeTab) {
      const selectedOption = routeSelect.options[routeSelect.selectedIndex];
      const optText = selectedOption.text;
      // Route labels use "⇋" ("Wien ⇋ Graz"), "&" or " to "
      const parts = optText.split(/\s+(?:⇋|⇆|⇄|&|\bto\b|->|—)\s+/i);
      pickupText = parts[0] ? parts[0].trim() : "Vienna";
      dropoffText = parts[1] ? parts[1].replace(/\(.*?\)/g, "").trim() : "Destination";
    }

    const params = new URLSearchParams({
      tab: activeTab,
      service: serviceTypeInput.value,
      pickup: pickupText,
      dropoff: dropoffText,
      date: dateVal,
      time: timeVal
    });

    if ("intercity" === activeTab) params.set("route", routeSelect.value);
    if ("hourly" === activeTab) params.set("hours", hoursInput.value);
    if (selectedVehicleParam) params.set("vehicle", selectedVehicleParam);

    const bookingTarget = currentLang() === "de" ? "/de/booking" : "booking";
    window.location.href = `${bookingTarget}?${params.toString()}`;
  });
}

function initVehicleSelectionPage() {
  const summaryEl = document.getElementById("journey-summary");
  if (!summaryEl) return;

  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  const pickup = params.get("pickup");
  const dropoff = params.get("dropoff");
  const date = params.get("date");
  const time = params.get("time");

  // If vehicle chosen from CTA without journey parameters (Issue 5), forward to calculator with vehicle
  if (!(tab && pickup && date && time)) {
    const rawFleet = params.get("fleet") || params.get("vehicle");
    const vTarget = rawFleet === "s-class" ? "sedan_first" : (rawFleet === "v-class" ? "van_business" : (rawFleet === "e-class" ? "sedan_business" : rawFleet));
    const redirectUrl = homeBookingUrl() + (vTarget ? `?vehicle=${vTarget}` : "");
    return void (window.location.href = redirectUrl);
  }

  // Dynamic back link carries all current parameters (Issue 3)
  const backLinks = document.querySelectorAll(".booking-step-back");
  backLinks.forEach(b => {
    b.href = (currentLang() === "de" ? "/de/" : "/") + "#booking-calculator?" + params.toString();
  });

  const dateLabel = new Date(`${date}T${time}`).toLocaleDateString(currentLang() === "de" ? "de-AT" : "en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  const routeLabel = `${pickup} → ${dropoff}`;
  summaryEl.textContent = `${routeLabel} · ${dateLabel} at ${time}`;

  const vehicleCards = document.querySelectorAll("#vehicle-cards .vehicle-card");
  const flightRow = document.getElementById("flight-row");
  const estDistance = document.getElementById("est-distance");
  const estDuration = document.getElementById("est-duration");
  const estPrice = document.getElementById("est-price-val");
  const requestBtn = document.getElementById("request-booking-btn");
  const errorLine = document.getElementById("booking-error-line");
  const emailInput = document.getElementById("booking-email");
  const exactPickupInput = document.getElementById("exact-pickup-addr");
  const exactDropoffInput = document.getElementById("exact-dropoff-addr");
  const exactDropoffGroup = document.getElementById("exact-dropoff-group");
  const passengerNameInput = document.getElementById("passenger-name");
  const passengerPhoneInput = document.getElementById("passenger-phone");
  const luggageNotesInput = document.getElementById("luggage-notes");
  const childSeatPanel = document.getElementById("child-seat-panel");
  const childSeatType = document.getElementById("child-seat-type");
  const childSeatDetailsInput = document.getElementById("child-seat-details-input");
  const babySeatCheckbox = document.getElementById("baby-seat-checkbox");
  const childSeatCountSelect = document.createElement("select");
  childSeatCountSelect.id = "child-seat-count";
  childSeatCountSelect.setAttribute("aria-label", "Number of child safety seats");
  childSeatCountSelect.innerHTML = Array.from({ length: 16 }, (_, index) =>
    `<option value="${index + 1}">${index + 1} child seat${index ? "s" : ""} (€${formatPrice(CHILD_SEAT_PRICE)} each)</option>`
  ).join("");
  const childSeatCountLabel = document.createElement("label");
  childSeatCountLabel.htmlFor = "child-seat-count";
  childSeatCountLabel.textContent = "Number of child seats";
  childSeatCountLabel.style.cssText = "font-size: 0.78rem; font-weight: 600; display: block; margin: 0.25rem 0;";
  if (childSeatPanel && childSeatDetailsInput) {
    childSeatPanel.insertBefore(childSeatCountLabel, childSeatDetailsInput);
    childSeatPanel.insertBefore(childSeatCountSelect, childSeatDetailsInput);
    if (childSeatType && window.initCustomSelect) window.initCustomSelect(childSeatType);
    if (childSeatCountSelect && window.initCustomSelect) window.initCustomSelect(childSeatCountSelect);
  }
  const reassuranceEl = document.getElementById("booking-reassurance");
  const promoGroup = document.createElement("div");
  promoGroup.className = "form-group";
  promoGroup.innerHTML = '<label for="booking-promo-code">Promo code (optional)</label><input id="booking-promo-code" type="text" autocomplete="off" placeholder="WELCOME10 for 10% off">';
  const emailGroup = emailInput.closest(".form-group");
  if (emailGroup) emailGroup.insertAdjacentElement("afterend", promoGroup);
  const promoInput = promoGroup.querySelector("#booking-promo-code");

  flightRow.style.display = "airport" === tab ? "block" : "none";
  if ("hourly" === tab && exactDropoffGroup) {
    exactDropoffGroup.style.display = "none";
  }

  // Pre-fill exact addresses if available
  if (exactPickupInput && !exactPickupInput.value) {
    exactPickupInput.value = pickup.includes("⇋") ? pickup.split("⇋")[0].trim() : pickup;
  }
  if (exactDropoffInput && !exactDropoffInput.value && "hourly" !== tab) {
    exactDropoffInput.value = dropoff === "Destination" ? "" : dropoff;
  }

  // Authoritative Reassurance Text (Issues 9 & 10)
  if (reassuranceEl) {
    reassuranceEl.textContent = ("airport" === tab) ? t("reassurance_airport") : t("reassurance_other");
  }

  // Baby seat panel toggle (Issue 4)
  if (babySeatCheckbox && childSeatPanel) {
    babySeatCheckbox.addEventListener("change", () => {
      childSeatPanel.style.display = babySeatCheckbox.checked ? "block" : "none";
      renderVehicleCardPrices();
      renderEstimate();
    });
  }
  childSeatCountSelect.addEventListener("change", () => {
    renderVehicleCardPrices();
    renderEstimate();
  });

  // Reject identical locations (Issue 2)
  if (areLocationsIdentical(pickup, dropoff)) {
    errorLine.textContent = t("err_identical_locations");
    errorLine.hidden = false;
    requestBtn.disabled = true;
    estDistance.textContent = "0 km";
    estDuration.textContent = "0 min";
    estPrice.textContent = "--";
    return;
  }

  let passengersValue = 1, luggageValue = 1;
  const passengersValueEl = document.getElementById("passengers-value");
  const luggageValueEl = document.getElementById("luggage-value");
  const vehicleCardsList = Array.from(vehicleCards);
  vehicleCardsList.forEach(card => {
    const info = card.querySelector(".vehicle-card-info");
    if (!info) return;
    info.innerHTML = info.innerHTML.replace("E-Class", "E-Class / EQE").replace("S-Class", "S-Class / EQS");
  });

  function bindStepper(decId, incId, valueEl, min, max, onChange) {
    const decBtn = document.getElementById(decId), incBtn = document.getElementById(incId);
    let value = parseInt(valueEl.textContent, 10) || min;
    function render() {
      valueEl.textContent = value;
      decBtn.disabled = value <= min;
      incBtn.disabled = value >= max;
      onChange(value);
    }
    decBtn.addEventListener("click", () => {
      value > min && (value--, render());
    });
    incBtn.addEventListener("click", () => {
      value < max && (value++, render());
    });
    render();
  }

  passengersValueEl && bindStepper("passengers-decrement", "passengers-increment", passengersValueEl, 1, 16, v => passengersValue = v);
  luggageValueEl && bindStepper("luggage-decrement", "luggage-increment", luggageValueEl, 0, 14, v => luggageValue = v);

  // Carry vehicle class selection (Issue 5)
  let selectedVehicle = "sedan_business";
  const rawParamVehicle = params.get("vehicle") || params.get("fleet");
  if (rawParamVehicle) {
    const mapFleet = {
      "s-class": "sedan_first",
      "v-class": "van_business",
      "sprinter": "sprinter_vip",
      "sprinter_vip": "sprinter_vip",
      "armored": "armored",
      "e-class": "sedan_business",
      "eqe": "sedan_business",
      "eqs": "sedan_first",
      "sedan_first": "sedan_first",
      "van_business": "van_business",
      "sedan_business": "sedan_business"
    };
    if (mapFleet[rawParamVehicle]) selectedVehicle = mapFleet[rawParamVehicle];
  }

  function renderVehicleCardsSelection() {
    vehicleCardsList.forEach(c => {
      const isSelected = c.dataset.vehicle === selectedVehicle;
      c.classList.toggle("selected", isSelected);
      c.setAttribute("aria-checked", isSelected ? "true" : "false");
    });
  }

  function renderVehicleCardPrices() {
    vehicleCardsList.forEach(card => {
      const basePrice = getVehicleBasePrice(card.dataset.vehicle);
      const priceEl = card.querySelector("[data-price]");
      const oldTag = card.querySelector(".vehicle-card-surcharge-tag");
      if (oldTag) oldTag.remove();
      if (!priceEl) return;
      if (basePrice === null) {
        priceEl.textContent = "–";
        return;
      }
      priceEl.textContent = `€${formatPrice(basePrice)}`;
    });
  }

  function renderEstimate() {
    const breakdownEl = document.getElementById("booking-fare-breakdown");
    const surchargeEl = document.getElementById("estimate-surcharge-info");
    if (!activeResolvedRoute) {
      estDistance.textContent = "--";
      estDuration.textContent = "--";
      estPrice.textContent = "--";
      if (breakdownEl) breakdownEl.style.display = "none";
      if (surchargeEl) surchargeEl.style.display = "none";
      return;
    }
    const totalPrice = getVehiclePrice(selectedVehicle, tab, params);
    const basePrice = getVehicleBasePrice(selectedVehicle);
    estDistance.textContent = `${activeResolvedRoute.distance} km`;
    const hrs = Math.floor(activeResolvedRoute.duration / 60);
    const mins = activeResolvedRoute.duration % 60;
    estDuration.textContent = hrs > 0 ? `${hrs}h ${mins}m` : `${mins} mins`;
    estPrice.textContent = null !== totalPrice ? formatPrice(totalPrice) : "--";
    const invalidPromo = promoInput.value.trim() && promoInput.value.trim().toLowerCase() !== "welcome10";
    requestBtn.disabled = null === totalPrice;
    requestBtn.textContent = invalidPromo ? "Check promo code" : t("btn_pay_confirm");

    if (breakdownEl && basePrice !== null) {
      const vName = FLEET_RATES[selectedVehicle] ? FLEET_RATES[selectedVehicle].name : selectedVehicle;
      const vehicleNameEl = document.getElementById("breakdown-vehicle-name");
      if (vehicleNameEl) vehicleNameEl.textContent = vName;

      const baseLabelEl = document.getElementById("breakdown-base-label");
      if (baseLabelEl) {
        baseLabelEl.textContent = `${t("breakdown_base_fare")} (${activeResolvedRoute.distance} km)`;
      }
      const baseValEl = document.getElementById("breakdown-base-val");
      if (baseValEl) baseValEl.textContent = `€${formatPrice(basePrice)}`;

      // Surcharge Row (Separate itemized line)
      const surchargeGroup = document.getElementById("breakdown-surcharge-group");
      const surchargeNameEl = document.getElementById("breakdown-surcharge-name");
      const surchargeValEl = document.getElementById("breakdown-surcharge-val");
      const surchargeDetailsEl = document.getElementById("breakdown-surcharge-details");

      if (activeResolvedRoute.surcharge) {
        const sc = activeResolvedRoute.surcharge;
        if (surchargeNameEl) surchargeNameEl.textContent = sc.name || "Cross-Border Surcharge";
        if (sc.included) {
          if (surchargeValEl) {
            surchargeValEl.textContent = t("breakdown_included") || "Included";
            surchargeValEl.style.color = "#15803d";
          }
          if (surchargeDetailsEl) surchargeDetailsEl.textContent = sc.details || t("breakdown_tolls_included");
        } else {
          if (surchargeValEl) {
            surchargeValEl.textContent = `+€${formatPrice(sc.amount)}`;
            surchargeValEl.style.color = "#b45309";
          }
          if (surchargeDetailsEl) surchargeDetailsEl.textContent = sc.details || "";
        }
        if (surchargeGroup) surchargeGroup.style.display = "block";
      } else if (surchargeGroup) {
        surchargeGroup.style.display = "none";
      }

      // Child Safety Seat Row (Separate itemized line)
      const childSeatRow = document.getElementById("breakdown-childseat-row");
      const childSeatLabelEl = document.getElementById("breakdown-childseat-label");
      const childSeatValEl = document.getElementById("breakdown-childseat-val");
      const seatCheckbox = document.getElementById("baby-seat-checkbox");
      const seatCount = document.getElementById("child-seat-count");
      if (seatCheckbox && seatCheckbox.checked) {
        const count = parseInt(seatCount ? seatCount.value : "1", 10) || 1;
        const seatTotal = CHILD_SEAT_PRICE * count;
        if (childSeatLabelEl) childSeatLabelEl.textContent = `${t("breakdown_child_seat")} (${count}x)`;
        if (childSeatValEl) childSeatValEl.textContent = `+€${formatPrice(seatTotal)}`;
        if (childSeatRow) childSeatRow.style.display = "flex";
      } else if (childSeatRow) {
        childSeatRow.style.display = "none";
      }

      // Promo Discount Row (Separate itemized line)
      const promoRow = document.getElementById("breakdown-promo-row");
      const promoValEl = document.getElementById("breakdown-promo-val");
      const promoCode = promoInput ? promoInput.value.trim().toLowerCase() : "";
      if (promoCode === "welcome10" && totalPrice !== null) {
        const discount = Math.round(basePrice * 10) / 100;
        if (promoValEl) promoValEl.textContent = `-€${formatPrice(discount)}`;
        if (promoRow) promoRow.style.display = "flex";
      } else if (promoRow) {
        promoRow.style.display = "none";
      }

      // Total Final Amount Row
      const totalValEl = document.getElementById("breakdown-total-val");
      if (totalValEl) totalValEl.textContent = null !== totalPrice ? formatPrice(totalPrice) : "--";

      breakdownEl.style.display = "block";
    }
  }

  if (promoInput) {
    promoInput.addEventListener("input", () => {
      renderVehicleCardPrices();
      renderEstimate();
    });
  }

  vehicleCardsList.forEach(card => {
    card.addEventListener("click", () => {
      selectedVehicle = card.dataset.vehicle;
      renderVehicleCardsSelection();
      renderEstimate();
    });
  });

  renderVehicleCardsSelection();

  // Show pending quote while routing is calculating (Issue 1)
  estPrice.textContent = "--";
  requestBtn.disabled = true;
  requestBtn.textContent = t("calc_route_wait");

  resolveRouteMetrics(tab, params, pickup, dropoff).then(() => {
    renderVehicleCardPrices();
    renderEstimate();
    initRouteMap(tab, pickup, dropoff);
  }).catch(err => {
    // No quote, no booking: never let checkout charge a price the customer hasn't seen
    renderVehicleCardPrices();
    renderEstimate();
    errorLine.textContent = (err && err.serverMessage) || t("err_payment_unreachable");
    errorLine.hidden = false;
    requestBtn.textContent = t("btn_pay_confirm");
  });

  requestBtn.addEventListener("click", () => {
    if (promoInput.value.trim() && promoInput.value.trim().toLowerCase() !== "welcome10") {
      errorLine.textContent = "Invalid promo code. Use WELCOME10 for 10% off.";
      errorLine.hidden = false;
      promoInput.focus();
      return;
    }
    if (getVehiclePrice(selectedVehicle, tab, params) === null) {
      errorLine.textContent = t("err_payment_unreachable");
      errorLine.hidden = false;
      return;
    }
    const selectedVehicleRates = FLEET_RATES[selectedVehicle];
    if (passengersValue > selectedVehicleRates.maxPassengers || luggageValue > selectedVehicleRates.maxLuggage) {
      errorLine.textContent = `This vehicle holds up to ${selectedVehicleRates.maxPassengers} passengers and ${selectedVehicleRates.maxLuggage} bags. Please adjust the passenger or luggage count, or choose another vehicle.`;
      errorLine.hidden = false;
      return;
    }
    if (babySeatCheckbox && babySeatCheckbox.checked && parseInt(childSeatCountSelect.value, 10) > passengersValue) {
      errorLine.textContent = "The number of child seats cannot exceed the passenger count.";
      errorLine.hidden = false;
      childSeatCountSelect.focus();
      return;
    }
    const selectedPickup = new Date(`${date}T${time}`);
    if (selectedPickup < new Date()) {
      errorLine.textContent = t("err_time_past_2");
      errorLine.hidden = false;
      return;
    }
    if (selectedPickup < new Date(Date.now() + 12 * 60 * 60 * 1000)) {
      errorLine.textContent = t("err_min_notice_12h");
      errorLine.hidden = false;
      return;
    }

    // Validate operational details (Issue 4)
    const exactPickupVal = exactPickupInput ? exactPickupInput.value.trim() : pickup;
    const exactDropoffVal = exactDropoffInput ? exactDropoffInput.value.trim() : dropoff;
    const passengerName = passengerNameInput ? passengerNameInput.value.trim() : "";
    const passengerPhone = passengerPhoneInput ? passengerPhoneInput.value.trim() : "";

    if (!exactPickupVal) {
      errorLine.textContent = t("err_pickup_addr");
      errorLine.hidden = false;
      exactPickupInput && exactPickupInput.focus();
      return;
    }
    if ("hourly" !== tab && !exactDropoffVal) {
      errorLine.textContent = t("err_dropoff_addr");
      errorLine.hidden = false;
      exactDropoffInput && exactDropoffInput.focus();
      return;
    }
    if (!passengerName) {
      errorLine.textContent = t("err_name");
      errorLine.hidden = false;
      passengerNameInput && passengerNameInput.focus();
      return;
    }
    if (!passengerPhone || passengerPhone.length < 6) {
      errorLine.textContent = t("err_phone");
      errorLine.hidden = false;
      passengerPhoneInput && passengerPhoneInput.focus();
      return;
    }

    const email = emailInput.value.trim();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errorLine.textContent = t("err_email");
      errorLine.hidden = false;
      emailInput.focus();
      return;
    }

    errorLine.hidden = true;
    const flightNum = document.getElementById("flight-num")?.value.trim() || "";
    const childDetails = babySeatCheckbox && babySeatCheckbox.checked ? 
      `${childSeatType ? childSeatType.value : "standard"} (${childSeatDetailsInput ? childSeatDetailsInput.value.trim() : ""})` : "";
    const luggageNotes = luggageNotesInput ? luggageNotesInput.value.trim() : "";

    requestBtn.disabled = true;
    requestBtn.classList.add("is-submitting");
    requestBtn.textContent = t("btn_preparing");

    fetch("/payment/create-checkout-session.php", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tab: tab,
        vehicle: selectedVehicle,
        route: params.get("route") || "",
        hours: params.get("hours") || "",
        service: params.get("service") || "Airport Transfer",
        pickup: pickup,
        dropoff: dropoff,
        pickupExact: exactPickupVal,
        dropoffExact: exactDropoffVal,
        date: date,
        time: time,
        flight: flightNum,
        name: passengerName,
        phone: passengerPhone,
        email: email,
        passengers: passengersValue,
        luggage: luggageValue,
        babySeat: !!(babySeatCheckbox && babySeatCheckbox.checked),
        childSeatCount: babySeatCheckbox && babySeatCheckbox.checked ? parseInt(childSeatCountSelect.value, 10) || 1 : 0,
        childSeatDetails: childDetails,
        luggageNotes: luggageNotes,
        promoCode: promoInput.value.trim()
      })
    }).then(r => r.json().then(data => ({ ok: r.ok, data: data }))).then(({ ok, data }) => {
      if (ok && data && data.url) {
        requestBtn.textContent = t("btn_redirecting");
        window.location.href = data.url;
        return;
      }
      if (["localhost", "127.0.0.1"].includes(location.hostname) && data && false === data.enabled) {
        const successUrl = `booking-success?service=${encodeURIComponent(params.get("service") || "Airport Transfer")}&vehicle=${encodeURIComponent(FLEET_RATES[selectedVehicle]?.name || selectedVehicle)}&pickup=${encodeURIComponent(exactPickupVal)}&dropoff=${encodeURIComponent(exactDropoffVal)}&date=${encodeURIComponent(date)}&time=${encodeURIComponent(time)}&email=${encodeURIComponent(email)}&name=${encodeURIComponent(passengerName)}&phone=${encodeURIComponent(passengerPhone)}&passengers=${encodeURIComponent(passengersValue)}&luggage=${encodeURIComponent(luggageValue)}&babySeat=${encodeURIComponent(babySeatCheckbox && babySeatCheckbox.checked ? "yes" : "no")}&price=${encodeURIComponent(getVehiclePrice(selectedVehicle, tab, params) || "")}`;
        window.location.href = successUrl;
        return;
      }
      errorLine.textContent = (data && data.error) || t("err_payment_start");
      errorLine.hidden = false;
      requestBtn.disabled = false;
      requestBtn.classList.remove("is-submitting");
      requestBtn.textContent = t("btn_pay_confirm");
    }).catch(() => {
      errorLine.textContent = t("err_payment_unreachable");
      errorLine.hidden = false;
      requestBtn.disabled = false;
      requestBtn.classList.remove("is-submitting");
      requestBtn.textContent = t("btn_pay_confirm");
    });
  });
}

function initFleetFilter() {
  const filterBtns = document.querySelectorAll(".filter-btn");
  const fleetCards = document.querySelectorAll(".fleet-card");
  if (!filterBtns.length || !fleetCards.length) return;
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const filter = btn.dataset.filter;
      fleetCards.forEach(card => {
        const matches = ("all" === filter || card.dataset.category === filter);
        if (matches) {
          card.classList.remove("is-hidden");
          card.style.removeProperty("display");
          card.style.animation = "fadeIn 0.4s ease forwards";
        } else {
          card.classList.add("is-hidden");
          card.style.setProperty("display", "none", "important");
        }
      });
    });
  });
}

function initTestimonials() {
  const slides = document.querySelectorAll(".testimonial-slide"),
        dots = document.querySelectorAll(".slider-dots .dot");
  if (0 === slides.length) return;
  let interval, currentIdx = 0;
  function showSlide(idx) {
    slides.forEach(s => s.classList.remove("active"));
    dots.forEach(d => d.classList.remove("active"));
    slides[idx].classList.add("active");
    dots[idx] && dots[idx].classList.add("active");
    currentIdx = idx;
  }
  function startAutoplay() {
    interval = setInterval(() => {
      showSlide((currentIdx + 1) % slides.length);
    }, 6e3);
  }
  dots.forEach((dot, idx) => {
    dot.addEventListener("click", () => {
      showSlide(idx);
      clearInterval(interval);
      startAutoplay();
    });
  });
  showSlide(0);
  startAutoplay();
}

function initBookingSuccessPage() {
  if (!document.getElementById("success-summary-panel")) return;
  const params = new URLSearchParams(window.location.search);
  const service = params.get("service") || "Airport Transfer";
  const vehicle = params.get("vehicle") || "Luxury Sedan";
  const pickup = params.get("pickup") || "Vienna Center";
  const dropoff = params.get("dropoff") || "Vienna Airport (VIE)";
  const date = params.get("date") || "";
  const time = params.get("time") || "";
  const price = params.get("price") || "";
  const flight = params.get("flight") || "";
  const passengers = params.get("passengers") || "";
  const luggage = params.get("luggage") || "";
  const babySeat = params.get("babySeat") || "";
  const name = params.get("name") || "";
  const phone = params.get("phone") || "";
  const pickupExact = params.get("pickupExact") || "";
  const dropoffExact = params.get("dropoffExact") || "";
  const luggageNotes = params.get("luggageNotes") || "";
  const childSeatDetails = params.get("childSeatDetails") || "";

  document.getElementById("success-service").textContent = service;
  document.getElementById("success-vehicle").textContent = vehicle;
  document.getElementById("success-pickup").textContent = pickup;
  document.getElementById("success-dropoff").textContent = dropoff;
  document.getElementById("success-date").textContent = date && time ? `${date} at ${time}` : "--";
  document.getElementById("success-price").textContent = price ? `€${price}` : "--";

  function addSuccessRow(label, value) {
    const priceRow = document.querySelector(".success-price-row");
    if (!priceRow) return;
    const row = document.createElement("div");
    row.className = "success-row";
    const labelEl = document.createElement("span");
    labelEl.textContent = label;
    const valueEl = document.createElement("strong");
    valueEl.textContent = value;
    row.append(labelEl, valueEl);
    priceRow.parentNode.insertBefore(row, priceRow);
  }

  name && addSuccessRow("Lead Passenger", name);
  phone && addSuccessRow("Contact Phone", phone);
  pickupExact && addSuccessRow("Exact Pickup Address", pickupExact);
  dropoffExact && addSuccessRow("Exact Drop-off Address", dropoffExact);
  passengers && addSuccessRow("Passengers", passengers);
  luggage && addSuccessRow("Luggage", luggage);
  luggageNotes && addSuccessRow("Luggage Notes", luggageNotes);
  "yes" === babySeat && addSuccessRow("Baby / Child Seat", childSeatDetails ? `Requested (${childSeatDetails})` : "Requested");
  flight && addSuccessRow("Flight Number", flight);

  const sessionId = params.get("session_id");
  sessionId && fetch(`/payment/verify.php?session_id=${encodeURIComponent(sessionId)}`).then(r => r.ok ? r.json() : Promise.reject()).then(data => {
    if (!data || !data.paid) return;
    const priceRow = document.querySelector(".success-price-row");
    const paidRow = document.createElement("div");
    paidRow.className = "success-row";
    const label = document.createElement("span");
    label.textContent = t("payment_label");
    const value = document.createElement("strong");
    value.textContent = data.amount ? t("paid_amount", { amount: Math.round(data.amount) }) : t("paid_plain");
    value.style.color = "#4ade80";
    paidRow.append(label, value);
    priceRow.parentNode.insertBefore(paidRow, priceRow.nextSibling);
  }).catch(() => {});
}

function initCookieBanner() {
  if (localStorage.getItem("cookie-consent-accepted") !== null) return;
  const bannerHtml = `
    <div class="cookie-banner" id="cookie-consent-banner">
      <div class="cookie-content">
        <p>${t("cookie_text", { privacyUrl: rootRelative("privacy-policy") })}</p>
      </div>
      <div class="cookie-actions">
        <button class="btn-cookie-reject" id="reject-cookies-btn" type="button">${t("cookie_reject")}</button>
        <button class="btn-cookie-accept" id="accept-cookies-btn" type="button">${t("cookie_accept")}</button>
      </div>
    </div>
  `;
  document.body.insertAdjacentHTML("beforeend", bannerHtml);
  const banner = document.getElementById("cookie-consent-banner"),
        rejectBtn = document.getElementById("reject-cookies-btn"),
        acceptBtn = document.getElementById("accept-cookies-btn");
  setTimeout(() => {
    banner && banner.classList.add("show");
  }, 1000);

  function dismissBanner(accepted) {
    localStorage.setItem("cookie-consent-accepted", accepted ? "true" : "false");
    if (banner) {
      banner.classList.remove("show");
      setTimeout(() => {
        banner.remove();
      }, 600);
    }
  }

  rejectBtn && rejectBtn.addEventListener("click", () => dismissBanner(false));
  acceptBtn && acceptBtn.addEventListener("click", () => dismissBanner(true));
}

document.addEventListener("DOMContentLoaded", () => {
  initHeaderScroll();
  initMobileMenu();
  initNavDropdowns();
  initLangSwitcher();
  highlightActiveNav();
  initBookingWidget();
  initVehicleSelectionPage();
  initFleetFilter();
  initTestimonials();
  initBookingSuccessPage();
  initCookieBanner();
  initAddressAutocomplete();
  initMetaTags();
  initBlogLangToggle();
});


document.addEventListener('DOMContentLoaded', function () {
  var article = document.querySelector('.article-body');
  if (!article) return;

  // ---- Category: a category set from the CMS dashboard (Post Details >
  // Category) is trusted as-is. Older posts that still say the original
  // "Insights" placeholder fall back to guessing the category from
  // title/content. This drives the hero subtitle badge.
  var KNOWN_CATEGORIES = ['Airport Transfers', 'Corporate Travel', 'Events & Celebrations', 'Chauffeur Services', 'City-to-City Transfers', 'Travel Guide'];
  var GUESS_RULES = [
    { test: /airport/, category: 'Airport Transfers' },
    { test: /corporate/, category: 'Corporate Travel' },
    { test: /wedding|\bevent\b/, category: 'Events & Celebrations' },
    { test: /hourly|chauffeur/, category: 'Chauffeur Services' },
    { test: /salzburg|budapest|prague|bratislava|city-to-city|intercity/, category: 'City-to-City Transfers' }
  ];

  var subtitleEl = document.querySelector('.subpage-hero .hero-subtitle');
  var currentCategory = null;
  if (subtitleEl) {
    var subtitleText = subtitleEl.textContent.split(/·|&middot;/)[0].trim();
    if (KNOWN_CATEGORIES.indexOf(subtitleText) !== -1) currentCategory = subtitleText;
  }

  if (!currentCategory) {
    var h1 = document.querySelector('.subpage-hero h1');
    var titleText = (h1 ? h1.textContent : document.title).toLowerCase();
    var bodyText = article.textContent.slice(0, 2000).toLowerCase();
    var haystack = titleText + ' ' + bodyText;
    currentCategory = 'Travel Guide';
    for (var i = 0; i < GUESS_RULES.length; i++) {
      if (GUESS_RULES[i].test.test(haystack)) { currentCategory = GUESS_RULES[i].category; break; }
    }
    if (subtitleEl && subtitleEl.textContent.indexOf('·') !== -1) {
      subtitleEl.textContent = subtitleEl.textContent.replace(/^[^·]+/, currentCategory + ' ');
    }
  }

  // ---- Table of contents: built from the post's own H2/H3 headings, so
  // there is nothing to maintain per post — it just reflects whatever
  // headings the post actually has. ----
  if (!document.getElementById('blog-toc')) {
    var headings = article.querySelectorAll('h2, h3');
    if (headings.length >= 3) {
      var toc = document.createElement('nav');
      toc.id = 'blog-toc';
      toc.setAttribute('aria-label', 'Table of contents');
      toc.style.cssText = 'background:#faf7f2;border:1px solid #e2e8f0;border-radius:10px;padding:1.25rem 1.5rem;margin:0 0 2rem;';
      var tocTitle = document.createElement('p');
      tocTitle.textContent = 'In this article';
      tocTitle.style.cssText = 'font-weight:600;margin:0 0 0.75rem;color:var(--text-primary);';
      toc.appendChild(tocTitle);
      var list = document.createElement('ol');
      list.style.cssText = 'margin:0;padding-left:1.25rem;display:flex;flex-direction:column;gap:0.4rem;';

      headings.forEach(function (h, idx) {
        if (!h.id) h.id = 'section-' + (idx + 1) + '-' + h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 50);
        var li = document.createElement('li');
        li.style.cssText = h.tagName === 'H3' ? 'margin-left:1rem;font-size:0.9rem;' : '';
        var a = document.createElement('a');
        a.href = '#' + h.id;
        a.textContent = h.textContent;
        a.style.cssText = 'color:var(--text-secondary,#4B5560);text-decoration:none;';
        li.appendChild(a);
        list.appendChild(li);
      });
      toc.appendChild(list);

      var firstHeading = headings[0];
      firstHeading.parentNode.insertBefore(toc, firstHeading);
    }
  }
});


function initMetaTags(){
  if(!document.title)return;
  var m=document.querySelector('meta[name="title"]');
  if(!m){
    m=document.createElement('meta');
    m.setAttribute('name','title');
    document.head.appendChild(m);
  }
  if(!m.getAttribute('content'))m.setAttribute('content',document.title);
  var og=document.querySelector('meta[property="og:title"]');
  if(!og){
    og=document.createElement('meta');
    og.setAttribute('property','og:title');
    document.head.appendChild(og);
  }
  if(!og.getAttribute('content'))og.setAttribute('content',document.title);
  var tw=document.querySelector('meta[name="twitter:title"]');
  if(!tw){
    tw=document.createElement('meta');
    tw.setAttribute('name','twitter:title');
    document.head.appendChild(tw);
  }
  if(!tw.getAttribute('content'))tw.setAttribute('content',document.title);
}

function initBlogLangToggle() {
  const toggleBtns = document.querySelectorAll('.blog-lang-btn');
  const headerLangMenu = document.querySelectorAll('#lang-switcher-menu a, .lang-switcher-menu a');
  
  function setTransCookie(lang) {
    const val = lang === 'de' ? '/en/de' : '/en/en';
    const host = window.location.hostname;
    const baseHost = host.replace(/^www\./, '');
    
    // Set for current path & root
    document.cookie = "googtrans=" + val + "; path=/;";
    document.cookie = "googtrans=" + val + "; path=/; domain=" + host + ";";
    if (baseHost !== host || host.includes('.')) {
      document.cookie = "googtrans=" + val + "; path=/; domain=." + baseHost + ";";
    }
  }

  function clearTransCookie() {
    const host = window.location.hostname;
    const baseHost = host.replace(/^www\./, '');
    const exp = "=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = "googtrans" + exp;
    document.cookie = "googtrans" + exp + " domain=" + host + ";";
    document.cookie = "googtrans" + exp + " domain=." + baseHost + ";";
  }

  function getCookie(name) {
    const nameEQ = name + "=";
    const ca = document.cookie.split(';');
    for (let i = 0; i < ca.length; i++) {
      let c = ca[i];
      while (c.charAt(0) === ' ') c = c.substring(1, c.length);
      if (c.indexOf(nameEQ) === 0) return c.substring(nameEQ.length, c.length);
    }
    return null;
  }

  function ensureGoogleTranslate() {
    if (!document.getElementById('google-translate-container')) {
      const div = document.createElement('div');
      div.id = 'google-translate-container';
      div.style.display = 'none';
      document.body.appendChild(div);
    }

    window.googleTranslateElementInit = function() {
      new google.translate.TranslateElement({
        pageLanguage: 'en',
        includedLanguages: 'en,de,fr,es,it,zh,ar',
        autoDisplay: false
      }, 'google-translate-container');
    };

    if (!document.getElementById('google-translate-script')) {
      const s = document.createElement('script');
      s.id = 'google-translate-script';
      s.src = 'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
      document.head.appendChild(s);
    }
  }

  const currentTrans = getCookie('googtrans') || '';
  const storedLang = localStorage.getItem('tourly_blog_lang');
  const isGerman = currentTrans.includes('/de') || storedLang === 'de';

  if (isGerman) {
    setTransCookie('de');
    ensureGoogleTranslate();
    toggleBtns.forEach(btn => {
      if (btn.dataset.lang === 'de') btn.classList.add('active');
      else btn.classList.remove('active');
    });
  }

  toggleBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const lang = btn.dataset.lang;
      toggleBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      localStorage.setItem('tourly_blog_lang', lang);

      if (lang === 'de') {
        setTransCookie('de');
      } else {
        clearTransCookie();
        setTransCookie('en');
      }
      window.location.reload();
    });
  });

  // Also enhance header language switcher on blog articles
  if (window.location.pathname.includes('blog-') || window.location.pathname.includes('blog.html')) {
    headerLangMenu.forEach(link => {
      const hreflang = link.getAttribute('hreflang');
      if (hreflang === 'de') {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          setTransCookie('de');
          localStorage.setItem('tourly_blog_lang', 'de');
          window.location.reload();
        });
      } else if (hreflang === 'en') {
        link.addEventListener('click', (e) => {
          e.preventDefault();
          clearTransCookie();
          setTransCookie('en');
          localStorage.setItem('tourly_blog_lang', 'en');
          window.location.reload();
        });
      }
    });
  }
}

// Specifically hide only the promotional "[Free Google Reviews Widget]" watermark anchor without touching reviews or containers
(function hideElfsightWatermark() {
  function scan(root) {
    if (!root) return;
    try {
      var links = root.querySelectorAll('a[href*="free-widget"], a[href*="utm_campaign=free-widget"], a[href*="elfsight.com/google-reviews-widget"]');
      for (var i = 0; i < links.length; i++) {
        links[i].style.setProperty('display', 'none', 'important');
        links[i].style.setProperty('visibility', 'hidden', 'important');
        links[i].style.setProperty('height', '0', 'important');
        links[i].style.setProperty('opacity', '0', 'important');
        links[i].style.setProperty('pointer-events', 'none', 'important');
      }
      var all = root.querySelectorAll('*');
      for (var j = 0; j < all.length; j++) {
        if (all[j].shadowRoot) {
          scan(all[j].shadowRoot);
        }
      }
    } catch (e) {}
  }

  function run() {
    scan(document);
  }

  document.addEventListener('DOMContentLoaded', run);
  window.addEventListener('load', run);
  setInterval(run, 400);
})();





/* Infinite horizontal reviews marquee — duplicate cards for seamless loop */
(function() {
  function initMarquee() {
    var track = document.getElementById('reviewsMarquee') || document.getElementById('ttReviewsMarquee');
    if (!track) return;
    var cards = track.querySelectorAll('.rmq-card');
    if (!cards.length) return;
    // Clone all cards and append for seamless loop
    cards.forEach(function(card) {
      track.appendChild(card.cloneNode(true));
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMarquee);
  } else {
    initMarquee();
  }
})();

/* Mobile Footer Accordion */
(function() {
  function initFooterAccordion() {
    var cols = document.querySelectorAll('.footer-col:not(.footer-about)');
    if (!cols.length) return;

    cols.forEach(function(col) {
      var h4 = col.querySelector('h4');
      if (!h4 || h4.dataset.accInit) return;
      h4.dataset.accInit = 'true';

      h4.addEventListener('click', function() {
        if (window.innerWidth > 768) return;
        var wasOpen = col.classList.contains('is-open');
        cols.forEach(function(c) { c.classList.remove('is-open'); });
        if (!wasOpen) {
          col.classList.add('is-open');
        }
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFooterAccordion);
  } else {
    initFooterAccordion();
  }
})();
