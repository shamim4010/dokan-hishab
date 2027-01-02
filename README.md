# 🖨️ দোকান হিসাব — কম্পিউটার দোকানের আয়-খরচের অ্যাপ

ফটোকপি, প্রিন্ট, ছবি, চাকরির আবেদন, অনলাইন ফর্ম ইত্যাদি কাজের দৈনিক আয়-খরচ, বাকি খাতা আর রিপোর্ট রাখার অ্যাপ। বাংলা UI, মোবাইলে চলে।

## যা যা আছে
- **v126 সহজ রিপোর্ট:** রিপোর্ট খুললেই আগে মোট বিক্রি, হাতে পেয়েছি, বাকি গেছে, খরচ, বড় করে ক্যাশ থাকে, বর্তমান মোট পাওনা আর মোট দেনা; ক্যাশের সূত্র সহজ বাংলায় সংখ্যা বসিয়ে দেখানো। তারিখ/Excel/Print, লাভ-ক্ষতি/চার্ট, বাকি-দেনা বিস্তারিত, দিন অনুযায়ী, সার্ভিস/খাত, সব হিসাব আর পাওনার তালিকা বন্ধ box এ, tap করলেই খুলবে। হিসাবের logic/data বদলায়নি।
- **v125 খাতা খোলার error fix:** customer khata খুলতে গেলে `_navRestoring is not defined` error আসত, v124 back-button rewrite এ পুরনো variable এর reference রয়ে গিয়েছিল, সেটা সরানো হয়েছে।
- **v124 বাকি সব bug fix:** phone back button loop বন্ধ, staff এর viewProfit বন্ধ থাকলে লাভ/খরচের দাম কোথাও দেখা যাবে না, মোবাইল নম্বর receipt/search এ masked (পুরা শুধু খাতা/ledger/statement এ), dashboard-report বাকি মিল (আমাদের হিসাব আলাদা করে দেখানো, বাকি থাকা খাতা delete block), customer merge এ WhatsApp/Messenger/নোট/লিমিট/তারিখ থাকে, FIFO aging, ledger/statement/Excel এ মাফের balance, cash closing preview এ adjustment + repeat/future/negative block, সব জায়গায় বাংলা ডিজিটের টাকা, stale total auto-refresh, double-tap এ duplicate হিসাব হবে না, future তারিখের হিসাব block, validation, statement fresh + ঢাকার তারিখ + Messenger copy, service worker statement/privacy আটকায় না, মহাজন/কিস্তি delete এ double CONFIRM, logout এ token বাতিল, chart ঢাকার তারিখে, 25MB পর্যন্ত backup import, backup থেকে staff restore হলে disabled থাকে admin password reset করলেই চালু হয়, আসল /privacy page, PWA PNG icon, bottom nav modal এর নিচে, dark contrast, Excel আলাদা মোট + cached total ঠিক।
- **v123 serious 5 security fix:** XSS বন্ধ, login token HttpOnly cookie তে, staff permission bypass বন্ধ, একই নামে অন্যের হিসাব edit বন্ধ (user ID দিয়ে যাচাই), database না পেলে demo mode এ হিসাব চলবে না (fail-closed), backup restore নিরাপদ।
- **v122 statement ছবি fix:** WhatsApp/Messenger message এ statement ছবির link ঠিকমতো ঢোকে, হালকা JPEG preview।
- **v121 সহজ Smart Restore + standard backup:** File বাছলেই নতুন/duplicate হিসাব আগেই দেখাবে। Smart Restore default, শুধু নতুন data যোগ হবে, একই backup বারবার দিলেও হিসাব/গ্রাহক/স্টক/সার্ভিস duplicate হবে না, বাকি গরমিল হবে না। Full Restore আলাদা option, দুই ক্ষেত্রেই আগে safety snapshot। Backup এখন schemaVersion 9 JSON, SHA-256 checksum আর stable backupId সহ। Standard ZIP এর ভিতরে manifest.json, backup.json, entries/customers/stock/prices CSV আর README থাকে। Restore এ আমাদের ZIP/JSON, পুরনো backup, অন্য app এর common JSON (transactions/clients/products) আর Excel CSV চলবে। Password/Drive token কখনো backup এ যায় না।
- **v54 লাভ/ক্ষতি হিসাব সরানো:** ড্যাশবোর্ড দিনের card, সব হিসাব popup, রিপোর্ট, দিন অনুযায়ী হিসাব, সার্ভিসে বিক্রি, সার্ভিস table, অপারেটর table, print রিপোর্ট, insights আর daily summary থেকে লাভ/ক্ষতির card, column আর লেখা সব সরানো। বিক্রি, হাতে পেয়েছি, বাকি, খরচ আর ক্যাশ থাকে আগের মতোই।
- **v53 সার্ভিস card পরিষ্কার:** নতুন হিসাবের সার্ভিস card এ শুধু সার্ভিসের নাম, নিচে দাম/একক (৳২/পৃষ্ঠা জাতীয়) লেখা নাই। সার্ভিস বাছলেই দাম field এ দাম auto বসে আগের মতোই। Textbox এর example/placeholder লেখা হালকা faint, type করলেই সরে যায়।
- **v52 সব পেজ পরিষ্কার:** নতুন হিসাব, ড্যাশবোর্ড, রিপোর্টসহ সব পেজে ডুপ্লিকেট heading, লম্বা label, placeholder আর helper লেখা সরিয়ে ছোট label রাখা হয়েছে; রিপোর্ট থেকে “হিসাবটা এভাবে মিলবে” section আর আলাদা হিসাবের নগদ লাভ/ক্ষতি ও স্টকের মূল্য card সরানো হয়েছে (print রিপোর্টেও formula section নাই; নেওয়া/ফেরত থাকলে শুধু ওই দুই অঙ্ক দেখায়)। ড্যাশবোর্ডের হাতে পেয়েছি দুই box আর ক্যাশ থাকে যোগ-বিয়োগ আগের মতোই। সব field, হিসাব আর function আগের মতোই।
- **v50 code clean:** dead CSS (85+12টা unused selector), unused `showLedger`/`operatorName`/`signedBn` আর server এর unused `dbAdmin` সরানো। কোনো feature, হিসাব বা design বদলায় নাই, v48/v49 behavior হুবহু এক।
- ড্যাশবোর্ড: আজকের ও এই মাসের আয়, খরচ, লাভ, শেষ ৩০ দিনের চার্ট, ক্যাটাগরি হিসাব, মোট বাকি
- আয় ক্যাটাগরি: ফটোকপি, প্রিন্ট (সাদা-কালো), প্রিন্ট (কালার), ছবি/পাসপোর্ট, চাকরির আবেদন, অনলাইন ফর্ম, ল্যামিনেশন, স্পাইরাল বাইন্ডিং, কম্পিউটার সার্ভিস, অন্যান্য
- খরচ ক্যাটাগরি: কাগজ, কালি/টোনার, বিদ্যুৎ, ভাড়া, ইন্টারনেট, যাতায়াত, অন্যান্য
- এন্ট্রি যোগ / ঠিক করা / মোছা, তারিখ ও লেখা দিয়ে খোঁজা
- বাকি খাতা: গ্রাহকের নাম, মোবাইল, বাকি, টাকা জমা নেওয়া, বাকি বাড়ানো
- **v47 হাতে পেয়েছি card এ দুইটা ছোট box:** ড্যাশবোর্ড দিনের হিসাবের **হাতে পেয়েছি** card এর ভিতরে ছোট দুইটা box: **বিক্রি থেকে জমা** + **বাকি আদায়**, দুইটা মিলেই উপরের total হাতে পেয়েছি। অন্য কোথাও বাড়তি formula লেখা নাই।
- **v46 ড্যাশবোর্ড আগের মতো সহজ:** v45 এর শুরুর ক্যাশ বসাও বাটন, ক্যাশ মাইনাসের note আর বাড়তি formula লেখা সরানো। ড্যাশবোর্ড আগের সহজ রূপে, ক্যাশ plus minus করেই আসে, আমাদের হিসাবের পাওনা আগের মতোই দেনা পাওনার হিসাবে থাকে।
- **v44 আমাদের হিসাব নাম:** বাকির খাতার tab আর heading এ এখন **আমাদের হিসাব** লেখা থাকবে।
- **v43 সাম্প্রতিক লেনদেন button-only দিন বদল:** scroll button দুইটা সাম্প্রতিক লেনদেনের উপরে, মাঝখানে কোন দিন, তারিখ, কয়টা লেনদেন আর অবস্থান। আঙুল দিয়ে পাশে swipe/scroll করে দিন বদলানো যাবে না, শুধু উপরের ‹ › button (আর ১ মাসের মোট button) দিয়েই দিন বদলাবে; পেজের vertical scroll আগের মতোই চলবে। দিনের হিসাব card এর swipe আগের মতোই আছে।
- **v42 টাকা নেওয়ার হিসাব বাকির খাতায়:** ড্যাশবোর্ড (আর ক্যাশ পেজ) থেকে **টাকা নিলাম / ফেরত জমা** বাটন আর **টাকা নেওয়ার হিসাব** section সরানো। বাকির খাতা পেজে এখন দুইটা tab: **সবার বাকি** (গ্রাহকদের বাকি) আর **আমাদের হিসাব** (login user দের আলাদা পাওনা account, user যোগ হলেই account নিজে নিজে আসবে, শূন্য balance হলেও)। টাকা নিলাম/ফেরত জমা বাটন শুধু আমাদের হিসাব section এর card এই থাকবে। একই নামের গ্রাহক (যেমন মোবাইলসহ Shamim) আর login user এর account (SHAMIM) সম্পূর্ণ আলাদা, সবার বাকি/entry form এর গ্রাহক list এ login user account ঢুকবে না।
- **v39 ব্যবসা থেকে টাকা নেওয়া (login user অনুযায়ী আলাদা পাওনা):** ড্যাশবোর্ড আর ক্যাশ পেজে **টাকা নিলাম / ফেরত জমা** বাটন (শুধু অ্যাডমিন তুলবে)। কে টাকা নিলো তার login user নাম select করলে ক্যাশ থেকে টাকা কমবে আর পাওনা ওই user এর আলাদা account এই উঠবে, একই নামের গ্রাহকের বাকির সাথে মিশবে না। ড্যাশবোর্ডে **টাকা নেওয়ার হিসাব** section এ প্রতিটা login user এর আলাদা card: বর্তমান পাওনা balance, মোট নিয়েছে, ফেরত দিয়েছে, ওই card থেকেই নেওয়া/ফেরত। ফেরত জমা দিলে ক্যাশ বাড়বে, ওই নামের পাওনা কমবে, পাওনার বেশি ফেরত দেওয়া যাবে না। নেওয়া/ফেরত বিক্রি বা খরচ নয়, লাভ বদলায় না, সব মিলিয়ে মোট টাকা (ক্যাশ + পাওনা) দুই ক্ষেত্রেই একই থাকে। সাম্প্রতিক লেনদেনে আলাদা **নেওয়া/ফেরত** tab, দিনের card, রিপোর্ট, ক্যাশ পেজ, বাকির খাতা আর CSV তেও আলাদা করে দেখা যায়।
- **v38 দিনের হিসাব heading পরিষ্কার:** ড্যাশবোর্ডে **দিনের হিসাব** heading এর পাশে শুধু ছোট pill **সব হিসাব ›** বাটন, বাড়তি লেখা নাই।
- **v37 ক্লোজ বাকির card নাই:** ড্যাশবোর্ডে বাকির card শুধু এখনো পাওনা থাকলেই থাকবে। কোনো দিনের বাকি জমা/মাফ হয়ে ক্লোজ হয়ে গেলে ওই দিনের card এ বাকির অঙ্ক আর card কোনোটাই থাকবে না, আংশিক বাকি থাকলে শুধু এখনো পাওনা অংশটাই **এখনো বাকি আছে** card এ দেখাবে (FIFO তে পুরনো বাকি আগে ক্লোজ হয়)। কারো বাকি না থাকলে উপরের **গ্রাহকের কাছে পাওনা** box আর **সব হিসাব** popup এর পাওনা card-ও থাকবে না, ক্যাশের box full-width হবে। মোট টাকা = ক্যাশ + এখনো পাওনা, ক্লোজ বাকি মোটে গোনা হয় না। রিপোর্টের ঐতিহাসিক **বাকিতে গেছে** আগের মতোই থাকে।
- **v36 দিনের card hide:** একবারে শুধু এক দিনের card দেখা যায়, বাকি card পাশে hide, পরের card-এর কিনারাও দেখা যায় না। হাত দিয়ে swipe করে অথবা card-এর নিচের ‹ › বাটন চেপে দিন বদলানো যায়, dot-ও নিচে বাটন দুইটার মাঝখানে।
- **v35 দিন অনুযায়ী scroll card:** ড্যাশবোর্ডে ৭ দিনের মোট হিসাবের section বাদ। **দিনের হিসাব**-এ আজকের কার্ড প্রথমে, পাশে scroll/swipe (অথবা দুই পাশের ‹ › বাটন) করলে গতকাল, তার আগের দিন, এভাবে আগের ৭ দিনের প্রতিদিনের আলাদা হিসাব কার্ড আসে। প্রতিটা কার্ডে কোন দিন (আজকে/গতকাল/বার), তারিখ, বিক্রয়, হাতে পেয়েছি, বাকিতে গেছে, খরচ, লাভ/ক্ষতি। নিচে dot দিয়ে কোন দিনে আছো বোঝা যায়। **সব হিসাব দেখো** popup এ এখন শুধু সব সময়ের হিসাব। রিপোর্টের তারিখ বেছে/রেঞ্জের হিসাব আগের মতোই।
- **v34 শেষ ৭ দিন + তারিখ বেছে রিপোর্ট:** ড্যাশবোর্ডে আজকের হিসাবের নিচে **শেষ ৭ দিনের হিসাব** section (আজসহ আগের ৬ দিন, ঢাকার তারিখ): ৭ দিনে বিক্রি, হাতে পেয়েছি, বাকিতে গেছে (বাকি আদায়সহ), খরচ, লাভ/ক্ষতি। **সব হিসাব দেখো** popup এর উপরেও একই ৭ দিনের হিসাব, নিচে সব সময়ের হিসাব। রিপোর্ট page নতুন করে: খুললেই **আজকের রিপোর্ট**, উপরে বড় preset বাটন (আজ/গতকাল/শেষ ৭ দিন/এই মাস/এই বছর/সব হিসাব), একটা তারিখ বেছে ওই দিনের রিপোর্ট আর থেকে-পর্যন্ত রেঞ্জের রিপোর্ট, যত পুরনো তারিখই হোক। রিপোর্টের কার্ড বড় লেখায়: বিক্রি, হাতে পেয়েছি, বাকিতে গেছে, বাকি আদায়, খরচ, লাভ/ক্ষতি, নগদ লাভ, স্টকের মূল্য। দিন অনুযায়ী টেবিলে বাকিতে গেছে/বাকি আদায় কলাম, তারিখে চাপ দিলে ওই দিনের রিপোর্ট। বাকি জমা নতুন বিক্রি নয়, শুধু হাতে পাওয়ায় যোগ হয়।
- **v33 আজকের হিসাব + সব হিসাব popup:** ড্যাশবোর্ডের কার্ড এখন **আজকের হিসাব** (ঢাকার আজকের তারিখ অনুযায়ী, গতকালেরটা ঢোকে না): আজকে বিক্রয় হয়েছে, আজকে হাতে পেয়েছি (বাকি আদায়সহ), আজকে বাকিতে গেছে, আজকের মোট খরচ, আজকের লাভ/ক্ষতি। সবার উপরে সব মিলিয়ে মোট টাকা (ক্যাশ + পাওনা) আর ক্যাশ/পাওনা ছোট box আগের মতোই। সব সময়ের মোট হিসাব dashboard এ সরাসরি নাই, **সব হিসাব দেখো** বাটনে popup খোলে: মোট টাকা, ক্যাশ, পাওনা, মোট বিক্রি, হাতে পেয়েছি, বাকিতে গেছে, মোট খরচ, মোট লাভ/ক্ষতি। সাম্প্রতিক লেনদেনের সব/আয়/খরচ/বাকি জমা section আর নম্বর hide আগের মতোই।
- **v32 ড্যাশবোর্ড মোট টাকা + কার্ড:** সবার উপরে **সব মিলিয়ে মোট টাকা** box, হিসাবটা ক্যাশে এখন আছে + গ্রাহকের কাছে পাওনা, নিচে ছোট করে সূত্রটাও লেখা। তার নিচে ক্যাশ আর পাওনা ছোট দুই box পাশাপাশি। **মোট হিসাব** এখন আলাদা আলাদা কার্ড: মোট বিক্রি হয়েছে, হাতে পেয়েছি, বাকিতে গেছে, মোট খরচ, মোট লাভ (ক্ষতি হলে মোট ক্ষতি)। সাম্প্রতিক লেনদেনের সব/আয়/খরচ/বাকি জমা section আর নম্বর hide আগের মতোই।
- **v31 সহজ ড্যাশবোর্ড:** উপরে ছোট দুই box পাশাপাশি, **ক্যাশে এখন আছে** (খরচ বাদ দিয়ে) আর **গ্রাহকের কাছে পাওনা** (কয়জনের বাকি)। নিচে শুধু **মোট হিসাব**: মোট বিক্রি হয়েছে, হাতে পেয়েছি (বাকি আদায়সহ), বাকিতে গেছে (এখনো পাওনাসহ)। আজকের আলাদা card আর ৭ দিনের chart dashboard থেকে বাদ, সাম্প্রতিক লেনদেনের সব/আয়/খরচ/বাকি জমা section আর নম্বর hide আগের মতোই।
- **v30 (v27 + শুধু নম্বর hide):** v28/v29 এর dashboard totals/widget/গত হিসাব/admin edit anywhere সরানো, v27 অবস্থায় ফেরত। শুধু গ্রাহকের মোবাইল list/সাম্প্রতিক লেনদেনে `017****742` আকারে hide, পুরা নম্বর শুধু গ্রাহকের খাতায়।
- **v27 সাম্প্রতিক লেনদেন ভাগ ভাগ:** ড্যাশবোর্ডের সাম্প্রতিক লেনদেনে tab/chip: **সব** (সবকিছু, আয়/খরচ/বাকি জমা আলাদা heading section এ ভাগ করা, মেশানো না), **আয়**, **খরচ**, **বাকি জমা** আলাদা tab, প্রতিটায় শুধু ওই ধরনের হিসাব, সংখ্যা আর মোটসহ। Dashboard আগের মতোই clear।
- **v26 শূন্য বাকি মেম্বার বাকির পেজে:** নতুন মেম্বার শূন্য বাকি নিয়ে যোগ হলেও বাকির হিসাব পেজে দেখাবে, বাকি আছে এমনরা উপরে আর শূন্য বাকি মেম্বার নিচে আলাদা section এ। মোট বাকি পাওনা শুধু বাকি আছে এমনদের থেকেই গোনা হয়। নাম/মোবাইল search আর এলাকা filter শূন্য বাকি মেম্বারের জন্যও কাজ করে, মেম্বার যোগের পর search/filter পরিষ্কার হয়ে নতুন মেম্বার সাথে সাথে দেখা যায়।
- **v25 বিবরণ নিচে + preview + পরিষ্কার বাকি card:** নতুন হিসাব form এ বিবরণ একদম নিচে (save এর ঠিক আগে, বড় box)। বাকি থাকবে + সম্পূর্ণ টাকা রিসিভ বাটন দুইটা নিচে ছোট করে পাশাপাশি, মোট আর জমা সমান হলে দুইটাই লুকানো, কম/বেশি হলেই আসে। নিচে Preview: মোট − জমা = বাকি কত, কার নামে কত বাকি উঠবে (নতুন গ্রাহকের নাম লিখলেও live), সম্পূর্ণ রিসিভে ছাড়ের preview, জমা বেশি হলে সতর্কবার্তা। বাকির list card এ শুধু নাম, মোবাইল, এলাকা, মোট বাকি আর ৩টা total box, entry detail শুধু গ্রাহকের খাতার ভিতরে। খাতা/detail/card এ বিবরণ বড় ও স্পষ্ট font এ।
- **v24 hierarchy UI:** পুরো app এ প্রয়োজনীয় জিনিস বড় করে উপরে, কম প্রয়োজনীয় (তারিখ/সেভ সময়/operator) ছোট করে পাশে/নিচে। বাকি থাকবে + সম্পূর্ণ রিসিভ টিক পাশাপাশি, জমা নাও + নতুন বাকি পাশাপাশি বড় button। সব বিবরণ/নোট/কারণ box বড় textarea। গ্রাহকের খাতায় table এর বদলে পরিষ্কার card: সার্ভিস+বিবরণ বড়, এখন বাকি ডানে বড়, তারিখ/সময় নিচে ছোট।
- **v23 entry form + clean polish:** বিবরণ বড় textarea, ধরনের পরেই উপরে full-width। গ্রাহক/বাকির ঘর default লুকানো, বাকি থাকলে automatic আসে অথবা “বাকি থাকবে” টিক দিলে আসে; সম্পূর্ণ রিসিভ/বাকি না থাকলে লুকানো থাকে। মোট বিক্রিতে অপ্রয়োজনীয় জমা/একক তারিখ ঘর নাই। পুরো app এ consistent spacing, typography, button, card, chip, modal, table; নিয়মিত খরচ আর Audit ইতিহাস collapsible, clutter কম।
- **v21 dynamic মেম্বার/search/এলাকা:** নতুন মেম্বার যোগ বাটনে click করলে popup খোলে (নাম, মোবাইল, ঠিকানা, শুরুর বাকি, নোট), save হলে popup বন্ধ হয়ে list reload ছাড়াই update হয়। বাকি/কাস্টমার list এ নাম বা মোবাইলের অংশ লিখলেই dynamic search (বাংলা সংখ্যা, +880, space/hyphen চলবে)। ঠিকানা/এলাকা থেকে dynamic এলাকা chip (যেমন Rajpur) আসে, chip + নাম/নম্বর search একসাথে কাজ করে। সব select custom picker/chip, native browser dropdown CSS দিয়েও লুকানো, কখনো দেখা যায় না।
- **v19 এক গ্রাহক এক খাতা:** একই নাম + একই মোবাইল হলে duplicate খাতা হবে না, নতুন বাকি আগের খাতাতেই যোগ হবে, আগের duplicate গুলো পড়ার সময় নিজে এক হয়ে যাবে (শুরুর বাকি/জমা/মাফ/entry সব এক খাতায়)। নতুন গ্রাহক যোগ আর বাকির হিসাব আলাদা section। গ্রাহকের নামে click করলে তার নিজের খাতার page: মোট বাকি, কোন দিনের কিসের বাকি, কয় টাকা কিভাবে/কার কাছে আদায়, সব লেনদেন। বাকি শূন্য হলেও ওই খাতায় নতুন বাকি যোগ করা যায়।
- **v19 ১ মিনিট edit/delete:** সাধারণ user হিসাব save এর ১ মিনিটের ভিতরেই edit/delete করতে পারবে (card এ countdown, পার হলে button লক, server থেকেও block), অ্যাডমিন প্যানেল থেকে যেকোনো সময় edit/delete চলবে।
- **v17 clear transaction card:** সাম্প্রতিক/আয়/খরচ/রিপোর্ট/search সব জায়গায় table এর বদলে পরিষ্কার card (ধরন রং, বড় টাকা, সার্ভিস/কারণ, বিবরণ, তারিখ+সেভ সময়, মাধ্যম, operator, অবস্থা); card এ click করলেই popup এ সব detail (পরিমাণ×রেট, মোট/জমা/ছাড়/বাকি, গ্রাহক+মোবাইল, লেনদেন নম্বর) আর রসিদ/এডিট/মোছা button
- **v15 simple খরচ:** খরচে শুধু কি জন্য খরচ (chip) + বিবরণ + কয় টাকা + তারিখ (আজ default, সময় save এ automatic) + কিভাবে দিলা; quantity/rate/জমা/বাকি/গ্রাহক নাই
- **v15 logical বাকি:** বাকি entry থেকে derived (opening + entry due − জমা − মাফ), FIFO জমা, প্রতি এন্ট্রিতে বাকি/বয়স, aging bucket, overpayment block, edit/delete/restore এ sync, সম্পূর্ণ রিসিভ tick কখনো বাকিতে ওঠে না, বাকি জমা নতুন বিক্রি নয়
- দৈনিক/মাসিক রিপোর্ট (তারিখ বেছে), CSV ডাউনলোড (Excel এ খোলে)
- **লগইন সিস্টেম (v5):** প্রথমে login page, নাম বেছে (dropdown) নিজের পাসওয়ার্ড দিয়ে ঢুকতে হয়। হিসাব সবসময় লগইন করা user এর নামেই ওঠে (server থেকে বাধ্যতামূলক), অন্যের নামে তোলা যায় না
- মালিক/admin: `ADMIN_USERNAME` (default `admin`) + `ADMIN_PASSWORD` env দিয়ে লগইন, admin panel এ আলাদা পাসওয়ার্ড লাগে না। Admin panel থেকে user তৈরি/বদল/বন্ধ/মোছা, পাসওয়ার্ড reset, role (admin/user) দেওয়া যায়
- User password scrypt hash (salt সহ) হিসেবে থাকে, plain password কোথাও থাকে না; session token signed, ৭ দিন মেয়াদ

