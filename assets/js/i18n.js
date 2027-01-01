/* ============================================================
   i18n.js — Arabic / French, auto-detected, never shown as a
   "language switcher". RTL is applied to <html> automatically.
   ============================================================ */
import { CONFIG } from "./config.js";

const STR = {
  /* ---------------- chrome ---------------- */
  "nav.home": ["Accueil", "الرئيسية"],
  "nav.products": ["Nos produits", "منتجاتنا"],
  "nav.categories": ["Catégories", "الأقسام"],
  "nav.about": ["À propos", "من نحن"],
  "nav.contact": ["Contact", "اتصل بنا"],
  "nav.faq": ["FAQ", "الأسئلة الشائعة"],
  "nav.catalogues": ["Catalogues", "الكتالوجات"],
  "nav.trends": ["Tendances", "مقالات ونصائح"],
  "nav.quote": ["Demande de devis", "طلب ثمن"],
  "nav.sales": ["Soldes", "التخفيضات"],
  "nav.finder": ["Trouver un produit", "اعثر على المنتج"],
  "nav.menu": ["Menu", "القائمة"],
  "nav.close": ["Fermer", "إغلاق"],
  "nav.allCategories": ["Toutes catégories", "كل الأقسام"],

  "top.phone": ["Grossiste & détail", "بيع بالجملة والتجزئة"],
  "top.delivery": ["Livraison partout au Maroc", "توصيل لكل المغرب"],
  "top.quote48": ["Devis sous 48 h", "جواب خلال 48 ساعة"],
  "top.hours": ["Sam–Ven · 8h30–18h30", "السبت–الجمعة · 8:30–18:30"],

  /* ---------------- search ---------------- */
  "search.placeholder": ["Rechercher un produit, une marque…", "ابحث عن منتج أو علامة…"],
  "search.noResult": ["Aucun résultat pour", "لا نتائج لـ"],
  "search.viewAll": ["Voir tous les résultats", "عرض كل النتائج"],
  "search.results": ["résultats", "نتيجة"],
  "search.in": ["dans", "في"],

  /* ---------------- hero ---------------- */
  "hero.kicker": ["Matériaux publicitaires & impression", "مواد إشهارية وطباعة"],
  "hero.title1": ["Solutions en matériaux", "حلول المواد"],
  "hero.title2": ["pour la communication visuelle", "للاتصال البصري"],
  "hero.sub": ["Spécialiste de référence en distribution des matériaux publicitaires et fournitures d'impression au Maroc.", "مرجع متخصص في توزيع المواد الإشهارية ومستلزمات الطباعة في المغرب."],
  "hero.ctaQuote": ["Demander un devis gratuit", "اطلب عرض ثمن مجاني"],
  "hero.ctaCatalog": ["Voir le catalogue", "تصفح الكتالوج"],
  "hero.b1": ["Devis sous 48 h", "جواب خلال 48 ساعة"],
  "hero.b2": ["Livraison nationale", "توصيل وطني"],
  "hero.b3": ["Marques professionnelles", "علامات احترافية"],
  "hero.b4": ["Conseiller dédié sur WhatsApp", "مستشار عبر واتساب"],

  /* ---------------- home sections ---------------- */
  "sec.categoriesKicker": ["NOS CATÉGORIES", "أقسامنا"],
  "sec.categoriesTitle": ["Découvrez notre gamme complète de produits professionnels", "اكتشف مجموعتنا الكاملة من المنتجات الاحترافية"],
  "sec.seeProducts": ["Voir les produits", "عرض المنتجات"],
  "sec.featuredKicker": ["EN VEDETTE", "مختارات"],
  "sec.featuredTitle": ["Produits du moment", "منتجات اليوم"],
  "sec.featuredSub": ["Sélection courante — prix et disponibilité sur devis", "مختارات حالية — الثمن والتوفر عبر الطلب"],
  "sec.essKicker": ["LES PLUS UTILISÉS", "الأكثر استخداماً"],
  "sec.essTitle": ["Ce que les enseignes rachètent sans réfléchir", "ما تشتريه محلات اللافتات دون تردد"],
  "sec.essSub": ["Les références incontournables des ateliers de signalétique et d'impression, classées par usage.", "المراجع الأساسية لدى ورشات اللافتات والطباعة، مرتّبة حسب الاستعمال."],
  "sec.essPro": ["Usage pro", "استعمال مهني"],
  "sec.whyKicker": ["Pourquoi nous choisir", "لماذا تختارنا"],
  "sec.whyTitle": ["Pourquoi " + "@BRAND@" + " ?", "لماذا @BRAND@ ؟"],
  "sec.whySub": ["Ce qui fait de nous le partenaire de confiance des professionnels de la communication visuelle au Maroc.", "ما يجعلنا شريككم الموثوق لمهنيي الاتصال البصري في المغرب."],
  "sec.brandsTitle": ["Marques", "العلامات"],
  "sec.brandsSub": ["Les grandes marques distribuées", "العلامات الكبرى الموزَّعة"],
  "sec.offersKicker": ["SOLDES EN COURS", "تخفيضات جارية"],
  "sec.offersTitle": ["Jusqu'à −30 % sur une sélection", "خصومات تصل إلى 30٪ على مختارات"],
  "sec.offersSub": ["Des promotions renouvelées tout au long de l'année pour les professionnels.", "عروض متجددة طوال السنة للمهنيين."],
  "sec.offersCta": ["Profiter des offres", "استفد من العروض"],
  "sec.quoteKicker": ["DEVIS", "عرض ثمن"],
  "sec.quoteTitle": ["Demandez un devis personnalisé", "اطلب عرض ثمن مخصص"],
  "sec.quoteSub": ["Vous avez des besoins spécifiques ? Notre équipe étudie votre demande et vous transmet une offre adaptée sous 48 heures.", "لديك احتياجات خاصة؟ فريقنا يدرس طلبك ويصلك عرض مناسب خلال 48 ساعة."],
  "sec.quoteCta": ["Faire une demande de devis", "أرسل طلب العرض"],
  "sec.newsTitle": ["Ne ratez aucune offre ou nouveauté", "لا تفوّت أي عرض أو جديد"],
  "sec.newsSub": ["Abonnez-vous et recevez nos offres exclusives directement sur WhatsApp.", "اشترك واستقبل عروضنا الحصرية مباشرة عبر واتساب."],
  "sec.newsCta": ["S'abonner sur WhatsApp", "اشترك عبر واتساب"],
  "sec.trendsTitle": ["Tendances & conseils", "مقالات ونصائح"],
  "sec.trendsSub": ["Nos derniers articles métier", "أحدث مقالاتنا المهنية"],
  "sec.readMore": ["Lire l'article", "اقرأ المقال"],

  /* ---------------- products page ---------------- */
  "cat.kicker": ["Catalogue", "الكتالوج"],
  "cat.title": ["Tous les produits", "كل المنتجات"],
  "cat.results": ["produits", "منتج"],
  "cat.filters": ["Filtres", "التصفية"],
  "cat.allCategories": ["Toutes catégories", "كل الأقسام"],
  "cat.allBrands": ["Toutes marques", "كل العلامات"],
  "cat.allProducts": ["Tous les produits", "كل المنتجات"],
  "cat.inStockOnly": ["En stock uniquement", "المتوفر فقط"],
  "cat.sort": ["Trier", "الترتيب"],
  "cat.sortFeatured": ["Recommandés", "المقترحة"],
  "cat.sortName": ["Nom A→Z", "الاسم أ←ي"],
  "cat.sortNameDesc": ["Nom Z→A", "الاسم ي←أ"],
  "cat.clear": ["Effacer les filtres", "مسح التصفية"],
  "cat.empty": ["Aucun produit ne correspond. Essayez d'autres mots-clés ou changez de filtres.", "لا يوجد منتج مطابق. جرّب كلمات أخرى أو غيّر التصفية."],
  "cat.recommended": ["Recommandés pour vous", "مقترحات لك"],
  "cat.recommendedWhy": ["Basé sur votre navigation récente", "بناءً على تصفحك الأخير"],
  "cat.recent": ["Vus récemment", "شوهدت مؤخراً"],
  "cat.clearRecent": ["Effacer l'historique", "مسح السجل"],
  "cat.noRecent": ["Naviguez dans le catalogue et vos produits vus apparaîtront ici.", "تصفّح الكتالوج وستظهر منتجاتك المشاهدة هنا."],
  "cat.perPage": ["Voir plus de produits", "عرض المزيد من المنتجات"],
  "cat.showFilters": ["Afficher les filtres", "اعرض التصفية"],
  "cat.hideFilters": ["Masquer les filtres", "أخفِ التصفية"],
  "cat.filtersActive": ["actifs", "مفعّل"],

  /* ---------------- devis cart ---------------- */
  "cart.title": ["Ma sélection", "اختياري"],
  "cart.sendWa": ["Envoyer la sélection", "أرسل الاختيار"],
  "cart.toQuote": ["Continuer vers le formulaire", "أكمل نحو الاستمارة"],
  "cart.clear": ["Vider la sélection", "إفراغ الاختيار"],
  "cart.empty": ["Votre sélection est vide. Ajoutez des produits depuis le catalogue.", "اختيارك فارغ. أضف منتجات من الكتالوج."],
  "cart.added": ["Ajouté à votre sélection", "أُضيف إلى اختيارك"],
  "cart.remove": ["Retirer", "حذف"],
  "q.selected": ["Produits sélectionnés", "المنتجات المختارة"],

  /* ---------------- product page ---------------- */
  "p.inStock": ["En stock", "متوفر"],
  "p.outStock": ["Sur devis", "حسب الطلب"],
  "p.sku": ["Référence", "المرجع"],
  "p.brand": ["Marque", "العلامة"],
  "p.category": ["Catégorie", "القسم"],
  "p.attributes": ["Caractéristiques", "المواصفات"],
  "p.description": ["Description", "الوصف"],
  "p.specs": ["Caractéristiques techniques", "الخصائص التقنية"],
  "p.askPrice": ["Prix sur devis", "الثمن عند الطلب"],
  "p.priceSub": ["Tarif pro confirmé selon quantité et finition sous 48 h.", "تأكيد الثمن المهني حسب الكمية والتشطيب خلال 48 ساعة."],
  "p.colors": ["Nuancier & couleurs", "لوحة الألوان"],
  "p.colorsHint": ["Teintes indicatives à l'écran — échantillon sur demande.", "الألوان تقريبية على الشاشة — عيّنة متوفرة عند الطلب."],
  "p.colorsCount": ["couleurs", "لون"],
  "p.colorSearch": ["Filtrer par nom ou code…", "ابحث بالاسم أو الرمز…"],
  "p.selectedColor": ["Couleur sélectionnée", "اللون المختار"],
  "p.chooseColor": ["Choisir la couleur", "اختر اللون"],
  "p.chooseOptions": ["Choisir les options", "اختر المواصفات"],
  "p.colorRequired": ["Veuillez choisir une couleur avant d'ajouter au devis ou de commander.", "يرجى اختيار لون قبل الإضافة إلى عرض الثمن أو الطلب."],
  "p.colorRequiredShort": ["Couleur obligatoire", "اختيار اللون إجباري"],
  "p.optionsRequired": ["Veuillez sélectionner toutes les options requises avant de commander.", "يرجى اختيار جميع المواصفات المطلوبة قبل الطلب."],
  "p.configureTitle": ["Configurez votre produit", "اختر مواصفات المنتج"],
  "p.configReady": ["Prêt à commander", "جاهز للطلب"],
  "p.configOneRemaining": ["option requise", "خيار مطلوب"],
  "p.configRemaining": ["options requises", "خيارات مطلوبة"],
  "p.configMissing": ["À sélectionner", "يرجى اختيار"],
  "p.configSummary": ["Votre sélection", "اختيارك"],
  "p.fixedOption": ["Standard", "قياسي"],
  "p.required": ["Obligatoire", "إجباري"],
  "p.qty": ["Quantité", "الكمية"],
  "p.qtyDec": ["Diminuer la quantité", "إنقاص الكمية"],
  "p.qtyInc": ["Augmenter la quantité", "زيادة الكمية"],
  "p.noColorMatch": ["Aucune teinte ne correspond.", "لا يوجد لون مطابق."],
  "p.colorsBadge": ["coul.", "لون"],
  "p.orderWa": ["Commander sur WhatsApp", "اطلب عبر واتساب"],
  "p.askInfo": ["Demander la fiche technique", "اطلب الورقة الفنية"],
  "p.quote": ["Demander un devis pour ce produit", "اطلب عرض ثمن لهذا المنتج"],
  "p.related": ["Produits similaires", "منتجات مشابهة"],
  "p.alsoViewed": ["Souvent consultés ensemble", "يُشاهَد عادةً معاً"],
  "p.notFound": ["Produit introuvable", "المنتج غير موجود"],
  "p.notFoundSub": ["Ce produit n'est plus dans le catalogue. Parcourez nos catégories.", "هذا المنتج لم يعد في الكتالوج. تصفح أقسامنا."],
  "p.backCatalog": ["Retour au catalogue", "العودة للكتالوج"],
  "p.breadcrumbHome": ["Accueil", "الرئيسية"],
  "p.imageAlt": ["Image du produit", "صورة المنتج"],
  "p.gallery": ["Photos", "صور"],
  "p.prev": ["Image précédente", "الصورة السابقة"],
  "p.next": ["Image suivante", "الصورة التالية"],
  "p.zoomHint": ["Survolez l'image pour zoomer", "مرّر فوق الصورة للتكبير"],
  "p.fullscreen": ["Plein écran", "ملء الشاشة"],
  "p.addDevis": ["Ajouter au devis", "أضف إلى عرض الثمن"],
  "p.inDevis": ["Ajouté ✓", "مُضاف ✓"],

  /* ---------------- finder wizard ---------------- */
  "f.kicker": ["Assistant produit", "المساعد الذكي"],
  "f.title": ["Trouvez le produit qu'il vous faut", "اعثر على المنتج الذي تبحث عنه"],
  "f.sub": ["Répondez à quelques questions, on oriente votre sélection.", "أجب عن بعض الأسئلة وسنوجّه اختيارك."],
  "f.start": ["Commencer", "ابدأ"],
  "f.step": ["Question", "سؤال"],
  "f.of": ["sur", "من"],
  "f.next": ["Suivant", "التالي"],
  "f.back": ["Précédent", "السابق"],
  "f.finish": ["Voir les résultats", "اعرض النتائج"],
  "f.resultTitle": ["Votre sélection", "اختيارك"],
  "f.resultWhy": ["Correspond à vos réponses", "مطابق لإجاباتك"],
  "f.restart": ["Recommencer", "إعادة"],
  "f.waSummary": ["Demander un devis pour cette sélection", "اطلب عرض ثمن لهذا الاختيار"],
  "f.q1": ["Que souhaitez-vous réaliser ?", "ما الذي تريد تنفيذه؟"],
  "f.q2": ["Sur quel support principal ?", "على أي مادة أساسية؟"],
  "f.q3": ["Quelle pose / usage ?", "ما هي الاستخدام؟"],
  "f.q4": ["Quel budget de finition ?", "ما مستوى التشطيب؟"],
  "f.a1_1": ["Une enseigne ou un panneau lumineux", "لافتة أو لوحة مضيئة"],
  "f.a1_2": ["Des bâches, banderoles ou impressions grand format", "بنرات وطباعة كبيرة الحجم"],
  "f.a1_3": ["Du lettrage, stickers et marquage vitrine", "حروف وستيكرات وواجهات زجاجية"],
  "f.a1_4": ["Un stand, roll-up ou présentoir événementiel", "ستاند أو رول أب لعرض المنتجات"],
  "f.a1_5": ["Des LED, néon ou éclairage d'enseigne", "إضاءة LED ونيون للافتات"],
  "f.a1_6": ["Des colles, consommables ou outils d'atelier", "لواصق ومستهلكات وعدّات الورشة"],
  "f.a2_1": ["Vinyle / adhésif", "فينيل ولاصق"],
  "f.a2_2": ["Panneau rigide (ACP, plexi, PVC)", "لوحة صلبة (ACP، بليكس، PVC)"],
  "f.a2_3": ["Textile / tissu", "نسيج وقماش"],
  "f.a2_4": ["Peu importe", "لا يهم"],
  "f.a3_1": ["Usage intérieur", "استعمال داخلي"],
  "f.a3_2": ["Usage extérieur (pluie, soleil)", "استعمال خارجي (شمس ومطر)"],
  "f.a3_3": ["Les deux", "الاثنان معاً"],
  "f.a4_1": ["Standard professionnel", "قياسي احترافي"],
  "f.a4_2": ["Premium / haute durabilité", "فاخر ومتين جداً"],
  "f.a4_3": ["Je ne sais pas encore", "لم أقرر بعد"],

  /* ---------------- quote form ---------------- */
  "q.kicker": ["RFQ", "طلب ثمن"],
  "q.title": ["Demande de devis", "طلب عرض ثمن"],
  "q.sub": ["Remplissez, on prépare votre message WhatsApp automatiquement.", "املأ النموذج وسنجهّز رسالة الواتساب تلقائياً."],
  "q.name": ["Nom complet", "الاسم الكامل"],
  "q.company": ["Société / Atelier", "الشركة / الورشة"],
  "q.phone": ["Téléphone", "الهاتف"],
  "q.city": ["Ville", "المدينة"],
  "q.interest": ["Produit recherché", "المنتج المطلوب"],
  "q.category": ["Catégorie", "القسم"],
  "q.qty": ["Quantité / dimensions", "الكمية / الأبعاد"],
  "q.deadline": ["Délai souhaité", "الأجل المطلوب"],
  "q.message": ["Détails du projet", "تفاصيل المشروع"],
  "q.send": ["Envoyer sur WhatsApp", "أرسل عبر واتساب"],
  "q.required": ["Champ requis", "حقل مطلوب"],
  "q.errName": ["Merci d'indiquer votre nom.", "يرجى إدخال اسمك."],
  "q.errPhone": ["Merci d'indiquer un téléphone valide (ex: 06XXXXXXXX).", "يرجى إدخال هاتف صحيح (مثال: 06XXXXXXXX)."],
  "q.step1": ["Vos coordonnées", "معلوماتك"],
  "q.step2": ["Votre besoin", "احتياجك"],
  "q.optional": ["facultatif", "اختياري"],
  "q.waPreview": ["Votre message sera envoyé à", "ستُرسل رسالتك إلى"],
  "q.agree": ["En envoyant, vous ouvrez WhatsApp avec le message pré-rempli.", "عند الإرسال يُفتح واتساب برسالة جاهزة."],

  /* ---------------- contact ---------------- */
  "c.kicker": ["Contact", "اتصل بنا"],
  "c.title": ["Parlons de votre projet", "لنتحدث عن مشروعك"],
  "c.sub": ["La réponse la plus rapide passe par WhatsApp.", "الأسرع هو عبر واتساب."],
  "c.waCta": ["Écrire sur WhatsApp", "راسلنا عبر واتساب"],
  "c.showAddress": ["Voir l'adresse", "اعرض العنوان"],
  "c.agency": ["Agence", "وكالة"],
  "c.formTitle": ["Ou écrivez-nous directement", "أو راسلنا مباشرة"],
  "c.hq": ["Siège", "المقر الرئيسي"],
  "c.oneLine": ["WhatsApp pour aller vite, e-mail et Instagram aussi", "واتساب للأسرع، والبريد وإنستغرام أيضاً"],
  "c.answer": ["Réponse en moins d'une heure, du samedi au vendredi", "الجواب في أقل من ساعة، من السبت إلى الجمعة"],
  "c.directKicker": ["E-mail & Instagram", "البريد الإلكتروني وإنستغرام"],
  "c.directTitle": ["Écrivez-nous ou suivez-nous", "راسلنا أو تابعنا"],
  "c.directSub": ["Pour envoyer une liste, un plan ou des photos de votre projet.", "لإرسال قائمة أو تصميم أو صور مشروعك."],
  "c.directNote": ["Instagram : nouveautés, coulisses et idées d'atelier.", "إنستغرام: جديد المنتجات، كواليس الورشة وأفكار."],
  "c.orderTitle": ["Commander ou demander un prix", "اطلب أو اطلب عرض ثمن"],
  "c.orderSub": ["Envoyez la référence, la quantité et les dimensions : nous confirmons la disponibilité et le prix.", "أرسل المرجع والكمية والأبعاد: نؤكد التوفر والثمن."],
  "c.docsTitle": ["Besoin d'un catalogue ou d'une fiche technique ?", "هل تحتاج كتالوج أو ورقة تقنية؟"],
  "c.docsSub": ["Toute la documentation produit est disponible en PDF sur le site.", "كل الوثائق التقنية متوفرة PDF في الموقع."],
  "c.listAvail": ["Disponibilité et délai", "التوفر والأجل"],
  "c.listPrice": ["Prix selon les quantités", "الثمن حسب الكمية"],
  "c.listInvoice": ["Facture sur chaque commande", "فاتورة لكل طلب"],

  /* ---------------- faq ---------------- */
  "faq.kicker": ["FAQ", "الأسئلة الشائعة"],
  "faq.title": ["Questions fréquentes", "أسئلة متكررة"],
  "faq.sub": ["Tout ce qu'il faut savoir avant de commander.", "كل ما تحتاج معرفته قبل الطلب."],
  "faq.more": ["Une autre question ? Écrivez-nous.", "سؤال آخر؟ راسلنا."],

  /* ---------------- about ---------------- */
  "about.kicker": ["À propos", "من نحن"],
  "about.title": ["Votre partenaire matériaux", "شريكك في المواد"],

  /* ---------------- catalogues ---------------- */
  "catl.kicker": ["Catalogue produits", "كتالوج المنتجات"],
  "catl.title": ["Le catalogue complet", "الكتالوج الكامل"],
  "catl.sub": ["Toute la gamme, classée par catégorie puis par usage professionnel. Un seul PDF — chaque image et chaque lien y renvoie vers le site.", "كل المنتجات، مرتّبة حسب القسم ثم حسب الاستعمال المهني. ملف PDF واحد — كل صورة وكل رابط يعيد إلى الموقع."],
  "catl.open": ["Ouvrir le PDF", "افتح PDF"],
  "catl.download": ["Télécharger le PDF", "حمّل ملف PDF"],
  "catl.essentials": ["Les essentiels des enseignes", "أساسيات محلات اللافتات"],
  "catl.essentialsSub": ["Les références les plus achetées par les ateliers de signalétique et d'impression.", "المراجع الأكثر شراءً لدى ورشات اللافتات والطباعة."],
  "catl.byCat": ["Classé par catégorie", "مرتّب حسب القسم"],
  "catl.updated": ["Mis à jour le", "آخر تحديث"],
  "catl.count": ["références", "مرجع"],
  "catl.print": ["Version imprimable", "نسخة للطباعة"],
  "catl.empty": ["Le catalogue est en cours de génération.", "جارٍ إنشاء الكتالوج."],
  "catl.nuanciers": ["Nuanciers couleurs & finitions", "لوحات الألوان والتشطيبات"],
  "catl.nuanciersSub": ["Consultez nos nuanciers interactifs en ligne et retrouvez les planches couleurs complètes dans le PDF.", "تصفّح لوحات الألوان التفاعلية مباشرة أو داخل ملف PDF."],
  "catl.seeSwatches": ["Voir le nuancier", "عرض الألوان"],

  /* ---------------- share ---------------- */
  "share.btn": ["Partager", "مشاركة"],
  "share.wa": ["Partager sur WhatsApp", "شارك عبر واتساب"],
  "share.fb": ["Partager sur Facebook", "شارك على فيسبوك"],
  "share.copy": ["Copier le lien", "انسخ الرابط"],
  "share.copied": ["Lien copié ✓", "تم نسخ الرابط ✓"],
  "share.native": ["Autres applications", "تطبيقات أخرى"],

  /* ---------------- trends ---------------- */
  "tr.kicker": ["Tendances", "مقالات"],
  "tr.title": ["Tendances & conseils métier", "مقالات ونصائح مهنية"],
  "tr.empty": ["Bientôt de nouveaux articles.", "مقالات جديدة قريباً."],

  /* ---------------- footer ---------------- */
  "ftr.menu": ["Menu du site", "قائمة الموقع"],
  "ftr.categories": ["Catégories", "الأقسام"],
  "ftr.contact": ["Nous contacter", "تواصل معنا"],
  "ftr.follow": ["Suivez-nous", "تابعنا"],
  "ftr.newsletter": ["Offres & nouveautés", "عروض وأخبار"],
  "ftr.rights": ["Tous droits réservés.", "جميع الحقوق محفوظة."],
  "ftr.legal": ["Mentions légales", "إشعار قانوني"],
  "ftr.privacy": ["Confidentialité", "الخصوصية"],
  "ftr.terms": ["CGV", "شروط البيع"],
  "ftr.cookies": ["Cookies", "ملفات الارتباط"],
  "ftr.reseller": ["Matériaux publicitaires", "مواد إشهارية"],
  "ftr.contactNote": ["WhatsApp pour une réponse rapide — aussi par e-mail et sur Instagram.", "واتساب للحصول على رد سريع — وأيضاً عبر البريد وإنستغرام."],
  "ftr.aboutShort": ["Votre partenaire matériaux publicitaires au Maroc : supports, encres, LED, colles et outillage, livrés partout.", "شريكك في المواد الإشهارية بالمغرب: أحبار، دعامات، إضاءة LED، غراء وأدوات، توصيل لكل المغرب."],
  "ftr.sourceNote": ["Catalogue synchronisé automatiquement", "كتالوج متزامن تلقائياً"],
  "ftr.synced": ["Mise à jour", "آخر تحديث"],

  /* ---------------- misc ---------------- */
  "u.loading": ["Chargement…", "جارٍ التحميل…"],
  "u.error": ["Impossible de charger le catalogue.", "تعذّر تحميل الكتالوج."],
  "u.retry": ["Réessayer", "أعد المحاولة"],
  "u.whatsapp": ["WhatsApp", "واتساب"],
  "u.viewProduct": ["Voir le produit", "عرض المنتج"],
  "u.new": ["Nouveau", "جديد"],
  "u.sale": ["Promo", "تخفيض"],
  "u.openMenu": ["Ouvrir le menu", "افتح القائمة"],
  "u.langSwitch": ["Passer en arabe", "التبديل إلى الفرنسية"],
  "u.langCode": ["AR", "FR"],
  "u.results": ["résultats", "نتيجة"],
  "u.clear": ["Effacer", "مسح"],
  "u.yes": ["Oui", "نعم"],
  "u.no": ["Non", "لا"],
};

