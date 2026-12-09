/*
  M2K — language (Arabic / English) + theme (light / dark).
  مفيش أي مكتبات. بيشتغل على النص اللي في الصفحة وعلى اللي app.js بيرسمه.

  عايز تغيّر اسم منتج بالإنجليزي؟ دوّر على PRODUCT_EN تحت واكتب الاسم الجديد.
*/
(function () {
  'use strict';

  var LANG_KEY = 'm2k_lang_v1';
  var THEME_KEY = 'm2k_theme_v1';
  var WA_PHONE = '201202431926';
  var root = document.documentElement;

  var lang = 'ar';
  var theme = 'light';

  /* ---------------- الترجمة: عربي -> إنجليزي ---------------- */
  var EN = {
    /* شريط فوق */
    'توصيل داخل مصر بس': 'Delivery inside Egypt only',
    'الطلب على واتساب': 'Order on WhatsApp',
    'فودافون كاش · إنستاباي · كاش عند الاستلام': 'Vodafone Cash · InstaPay · Cash on delivery',

    /* الهيدر والفوتر */
    'الأقسام': 'Categories',
    'إزاي تطلب': 'How to order',
    'كلّمنا': 'Contact us',
    'اطلب على واتساب': 'Order on WhatsApp',
    'كل الأقسام': 'All categories',
    'معلومات': 'Info',
    'صور توضيحية': 'Illustrative photos',
    'تواصل': 'Contact',
    'واتساب:': 'WhatsApp:',
    'الدفع: يوجد تحويل فودافون كاش · إنستاباي · كاش عند الاستلام': 'Payment: Vodafone Cash transfer · InstaPay · Cash on delivery',
    'تتبع طلبك': 'Track your order',
    'السياسات': 'Policies',
    'اطلب بسرعة': 'Quick add',
    'إغلاق': 'Close',
    'افتح المنتج': 'Open product',
    'الاسترجاع': 'Refunds',
    'الإلغاء': 'Cancellations',
    '3 أيام عمل.': '3 business days.',
    'في حالة وجود أي عيوب صناعة.': 'In case of any manufacturing defects.',
    'في حالات الكستميزيشن نقدر نلغي وتسترد المبلغ كامل، إلا لو تم الانتهاء من المنتج في ساعتها، منقدرش نرجّع الديبوزت.': 'For customization orders we can cancel and you get the full amount back, unless the product is already finished by then. In that case we can\u2019t return the deposit.',
    'رقم طلبك': 'Your order number',
    'تابع طلبك': 'Track your order',
    'احتفظ برقم طلبك، وتقدر تتابع حالته في أي وقت.': 'Keep your order number; you can check its status anytime.',
    'اعرف طلبك وصل لفين. اكتب رقم الطلب ورقم الموبايل، أو دوّر برقم الموبايل على كل طلباتك.': 'See where your order is. Enter the order number and your phone, or look up all your orders by phone.',
    'برقم الطلب': 'By order number',
    'برقم الموبايل': 'By phone number',
    'رقم الطلب': 'Order number',
    'رقم الموبايل': 'Phone number',
    'اعرض الطلب': 'Show order',
    'اعرض طلباتي': 'Show my orders',
    'طلباتك': 'Your orders',
    '‹ كل الطلبات': '‹ All orders',
    'مفيش طلبات على الرقم ده.': 'No orders on this number.',
    'الطلب مع شركة الشحن، مش هينفع يتلغى.': 'The order is with the shipping company, so it cannot be cancelled.',
    'جديد': 'New',
    'اتأكد': 'Confirmed',
    'مع شركة الشحن': 'With the shipping company',
    'اتسلّم': 'Delivered',
    'اتلغى': 'Cancelled',
    'التوصيل خلال 48 ساعة': 'Arriving within 48 hours',
    'الطلب اتلغى': 'Order cancelled',
    'لو ده مش صح، كلمنا على واتساب.': 'If this is wrong, message us on WhatsApp.',
    'الطلب اتسلّم. شكرًا ليك.': 'Delivered. Thank you.',
    'المنتجات': 'Items',
    'الإجمالي': 'Subtotal',
    'الشحن': 'Shipping',
    'المجموع': 'Total',
    'الاسم': 'Name',
    'المحافظة': 'Governorate',
    'العنوان': 'Address',
    'ملاحظات': 'Notes',
    'عدّل الطلب': 'Edit order',
    'حفظ التعديلات': 'Save changes',
    'إلغاء الطلب': 'Cancel order',
    'متأكد؟ اضغط تاني للإلغاء': 'Sure? Tap again to cancel',
    'رجوع': 'Back',
    'الطلب اتحدّث.': 'Order updated.',
    'الطلب اتلغى.': 'Order cancelled.',
    'الطلب اتأكد خلاص، مش هينفع تعدّل. تقدر تلغيه من تحت.': 'This order is confirmed, so it cannot be edited. You can still cancel it below.',
    'مفيش طلب بالرقم ده على الموبايل ده. راجع رقم الطلب والرقم اللي طلبت بيه.': 'No order with that number on this phone. Check the order number and the phone you ordered with.',
    'الطلب اتسلّم، مش هينفع يتلغى.': 'This order is delivered and cannot be cancelled.',
    'اكتب رقم الموبايل اللي طلبت بيه.': 'Enter the phone number you ordered with.',
    'اكتب رقم الطلب.': 'Enter your order number.',
    'اكتب الاسم.': 'Enter your name.',
    'اختار المحافظة.': 'Choose your governorate.',
    'اكتب العنوان بالتفصيل.': 'Enter your full address.',
    'سيب منتج واحد على الأقل في الطلب.': 'Keep at least one item in the order.',
    'سعر منتج من اللي في الطلب مش متحدد. كلمنا على واتساب.': 'One item in the order has no price yet. Message us on WhatsApp.',
    'النت مش واصل. جرّب تاني.': 'No connection. Try again.',
    'الطلب مش موصول بالموقع دلوقتي. كلمنا على واتساب.': 'Ordering is not connected right now. Message us on WhatsApp.',
    'حصلت مشكلة. جرّب تاني.': 'Something went wrong. Try again.',
    '— كل الحقوق محفوظة.': '— All rights reserved.',
    'الصور غير الحقيقية توضيحية.': 'Illustrative photos are not real.',
    'ملابس رجالي · توصيل داخل مصر': 'Men\u2019s clothing · Delivery inside Egypt',

    /* أسماء الأقسام */
    'سويت شيرت': 'Sweatshirts',
    'جواكت': 'Jackets',
    'كوتشات وأحذية': 'Shoes & sneakers',
    'بنطالون مالتون': 'Pants',
    'بنطالون جينس': 'Jeans',
    'بنطالون جينز': 'Jeans',
    'راوند': 'Round neck',
    'كاب': 'Cap',

    /* الهيرو */
    'ستايل الشارع': 'Street style',
    'بلمسة مصرية.': 'with an Egyptian edge.',
    'تسوّق الكوليكشن': 'Shop the collection',
    'M2K · ملابس رجالي': 'M2K · Men\u2019s clothing',
    'البس': 'Wear',
    'ستايلك.': 'your style.',
    'تشكيلة رجالي مصرية: سويت شيرت، جواكت، كوتشات وأحذية، بنطالون مالتون وبنطالون جينس. الطلب على واتساب والتوصيل داخل مصر بس.':
      'An Egyptian menswear collection: sweatshirts, jackets, shoes, pants and jeans. Order on WhatsApp, delivery inside Egypt only.',
    'شوف الأقسام': 'Browse categories',
    'صورة توضيحية': 'Illustrative photo',

    /* الأقسام */
    'اتفرج على الأقسام': 'Browse the categories',
    'صور الأقسام توضيحية، ماعدا صور بنطالون الجينس. الأسعار بتنزل على الصفحة أول ما تجهز.':
      'Category photos are illustrative, except the jeans photos. Prices appear on the page as soon as they are ready.',

    /* بانر */
    'توصيل لكل محافظات مصر': 'Delivery to every governorate in Egypt',
    'اطلب من غير ما تخرج': 'Order without leaving home',
    'اختار قسمك': 'Pick your category',

    /* إزاي تطلب */
    'اختار القسم اللي عاجبك وشوف المنتجات اللي جواه.': 'Pick the category you like and browse the products inside it.',
    'قول القطعة والمقاس واللون اللي عايزه، وزوّدها للسلة.': 'Choose the item, size and colour you want, and add it to the cart.',
    'كمّل بياناتك والتوصيل، وهنرد عليك بالسعر والتوفر وميعاد التوصيل.': 'Fill in your details and delivery info, and we will reply with the price, availability and delivery time.',
    'تدفع بالطريقة اللي تريحك: يوجد تحويل فودافون كاش، أو إنستاباي، أو كاش عند الاستلام.': 'Pay however you prefer: Vodafone Cash transfer, InstaPay, or cash on delivery.',
    'التوصيل لكل محافظات مصر.': 'Delivery to every governorate in Egypt.',

    /* كلّمنا */
    'واتساب': 'WhatsApp',
    'الدفع': 'Payment',
    'التوصيل': 'Delivery',
    'الأسعار': 'Prices',
    'يوجد تحويل فودافون كاش · إنستاباي · كاش عند الاستلام': 'Vodafone Cash transfer · InstaPay · Cash on delivery',
    'داخل مصر بس': 'Inside Egypt only',
    'بتنزّل على الصفحة أول ما تجهز': 'They appear on the page as soon as they are ready',
    'كلّمنا على واتساب': 'Message us on WhatsApp',

    /* السلة */
    'السلة': 'Cart',
    'البيانات': 'Details',
    'التأكيد': 'Confirm',
    'اقفل السلة': 'Close cart',
    'السلة فاضية.': 'Your cart is empty.',
    'اختار من الأقسام اللي تحت وابدأ طلبك.': 'Pick from the categories below and start your order.',
    'اتفرج على الأقسام': 'Browse the categories',
    'السعر على واتساب': 'Price on WhatsApp',
    'قلل الكمية': 'Decrease quantity',
    'زود الكمية': 'Increase quantity',
    'امسح من السلة': 'Remove from cart',
    'الإجمالي': 'Total',
    'بيتحدد على واتساب': 'Set on WhatsApp',
    'بيتحدد': 'To be set',
    'الشحن بيتحسب بعد ما تختار المحافظة في الخطوة الجاية.': 'Shipping is calculated after you choose your governorate in the next step.',
    'كمّل الطلب': 'Continue',
    'المنتجات': 'Products',
    'الشحن': 'Shipping',

    /* بيانات التوصيل */
    'بيانات التوصيل': 'Delivery details',
    'الاسم بالكامل': 'Full name',
    'مثال: أحمد محمد': 'e.g. Ahmed Mohamed',
    'رقم الموبايل': 'Mobile number',
    'انت فين؟': 'Where are you?',
    'القاهرة أو الجيزة': 'Cairo or Giza',
    'محافظة تانية': 'Another governorate',
    'اختار المحافظة': 'Choose governorate',
    'العنوان بالتفصيل': 'Full address',
    'الشارع، رقم العمارة، الدور، علامة مميزة': 'Street, building number, floor, landmark',
    'ملاحظات (اختياري)': 'Notes (optional)',
    'أي حاجة تحب تقولها عن الطلب': 'Anything you want to tell us about the order',
    'بياناتك بتستخدم بس لتوصيل الطلب.': 'Your details are used only to deliver the order.',
    'رجوع للسلة': 'Back to cart',
    'كمّل للتأكيد': 'Continue to confirm',
    'اختار المحافظة عشان نعرف سعر الشحن.': 'Choose your governorate so we know the shipping price.',
    'اختار المحافظة عشان نحسب الشحن.': 'Choose your governorate so we can calculate shipping.',

    /* أخطاء الفورم */
    'اكتب الاسم بالكامل.': 'Enter your full name.',
    'اكتب رقم موبايل مصري صح: 11 رقم بيبدأ بـ 01.': 'Enter a valid Egyptian mobile number: 11 digits starting with 01.',
    'اكتب العنوان بالتفصيل: الشارع ورقم العمارة.': 'Enter your full address: street and building number.',

    /* التأكيد */
    'تعديل البيانات': 'Edit details',
    'الدفع والتوصيل بيتأكدوا بعد ما تبعت الطلب.': 'Payment and delivery are confirmed after you send the order.',
    'تأكيد الطلب': 'Confirm order',
    'تأكيد الطلب على واتساب': 'Confirm order on WhatsApp',
    'رجوع': 'Back',

    /* بعد الإرسال */
    'طلبك وصل': 'Order received',
    'استلمنا طلبك وهنتواصل معاك على نفس الرقم لتأكيد التوصيل والدفع.': 'We received your order and will contact you on the same number to confirm delivery and payment.',
    'تم': 'Done',
    'الطلب مابعتش': 'Order was not sent',
    'حصلت مشكلة في الإرسال. ابعت الطلب على واتساب من الزرار اللي تحت وهنأكده معاك.': 'Something went wrong while sending. Send the order on WhatsApp with the button below and we will confirm it with you.',
    'ابعت الطلب على واتساب': 'Send the order on WhatsApp',
    'اقفل': 'Close',
    'طلبك جاهز': 'Your order is ready',
    'فتحنا واتساب برسالة فيها الطلب كله وبيانات التوصيل. ابعت الرسالة من عندك وهنأكد الطلب معاك على نفس الرقم.': 'We opened WhatsApp with the whole order and your delivery details. Send that message and we will confirm the order with you on the same number.',
    'لو واتساب مفتحش، اضغط الزرار اللي تحت.': 'If WhatsApp did not open, use the button below.',
    'افتح واتساب تاني': 'Open WhatsApp again',

    /* تنبيهات */
    'بنبعت الطلب...': 'Sending your order\u2026',
    'اتضاف للسلة': 'Added to cart',
    'شيلنا من السلة منتجات خلصت أو مش معروضة': 'We removed sold-out or unavailable items from your cart',

    /* كروت المنتجات */
    'خصم': 'Save',
    'خلص': 'Sold out',
    'خلص دلوقتي': 'Sold out',
    'أضف للسلة': 'Add to cart',
    'اختار': 'Choose',
    'اللون:': 'Colour:',
    'المقاس:': 'Size:',
    'اختار اللون والمقاس الأول.': 'Choose colour and size first.',
    'الصورة مش متاحة': 'Photo unavailable',
    'صور الموديل': 'Model photos',
    'اللون': 'Colour',
    'المقاس': 'Size',
    'السعر قريب': 'Price soon',
    'قريبًا': 'Coming soon',
    'منتج واحد': '1 product',
    'وصل حديثًا': 'New arrivals',

    /* صفحة القسم */
    'الرئيسية': 'Home',
    'قسم مش موجود': 'Category not found',
    'القسم ده مش موجود': 'This category does not exist',
    'المنتج ده مش موجود': 'This product is not available',
    'يمكن اللينك قديم أو اسم القسم اتغير.': 'The link may be old, or the category name changed.',
    'رجّعني للرئيسية': 'Back to home',
    'بنجهّز المنتجات…': 'Loading products\u2026',
    'مفيش منتجات في القسم ده دلوقتي.': 'No products in this category right now.',
    'تابعنا، أول ما ينزل جديد هنعرضه هنا.': 'Follow us, new arrivals will show up here.',
    'محتاج مساعدة؟ كلّمنا على واتساب': 'Need help? Message us on WhatsApp',

    /* أوصاف الصور */
    'موديل لابس سويت شيرت أبيض مكتّل في شارع قديم': 'A model wearing a textured white sweatshirt on an old street',
    'سويت شيرت رجالي بيج على خلفية فاتحة': 'Beige men\u2019s sweatshirt on a light background',
    'جاكيت رجالي زيتي بسحاب على خلفية فاتحة': 'Olive men\u2019s zip jacket on a light background',
    'كوتش رياضي أبيض على خلفية فاتحة': 'White sneaker on a light background',
    'بنطالون قماش رجالي بيج مطوي على خلفية فاتحة': 'Folded beige men\u2019s trousers on a light background',
    'بنطالون جينس وايد ليج فستقي': 'Pistachio wide-leg jeans'
  };

  /* أسماء الأقسام: بالمفتاح الثابت بتاع القسم (slug) */
  var CAT_EN = {
    sweatshirt: 'Sweatshirts',
    jackets: 'Jackets',
    shoes: 'Shoes & sneakers',
    pants: 'Pants',
    jeans: 'Jeans',
    cap: 'Cap',
    cmxev2rkv: 'Round neck'
  };

  /* أسماء المنتجات الحالية بالإنجليزي (المفتاح = الاسم العربي في الشيت).
     أي منتج جديد مش هنا هيظهر باسمه العربي لحد ما تضيفه. */
  var PRODUCT_EN = {
    'هودي': 'Hoodie',
    'جاكيت جلد': 'Leather jacket',
    'سلاكسي': 'Slaksy',
    'بنطالون وايت ليج': 'White wide-leg pants',
    'بنطالون ميلتون': 'Melton pants'
  };

  /* المحافظات */
  var GOV_EN = {
    'القاهرة': 'Cairo',
    'الجيزة': 'Giza',
    'الإسكندرية': 'Alexandria',
    'الدقهلية': 'Dakahlia',
    'الشرقية': 'Sharqia',
    'القليوبية': 'Qalyubia',
    'كفر الشيخ': 'Kafr El Sheikh',
    'الغربية': 'Gharbia',
    'المنوفية': 'Menoufia',
    'البحيرة': 'Beheira',
    'الإسماعيلية': 'Ismailia',
    'بورسعيد': 'Port Said',
    'السويس': 'Suez',
    'دمياط': 'Damietta',
    'شمال سيناء': 'North Sinai',
    'جنوب سيناء': 'South Sinai',
    'الفيوم': 'Fayoum',
    'بني سويف': 'Beni Suef',
    'المنيا': 'Minya',
    'أسيوط': 'Assiut',
    'سوهاج': 'Sohag',
    'قنا': 'Qena',
    'الأقصر': 'Luxor',
    'أسوان': 'Aswan',
    'البحر الأحمر': 'Red Sea',
    'الوادي الجديد': 'New Valley',
    'مطروح': 'Matrouh'
  };

  /* الألوان (بالمفتاح المطبّع: من غير تشكيل، أ/إ/آ = ا، ى = ي، ة = ه) */
  var COLOUR_EN = {
    'سماوي': 'Sky blue', 'لبني': 'Light blue', 'تركواز': 'Turquoise', 'فيروزي': 'Turquoise',
    'اخضر فاتح': 'Light green', 'اخضر غامق': 'Dark green', 'اخضر': 'Green', 'زيتي': 'Olive',
    'فستقي': 'Pistachio', 'فسدقي': 'Pistachio', 'فسدقى': 'Pistachio', 'بستاج': 'Pistachio', 'مينت': 'Mint',
    'دنيم ازرق': 'Denim blue', 'ازرق فاتح': 'Light blue', 'ازرق غامق': 'Deep blue', 'ازرق': 'Blue',
    'كحلي': 'Navy', 'بيج': 'Beige', 'كريمي': 'Cream', 'اوف وايت': 'Off-white',
    'ابيض': 'White', 'اسود': 'Black', 'رمادي فاتح': 'Light grey', 'رمادي': 'Grey',
    'جرافيت': 'Graphite', 'بني غامق': 'Dark brown', 'بني': 'Brown', 'كستنائي': 'Chestnut',
    'نبيتي': 'Burgundy', 'خمري': 'Wine', 'احمر': 'Red', 'وردي': 'Pink',
    'بينك': 'Pink', 'موف': 'Mauve', 'بنفسجي': 'Purple', 'اصفر': 'Yellow',
    'مسترده': 'Mustard', 'برتقالي': 'Orange', 'ذهبي': 'Gold', 'فضي': 'Silver',
    'نحاسي': 'Copper', 'سيمون': 'Salmon', 'لبني غامق': 'Deep blue'
  };

  function norm(v) {
    return String(v == null ? '' : v)
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }

  var COLOUR_BY_NORM = (function () {
    var m = {};
    Object.keys(COLOUR_EN).forEach(function (k) { m[norm(k)] = COLOUR_EN[k]; });
    return m;
  })();

  /* "اسود وابيض" / "رمادي في اسود" / "لون بني" -> Black / White */
  function colourEn(raw) {
    var s = String(raw == null ? '' : raw).trim();
    if (!s) return null;
    var parts = s.split(/\s+و|\s+في\s+|\s*\/\s*|\s*,\s*|\s*،\s*/).filter(Boolean);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var k = norm(parts[i]).replace(/^لون\s+/, '');
      var hit = COLOUR_BY_NORM[k];
      if (!hit) return null;
      if (out.indexOf(hit) < 0) out.push(hit);
    }
    return out.length ? out.join(' / ') : null;
  }

  function govEn(name) { return GOV_EN[String(name == null ? '' : name).trim()] || String(name || ''); }

  function nameEn(name) {
    var s = String(name == null ? '' : name).trim();
    return PRODUCT_EN[s] || s;
  }

  function catEn(slug, name) {
    return CAT_EN[String(slug || '')] || name;
  }

  /* ---------------- محوّل نص واحد ---------------- */
  function core(s) {
    if (EN[s] !== undefined) return EN[s];
    if (PRODUCT_EN[s] !== undefined) return PRODUCT_EN[s];
    if (GOV_EN[s] !== undefined) return GOV_EN[s];

    var m;
    if ((m = /^([\d,.]+) جنيه$/.exec(s))) return m[1] + ' EGP';
    if ((m = /^الشحن لـ (.+?): ([\d,.]+) جنيه$/.exec(s))) return 'Shipping to ' + govEn(m[1]) + ': EGP ' + m[2];
    if ((m = /^الشحن لـ (.+?): (.+)$/.exec(s))) return 'Shipping to ' + govEn(m[1]) + ': ' + core(m[2]);
    if ((m = /^الشحن ([\d,.]+) جنيه$/.exec(s))) return 'Shipping EGP ' + m[1];
    if ((m = /^الشحن — (.+)$/.exec(s))) return 'Shipping — ' + govEn(m[1]);
    if ((m = /^([\d,]+) منتجات$/.exec(s))) return m[1] + ' products';
    if ((m = /^مقاس (.+)$/.exec(s))) return 'Size ' + m[1];
    if ((m = /^عدد (\d+)$/.exec(s))) return 'Qty ' + m[1];
    if ((m = /^ملاحظات: (.+)$/.exec(s))) return 'Notes: ' + core(m[1]);
    if ((m = /^اسأل عن (.+) على واتساب$/.exec(s))) return 'Ask about ' + nameEn(m[1]) + ' on WhatsApp';
    if ((m = /^صورة (\d+)$/.exec(s))) return 'Photo ' + m[1];

    if (s.indexOf(' · ') > -1) return s.split(' · ').map(core).join(' · ');

    var c = colourEn(s);
    if (c) return c;

    return s;
  }

  /* نص واحد: بيرجّع العربي أو الإنجليزي حسب اللغة الحالية */
  function tr(s) {
    var text = String(s == null ? '' : s);
    if (lang !== 'en') return text;
    var lead = /^\s*/.exec(text)[0];
    var trail = /\s*$/.exec(text)[0];
    var body = text.trim();
    if (!body) return text;
    return lead + core(body) + trail;
  }

  /* ---------------- المرور على الصفحة ---------------- */
  var textOrigins = new WeakMap();
  var attrOrigins = new WeakMap();
  var ATTRS = ['placeholder', 'aria-label', 'title', 'alt'];

  function walkNode(node) {
    if (!node) return;

    if (node.nodeType === 3) {
      if (lang === 'en') {
        if (!textOrigins.has(node)) textOrigins.set(node, node.nodeValue);
        var src = textOrigins.get(node);
        var next = tr(src);
        if (node.nodeValue !== next) node.nodeValue = next;
      } else if (textOrigins.has(node)) {
        var back = textOrigins.get(node);
        if (node.nodeValue !== back) node.nodeValue = back;
      }
      return;
    }

    if (node.nodeType !== 1) return;
    var tag = node.tagName;
    if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'TEMPLATE') return;
    if (node.hasAttribute && node.hasAttribute('data-noi18n')) return;

    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!node.hasAttribute(a)) continue;
      var store = attrOrigins.get(node);
      if (!store) { store = {}; attrOrigins.set(node, store); }
      if (lang === 'en') {
        if (store[a] === undefined) store[a] = node.getAttribute(a);
        node.setAttribute(a, tr(store[a]));
      } else if (store[a] !== undefined) {
        node.setAttribute(a, store[a]);
      }
    }

    for (var c = node.firstChild; c; c = c.nextSibling) walkNode(c);
  }

  function translate(scope) {
    walkNode(scope || document.body);
  }

  /* ---------------- الهيدر: الزرارين ---------------- */
  function paintSwitches() {
    var langBtn = document.getElementById('lang-toggle');
    var langLabel = document.getElementById('lang-label');
    var themeBtn = document.getElementById('theme-toggle');

    if (langBtn) {
      var next = lang === 'en' ? 'ar' : 'en';
      var label = lang === 'en' ? 'العربية' : 'English';
      langBtn.setAttribute('aria-label', label);
      langBtn.setAttribute('title', label);
      langBtn.setAttribute('aria-pressed', lang === 'en' ? 'true' : 'false');
      langBtn.setAttribute('data-next', next);
    }
    if (langLabel) langLabel.textContent = lang === 'en' ? 'ع' : 'EN';

    if (themeBtn) {
      var tLabel = lang === 'en'
        ? (theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode')
        : (theme === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي');
      themeBtn.setAttribute('aria-label', tLabel);
      themeBtn.setAttribute('title', tLabel);
      themeBtn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
    }

    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0d0d0f' : '#ffffff');
  }

  /* ---------------- روابط واتساب ---------------- */
  var WA_MSG = {
    ask: {
      ar: 'السلام عليكم، عايز أسأل عن التشكيلة من M2K',
      en: 'Hello, I would like to ask about the M2K collection'
    }
  };

  function waHref(text) { return 'https://wa.me/' + WA_PHONE + '?text=' + encodeURIComponent(text); }

  function paintWaLinks() {
    var list = document.querySelectorAll('[data-wa]');
    Array.prototype.forEach.call(list, function (a) {
      var key = a.getAttribute('data-wa');
      var msg = WA_MSG[key];
      if (!msg) return;
      a.setAttribute('href', waHref(msg[lang] || msg.ar));
    });
  }

  /* ---------------- العناوين ---------------- */
  function title(kind, name, slug) {
    if (kind === 'cat') {
      var n = slug ? catEn(slug, name) : nameEn(name);
      return n + ' | M2K';
    }
    if (kind === 'notfound') return lang === 'en' ? 'Category not found | M2K' : 'القسم مش موجود | M2K';
    return lang === 'en' ? 'M2K | Men\u2019s clothing' : 'M2K | ملابس رجالي';
  }

  /* ---------------- الحالة ---------------- */
  function store(key, value) {
    try { localStorage.setItem(key, value); } catch (e) {}
  }

  function setTheme(next, silent) {
    theme = next === 'dark' ? 'dark' : 'light';
    root.setAttribute('data-theme', theme);
    store(THEME_KEY, theme);
    paintSwitches();
    if (!silent) document.dispatchEvent(new CustomEvent('m2k:theme', { detail: { theme: theme } }));
  }

  function setLang(next, silent) {
    lang = next === 'en' ? 'en' : 'ar';
    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
    store(LANG_KEY, lang);
    paintSwitches();
    paintWaLinks();
    translate(document.body);
    if (!silent) document.dispatchEvent(new CustomEvent('m2k:lang', { detail: { lang: lang } }));
  }

  /* ---------------- تشغيل ---------------- */
  function boot() {
    var savedLang = null, savedTheme = null;
    try {
      savedLang = localStorage.getItem(LANG_KEY);
      savedTheme = localStorage.getItem(THEME_KEY);
    } catch (e) {}

    lang = savedLang === 'en' ? 'en' : 'ar';
    theme = savedTheme === 'dark' ? 'dark' : 'light';

    root.setAttribute('data-lang', lang);
    root.setAttribute('lang', lang);
    root.setAttribute('dir', lang === 'en' ? 'ltr' : 'rtl');
    root.setAttribute('data-theme', theme);

    var langBtn = document.getElementById('lang-toggle');
    if (langBtn) {
      langBtn.addEventListener('click', function () { setLang(lang === 'en' ? 'ar' : 'en'); });
    }
    var themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', function () { setTheme(theme === 'dark' ? 'light' : 'dark'); });
    }

    paintSwitches();
    paintWaLinks();
    translate(document.body);
    paintSwitches();

    /* الصفحة اترسمت قبل ما نعرف اللغة، فبنخلي app.js يرسم تاني بالعربي أو الإنجليزي */
    if (lang === 'en') document.dispatchEvent(new CustomEvent('m2k:lang', { detail: { lang: lang } }));
  }

  var M2K = {
    t: function (s) { return tr(s); },
    tr: tr,
    colour: function (s) { return lang === 'en' ? (colourEn(s) || s) : s; },
    nameEn: nameEn,
    catEn: catEn,
    govEn: govEn,
    title: title,
    waHref: waHref,
    waAsk: function (name) {
      return waHref(lang === 'en'
        ? 'Hello, I would like to ask about ' + nameEn(name) + ' from M2K'
        : 'السلام عليكم، عايز أسأل عن ' + name + ' من M2K');
    },
    translate: translate,
    setLang: setLang,
    setTheme: setTheme,
    refresh: paintSwitches
  };
  Object.defineProperty(M2K, 'lang', { get: function () { return lang; } });
  Object.defineProperty(M2K, 'theme', { get: function () { return theme; } });

  window.M2K = M2K;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