## চালানো
```bash
npm install
npm start
# ব্রাউজারে খোলো: http://localhost:3000
```
`MONGODB_URI` না দিলে অ্যাপ demo mode এ চলবে (ডেটা মেমরিতে, সার্ভার বন্ধ হলে মুছে যাবে)। স্থায়ী ডেটার জন্য MongoDB Atlas লাগবে।

## MongoDB Atlas সেটআপ (ফ্রি)
1. https://www.mongodb.com/cloud/atlas এ যাও, **Sign up** করো (Google দিয়েও হয়)।
2. **Create a cluster** → **M0 FREE** বেছে নাও → Create।
3. **Database Access** → Add New Database User → username ও password দাও (মনে রাখো)।
4. **Network Access** → Add IP Address → **Allow Access from Anywhere (0.0.0.0/0)** → Confirm।
5. Cluster এর **Connect** → **Drivers** → connection string কপি করো, দেখতে এমন:
   `mongodb+srv://USERNAME:PASSWORD@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority`
6. `.env.example` কপি করে `.env` বানাও, সেখানে নিজের username/password বসিয়ে `MONGODB_URI=` এ পুরো string টা দাও। ডেটাবেসের নাম চাইলে `.net/` এর পরে `dokan_hishab` লিখো।
7. `npm start` — কনসোলে `✅ MongoDB Atlas connected` দেখলেই হয়ে গেছে।