/* Top-level category names — Arabic display (French kept as-is by default) */
export const CATEGORY_AR = {
  "supports-souples": "مواد طباعة مرنة",
  "supports-rigides": "ألواح وصفائح صلبة",
  "support-plv-presentoirs": "عرض ورول أب",
  "eclairage-solutions-led": "إنارة وحلول LED",
  "consommables": "مستهلكات الطباعة",
  "outillages-equipements": "عدّات ومعدّات",
  "colles-adhesifs": "لواصق وتثبيت",
  "accessoires-divers": "إكسسوارات ومتنوعات",
};

const LANG_KEY = "np_lang";

/* Section heading suffixes handled per-locale */
export const LOCALE = { current: "fr", dir: "ltr" };

function readSavedLocale() {
  try {
    const v = localStorage.getItem(LANG_KEY);
    return v === "ar" || v === "fr" ? v : "";
  } catch { return ""; }
}

function pickLocale() {
  const saved = readSavedLocale();
  if (saved) return saved;
  const pref = CONFIG.DEFAULT_LOCALE;
  if (pref !== "auto") return pref;
  const nav = (navigator.languages && navigator.languages[0]) || navigator.language || "fr";
  return String(nav).toLowerCase().startsWith("ar") ? "ar" : "fr";
}

export function setLocale(lang) {
  const next = lang === "ar" ? "ar" : "fr";
  try { localStorage.setItem(LANG_KEY, next); } catch { /* private mode */ }
  location.reload();
}