## Render এ ফ্রি ডিপ্লয় (মোবাইল থেকে ব্যবহারের জন্য)
1. প্রজেক্টটা GitHub এ তোলো।
2. https://render.com → New → **Blueprint** → repo বেছে নাও (`render.yaml` নিজে থেকে পড়বে), অথবা New Web Service: Build `npm install`, Start `npm start`।
3. Environment এ `MONGODB_URI` (Atlas string), `ADMIN_PASSWORD` (মালিকের পাসওয়ার্ড) আর চাইলে `ADMIN_USERNAME` বসাও।
4. Deploy হলে Render একটা লিংক দিবে, সেটা মোবাইলে খুললেই অ্যাপ।

## ফাইল
- `server.js` — Express API + MongoDB (mongoose), URI না থাকলে in-memory fallback
- `public/index.html` — বাংলা UI (ড্যাশবোর্ড, এন্ট্রি, বাকি খাতা, রিপোর্ট)
- `.env.example` — সেটিংসের নমুনা
- `render.yaml` — Render ফ্রি ডিপ্লয় কনফিগ

## v2 Advanced Features (2026-12-29)
- রেট চার্ট: সার্ভিস অনুযায়ী রেট, পরিমাণ × রেট = মোট auto হিসাব, এক ক্লিকে দ্রুত যোগ
- গ্রাহক ও বাকি রিমাইন্ডার (dashboard এ), বাকি জমা দিলে আয়ে auto যোগ
- দৈনিক ক্যাশ ক্লোজিং: শুরুর ক্যাশ, গুনে পাওয়া, পার্থক্য
- মাসিক লাভ chart (১২ মাস), সার্ভিস pie chart, সেরা সার্ভিস
- Search/filter (ক্যাটাগরি সহ) + ঠিক/মোছার ইতিহাস
- প্রত্যেক এন্ট্রির রসিদ print (🧾 বাটন)
- Backup JSON export/import, CSV export
- PIN লক সেটিংস থেকে, Dark mode 🌙
- স্টক: কাগজ/কালি inventory, কম হলে সতর্ক
- মাসিক টার্গেট ও progress bar

## v3 Premium (2026-12-29)
Navy/slate premium design, Hind Siliguri, sidebar desktop + bottom nav mobile.
Dashboard sales vs collected vs profit, 4 charts, Bengali insights.
Services with price/cost/category/enable-disable + sales/profit stats.
Transactions: payment method (Cash/bKash/Nagad/Bank), paid/due split, unique txn ID,
soft delete, audit history, validation (paid cannot exceed total).
Customer ledger: profile, partial payments, statement print, due aging.
Accounting rule: customer due payment is cash collection only, never new revenue.
Recurring expenses (idempotent per month), inventory in/out + valuation + supplier,
reports daily/weekly/monthly/yearly + P&L + due + service, CSV/Excel + print/PDF,
cash by method + closing + adjustments, shop profile/logo, PIN, backup/restore v3.


## v4 — Admin Panel (🔐)
- মেনুতে **অ্যাডমিন প্যানেল**: প্রতিবার খুললেই পাসওয়ার্ড চায়, সেশন ১০ মিনিট (token memory-তে, localStorage-এ না)।
- পাসওয়ার্ড code-এ নাই: Render dashboard-এ environment variable `ADMIN_PASSWORD` সেট করতে হবে। সেট না থাকলে APP PIN দিয়ে ঢোকা যায়, তাও না থাকলে প্যানেল বন্ধ থাকে।
- **গরমিল ধরা**: এডিট/মোছা এন্ট্রি, পরিমাণ বদল (আগে→পরে), পেছনের/ভবিষ্যতের তারিখ, একই এন্ট্রি বারবার, ক্যাশ ক্লোজিং পার্থক্য, দোকানের সময়ের বাইরের এন্ট্রি (ঢাকা সময়), বেশি ছাড়, রেট বদল, বাকি মাফ/manual বাকি বদল।
- **Audit log**: কে (অপারেটর), কী, কখন, আগের/পরের মান; CSV export।
- **Controls**: এডিট লক, ডিলিট লক, মোছায় কারণ বাধ্যতামূলক, সর্বোচ্চ ছাড় %, দোকানের সময়, ৩ অপারেটরের নাম, PIN বদল।
- মোছা এন্ট্রি restore / স্থায়ী মোছা, বাকি মাফ (write-off) শুধু অ্যাডমিন; Backup/Restore-ও এখন শুধু অ্যাডমিন প্যানেল থেকে।
- এন্ট্রি ফর্মে অপারেটর বেছে নিতে হয় (মনে থাকে), অ্যাডমিনে অপারেটর অনুযায়ী দিনের হিসাব দেখা যায়।