export function initI18n() {
  LOCALE.current = pickLocale();
  LOCALE.dir = LOCALE.current === "ar" ? "rtl" : "ltr";
  const html = document.documentElement;
  html.lang = LOCALE.current;
  html.dir = LOCALE.dir;
  document.body?.classList.toggle("rtl", LOCALE.dir === "rtl");
}

export function isAr() { return LOCALE.current === "ar"; }

/** Translate a key. @BRAND@ placeholder is replaced by the reseller brand. */
export function t(key) {
  const row = STR[key];
  if (!row) return key;
  const s = row[LOCALE.current === "ar" ? 1 : 0];
  return s.replace("@BRAND@", CONFIG.BRAND.name);
}

/** Fill every [data-i18n] element in the document. */
export function applyI18n(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((el) => {
    // Skip no-op writes: the French copy is baked into the HTML, and
    // reassigning identical textContent forces a re-paint of the hero H1
    // (which the browser counts as a new LCP candidate after boot).
    const next = t(el.getAttribute("data-i18n"));
    if (el.textContent !== next) el.textContent = next;
  });
  root.querySelectorAll("[data-i18n-attr]").forEach((el) => {
    // format: "attr:key,attr:key"
    el.getAttribute("data-i18n-attr").split(",").forEach((pair) => {
      const [attr, key] = pair.split(":");
      if (!attr || !key) return;
      const a = attr.trim(), next = t(key.trim());
      if (el.getAttribute(a) !== next) el.setAttribute(a, next);
    });
  });
}