## v6 — SHAMIM নাম, password দেখা, backup safety
- মালিকের নাম সব জায়গায় **SHAMIM**: login dropdown, হিসাবের operator, audit log, অপারেটর summary। ভিতরে username `admin`-ই থাকে, আগের `ADMIN_PASSWORD`-ই চলবে (`shamim` লিখেও login হয়)। নাম বদলাতে চাইলে `ADMIN_DISPLAY_NAME` env।
- সব password field-এ 👁️ show/hide toggle (login, নতুন user, password reset)।
- **Auto daily snapshot**: প্রতিদিন নিজে নিজে backup snapshot তৈরি হয়, আলাদা `snapshots` collection-এ শেষ ৩০টা থাকে। Admin Panel থেকে snapshot list/download/restore/delete, এক click-এ পুরা JSON backup। Restore-এর আগে এখনকার data-র safety snapshot নেওয়া হয়।
- ⚠️ Snapshot একই Atlas database-এর ভিতরে থাকে, তাই ভুলে মোছা/বদল থেকে বাঁচায়, কিন্তু **Atlas পুরা নষ্ট হলে snapshot-ও যাবে**। সেজন্য সপ্তাহে অন্তত ১বার JSON backup file download করে মোবাইল/Google Drive/pen drive-এ রাখতে হবে। ৭ দিন বাইরে backup না নিলে dashboard + admin panel-এ reminder আসবে।
- সুন্দর feature: আজকের হিসাবের summary share/copy, 🔍 quick search (Ctrl+K), N চাপলে নতুন হিসাব, PWA (মোবাইলে app হিসেবে install), offline হলে উপরে সতর্কবার্তা, সুন্দর login page।


## v7 — Google Drive Auto Backup

Admin Panel → Backup অংশে **☁️ Google Drive Auto Backup** কার্ড আছে।

- একবার Google Drive connect করলে প্রতিদিনের JSON backup নিজে নিজে তোমার Drive-এর
  **Dokan Hishab Backup** folder-এ উঠে যাবে (app খুললেই/৬ ঘণ্টা পরপর check হয়)।
- Admin Panel থেকে Drive-এ থাকা backup-এর তালিকা দেখা, যেকোনোটা বেছে **Restore**
  (নতুন/খালি database-এও), মোছা, folder বাছা/বানানো, auto বন্ধ/চালু করা যায়।
- Permission শুধু `drive.file`: app শুধু নিজের বানানো folder/file দেখতে পায়,
  Drive-এর অন্য কিছু দেখতে পারে না। Refresh token server-এ encrypted থাকে,
  browser-এ কখনো যায় না, backup file-এও থাকে না।

### একবারের setup (মালিককে করতে হবে)

1. https://console.cloud.google.com → নতুন project (Dokan Hishab)।
2. APIs & Services → Library → **Google Drive API** Enable।
3. OAuth consent screen: External, app name Dokan Hishab, Test users-এ নিজের Gmail।
4. Credentials → Create credentials → OAuth client ID → **Web application**।
5. Authorized redirect URI: `https://dokan-hishab.onrender.com/api/admin/drive/callback`
   (Admin Panel-এর কার্ডেও হুবহু এই link দেখাবে)।
6. Client ID/Secret Render dashboard → dokan-hishab → Environment-এ
   `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` নামে বসিয়ে deploy।
7. App-এর Admin Panel → **Google Drive Connect করো** → নিজের account বেছে Allow।
   Connect হলেই প্রথম backup সাথে সাথে Drive-এ উঠবে।

Setup না করা থাকলেও app ঠিকমতো চলবে; কার্ডে ধাপগুলো বাংলায় দেখাবে আর নিজের
Drive folder link রেখে manually JSON upload করার fallback থাকবে।


## v8 — Premium UI/UX refresh
- Rebuilt the visual design system with a restrained navy/slate palette, consistent spacing, typography, surfaces, borders, and interaction states.
- Refined desktop sidebar branding, navigation hierarchy, storage status, workspace footer, and page heading.
- Upgraded dashboard cards, forms, buttons, tables, badges, modals, login screen, empty/loading states, and mobile navigation.
- Improved responsive behavior for desktop, tablet, and small mobile screens while preserving existing application routes and workflows.
- Updated the PWA app icon and theme colors to match the new identity.
- This release focuses on presentation and usability; existing backend APIs, MongoDB data models, and business logic are preserved.

## v18 — Admin Panel গুছানো + সব হিসাব management
- Admin Panel এখন tab এ ভাগ: সারসংক্ষেপ, সব হিসাব, ইউজার, গরমিল, মোছা এন্ট্রি, Audit Log, নিয়ন্ত্রণ, Backup ও Drive (snapshot/drive/write-off Backup tab এ)। একবারে এক অংশই দেখায়।
- সব হিসাব tab: search/filter সহ যেকোনো entry এডিট, রিমুভ (soft, ফেরত আনা যায়), ফেরত আনা, আর চালু হিসাব থেকেও স্থায়ী মোছা (double confirm)। Edit শেষে Admin Panel এই ফেরে।
- সব admin কাজ Audit Log এ থাকে, বাকি derived হিসেবে নিজে মিলে যায়। Admin login আগের মতোই।

## v19 — এক গ্রাহক এক খাতা + ১ মিনিট edit lock
- একই নাম + মোবাইলে duplicate খাতা এক হয়ে যায়, নামে click করলে গ্রাহকের নিজের খাতার page, শূন্য বাকিতেও নতুন বাকি যোগ যায়।
- সাধারণ user হিসাব save এর ১ মিনিটের ভিতরে edit/delete, পরে lock; অ্যাডমিন যেকোনো সময়।

## v20 — বাকির পেজ আলাদা + তিন-ডট delete
- **নতুন মেম্বার যোগ** আলাদা section (কাস্টমার পেজে); **বাকির হিসাব** পেজে শুধু বাকি আছে এমন গ্রাহকরাই দেখায়, বাকি শূন্যের খাতা ওখানে আসে না।
- গ্রাহক মোছার button list থেকে বাদ। খাতার ভিতরে ঢুকে উপরের **⋮ (তিন ডট) সেটিংস মেনু**তে প্রোফাইল এডিট, Statement প্রিন্ট আর গ্রাহক মোছা থাকে, সহজে চোখে পড়ে না।
- মোছার নিয়ম: গ্রাহক তৈরির **১ মিনিটের ভিতরে যে কেউ** মুছতে পারবে (countdown দেখায়), **১ মিনিট পার হলে শুধু অ্যাডমিন** (server থেকেও block, শুধু UI না)।
- মোছার আগে double confirm, বাকি/অগ্রিম থাকলে সতর্কবার্তা। হিসাব এন্ট্রি ইতিহাসে থেকে যায়, কে মুছলো Audit Log এ থাকে, পরে একই নামের নতুন গ্রাহক পুরনো বাকি/ইতিহাস পায় না।
- বাকির পরিমাণ হাতে বদলানো শুধু অ্যাডমিন; প্রোফাইল এডিট Audit Log এ থাকে; backup restore এ গ্রাহকের তৈরির সময় আর entry-খাতা link ঠিক থাকে।

## v22 — Dashboard একদম clear
- Dashboard এ এখন শুধু আজকের বিক্রি, হাতে পাওয়া, খরচ, লাভ, মোট বাকি, শেষ ৭ দিনের বিক্রির chart আর সাম্প্রতিক লেনদেন।
- আজকের সারসংক্ষেপ Share/Copy রিপোর্ট page এ সরানো হয়েছে। অ্যাকাউন্টের অবস্থা, মাসের টার্গেট আর ব্যবসার তথ্য card dashboard থেকে বাদ (স্টক/backup/টার্গেট নিজ নিজ page এই আছে)।

## v23 — বিবরণ উপরে বড় + বাকির ঘর লুকানো + clean polish
- নতুন হিসাব form এ বিবরণ ধরনের পরেই উপরে, বড় textarea (full-width), আয়/খরচ অনুযায়ী label বদলায়।
- গ্রাহকের তথ্যের ঘর default hide। জমা মোটের কম হলে (বাকি থাকলে) নিজে নিজে আসে, “বাকি থাকবে” টিক দিলেও আসে। সম্পূর্ণ টাকা রিসিভ টিক দিলে বা বাকি না থাকলে hide থাকে, লুকানো অবস্থায় গ্রাহক save হয় না। বাকি টিক তুলে দিলে কম টাকাটা ছাড় (সম্পূর্ণ রিসিভ) হয়ে যায়। Edit এ আগের গ্রাহক থাকলে তথ্য হারায় না।
- মোট বিক্রি (একসাথে) form এ জমা পাওয়া আর একক তারিখের ঘর hide, শুধু তারিখ range + মোট টাকা।
- সব page এ একই spacing/typography/button/card/chip/modal/table style, dashboard clear-ই আছে, নিয়মিত খরচ ও Audit ইতিহাস ভাঁজ করা (collapsible) যাতে page পরিষ্কার থাকে।

## v40 — সাম্প্রতিক লেনদেন Today + দিন ধরে scroll + ১ মাসের মোট
- Dashboard এর সাম্প্রতিক লেনদেন default শুধু আজকের লেনদেন দেখায়।
- দিনের হিসাব card এর মতোই পাশে swipe/scroll বা নিচের ‹ › button এ গতকাল,
  তার আগের দিন, এভাবে শেষ ৩০ দিনের প্রতিদিনের লেনদেন আলাদা আলাদা দেখা যায়।
  প্রতিটা দিনে আজকে/গতকাল/বার, তারিখ আর কয়টা লেনদেন স্পষ্ট লেখা থাকে,
  নিচে কোন দিনে আছো তার label আর progress bar থাকে।
- একদম শেষে **শেষ ১ মাসের মোট** view, উপরের **১ মাসের মোট** button এ
  সরাসরি ওখানে যাওয়া যায়, আবার চাপলে আজকে ফিরে আসে।
- সব | আয় | খরচ | বাকি জমা | নেওয়া/ফেরত tab আগের মতোই আছে, count
  বেছে নেওয়া দিন/মাস অনুযায়ী বদলায়। Server `/api/dashboard` এখন
  `recentDays` (শেষ ৩০ দিন, প্রতিদিনের entries) আর `recentMonth` পাঠায়।

## v41 — আজকে বাকি গেছে + রিপোর্ট সহজ সূত্রসহ পরিষ্কার
- Dashboard দিনের হিসাব card এ "এখনো বাকি আছে" এর বদলে এখন
  **আজকে বাকি গেছে** (গতকাল/ওই দিনে বাকি গেছে) দেখায়: ওই দিনের
  বিক্রি থেকে যত টাকা বাকি হয়েছে। এখনো পাওনা (মোট পাওনা) এর থেকে
  আলাদা অঙ্ক, বাকি জমা হয়ে গেলেও দিনের বাকি গেছে অঙ্ক বদলায় না।
  শূন্য হলেও card থাকে, যাতে বোঝা যায় ওই দিনে বাকি যায় নাই।
- রিপোর্ট page নতুন করে গুছানো: বড় লেখা, পরিষ্কার section
  (এক নজরে হিসাব, বাকির হিসাব, হিসাবটা এভাবে মিলবে, আলাদা হিসাব,
  দিন অনুযায়ী কার্ড, সার্ভিস/খরচের খাত, সব বিবরণ, এখনকার পাওনা)।
  ছোট টেবিলের বদলে বড় card/list, মোবাইলে পাশে scroll লাগে না।
- সূত্র অঙ্কসহ: বিক্রি = বিক্রি থেকে জমা + বাকি গেছে;
  হাতে পেয়েছি = বিক্রি থেকে জমা + বাকি আদায়;
  লাভ = বিক্রি − খরচ; নগদ লাভ = হাতে পেয়েছি − খরচ দেওয়া।
  বাকি আদায় নতুন বিক্রি নয়, নেওয়া/ফেরত লাভে ধরা হয় না, স্টকের
  মূল্য ক্যাশ নয়, সব সহজ বাংলায় লেখা থাকে। প্রিন্ট রিপোর্টেও সূত্র আছে।
- Server summary তে `salesCollected` (বিক্রি থেকে জমা) যোগ হয়েছে,
  দিন অনুযায়ী রিপোর্টেও একই অঙ্ক আসে।

## v48 — দিনের ক্যাশ থাকে card + নেওয়া/ফেরত যোগ-বিয়োগ
- Dashboard দিনের হিসাবের নিচে পুরা চওড়া **আজকে ক্যাশ থাকে** card
  (গতকাল/ওই দিনে ক্যাশ থাকে), অঙ্কসহ:
  হাতে পেয়েছি − খরচ − ব্যবসা থেকে নেওয়া + ফেরত জমা = ক্যাশ থাকে।
- টাকা নিলে ক্যাশ কমে আর ওই নামে পাওনা বাড়ে, ফেরত দিলে ক্যাশ বাড়ে
  আর পাওনা কমে, তাই সব মিলিয়ে মোট টাকা (ক্যাশ + পাওনা) একই থাকে।
  নেওয়া/ফেরত বিক্রি, খরচ বা লাভে ধরা হয় না।
- Server summary তে `cashLeft` যোগ হয়েছে, দিন অনুযায়ী `expensePaid`
  আর `cashLeft` dashboard এ আসে। পুরনো দিনের খরচ জোর করে বদলানো হয় না,
  plus-minus করে যত থাকে ততই দেখায়।

## v49 — সব হিসাব ডেটা clear (একবার, মালিকের নির্দেশে)
- মালিকের নির্দেশে (2026-12-29) server startup এ একবার সব হিসাব ডেটা
  clear হয়: entries, customers/বাকি, closings, stock, recurring,
  adjustments, history/audit, পুরনো snapshots। নতুন করে ডেটা যোগ হবে।
- Login user, admin setting (PIN/Drive/controls), service price list থাকে,
  যাতে আগের login দিয়েই ঢোকা যায়।
- Clear এর আগে একটা `pre-clear-all` snapshot backup রাখা হয় (Admin Panel
  snapshot list এ), ভুল হলে ওখান থেকে restore করা যাবে।
- Marker setting `clearAllAccountingData20261229` বসে গেলে আর clear হবে না।
- `/api/health` এ শুধু collection count আর clearedAt দেখা যায় (নাম/টাকা না)।

## v51 security audit (2026-12-29)
- Security headers + CSP, no CORS (same-origin only), `x-powered-by` off, API `no-store`.
- `/api/health` returns only `{ok:true}` (no counts/info leak).
- Login: dummy-hash timing equaliser, attempt-map pruning, password min 6 for new/reset.
- Sessions revoked on password reset / role / disable / rename (tokenVersion);
  env-admin token bound to admin-password fingerprint; token-in-URL removed.
- Admin-only: settings, prices write, recurring write/generate, cash adjustment,
  closing/stock delete, CSV export. Staff history = own only.
- Staff cannot edit/delete another operator's entry; withdrawal (আমাদের হিসাব)
  khata cannot receive sale-baki or staff repay/edit/delete.
- Mobile numbers masked in lists/search/report/dashboard (full only in khata ledger).
- CSV formula-injection guard; backup import whitelist validation + caps;
  strict dates, amount caps, dashboard days cap, query/body type guards,
  async error handler without stack traces; old plaintext PIN endpoint removed/wiped.
- Frontend XSS: logo src + Drive folder id escaped; admin user actions look up
  by id instead of embedding names in inline handlers.

## v55 — full clean + fast + premium design + refresh page persistence
- Dead load বাদ: Chart.js (use হইতো না) আর Fontshare font load সরানো, শুধু Hind Siliguri থাকে (preconnect সহ)। CSP থেকেও ওই origin গুলা বাদ।
- CSS cascade-preserving prune: ৫৪৮টা shadowed declaration আর ১১৫টা খালি/unused rule বাদ, design হুবহু এক। HTML প্রায় ১৩KB হালকা।
- Premium consistency: এক radius/spacing/shadow system, tabular number, focus ring, floating bottom nav, বাকির page এর button alignment ঠিক। Feature, clean text, service নাম-only, লাভ/ক্ষতি-ছাড়া সব আগের মতোই।
- Static cache: icon/manifest ৭ দিন cache, HTML/SW no-cache (shell fresh)। Select sync interval হালকা।
- Refresh persistence: যে page এ ছিল refresh এর পর ওই page এই থাকবে (hash `#report` জাতীয় + localStorage `dokanTab`, invalid হলে dashboard)।
- SW cache v55।
