# LAST SEEN — منصة الرسائل السرية والخصوصية الرقمية

> **«رسالتك سرّك، ورابطك مفتاحها»**

منصة متكاملة (موقع إلكتروني + تطبيق أندرويد APK) مبنية بواجهة واحدة مشتركة وقاعدة بيانات سحابية واحدة، وتعتمد على **التشفير الحقيقي من طرف إلى طرف (Zero-Knowledge E2EE)** باستخدام **Argon2id** و **AES-256-GCM** داخل جهاز المستخدم قبل الإرسال.

---

## المعمارية والتقنيات

- **الواجهة المشتركة (Web + Android):** React 18 + TypeScript + Tailwind CSS (RTL عربي بالكامل)
- **التشفير من طرف إلى طرف:** `Argon2id` لاشتقاق المفتاح + `Web Crypto API (AES-256-GCM)` مع ملح عشوائي (16 بايت) و IV فريد (12 بايت) و AAD مرتبط برمز واسم الرسالة
- **قاعدة البيانات والحسابات:** Supabase (PostgreSQL + Auth + RLS + دوال RPC ذرية)
- **تطبيق أندرويد:** Capacitor 6 (`com.lastseen.app`) مع دعم المشاركة الأصلية، فتح روابط واتساب داخل التطبيق (App Links / Deep Links)، حفظ الجلسة، والإشعارات
- **الاستضافة والـ CI:** Cloudflare Pages (`public/_redirects` + `public/_headers`) + GitHub Actions

---

## 1. إعداد قاعدة البيانات (Supabase)

1. أنشئ مشروعاً جديداً على [Supabase](https://supabase.com).
2. افتح **SQL Editor** وشغّل كامل محتوى الملف:
   ```
   supabase/migrations/001_initial_schema.sql
   ```
   يقوم هذا الملف بإنشاء الجداول (`profiles`, `letters`, `letter_access`, `replies`, `security_events`, `abuse_reports`)، وتفعيل سياسات **RLS** الصارمة، وإنشاء الدوال الذرية (`open_letter_atomic`, `get_letter_envelope`, `revoke_letter_secure`, `get_admin_dashboard_stats`, وغيرها).
3. لترقية حسابك إلى **مدير (Admin)** بعد إنشاء الحساب:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-email@example.com';
   ```
4. انسخ `.env.example` إلى `.env` وأضف بيانات مشروعك:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   VITE_PUBLIC_APP_URL=https://last-seen.pages.dev
   ```
   > **ملاحظة أمنية:** لا تضع أبداً مفتاح `service_role` في الواجهة الأمامية أو في `.env` العام.

---

## 2. التشغيل المحلي والاختبارات

```bash
npm install
npm run typecheck
npm test
npm run dev
```

---

## 3. النشر على Cloudflare Pages (HTTPS مجاني)

1. ارفع المستودع إلى GitHub باسم `LAST-SEEN`.
2. في لوحة تحكم **Cloudflare Pages**:
   - اربط مستودع GitHub `LAST-SEEN`.
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - أضف متغيرات البيئة (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_PUBLIC_APP_URL`).
3. ملف `public/_redirects` يضمن عمل جميع الروابط الداخلية مثل `/letter/ABC123` مباشرة عند فتحها من المتصفح أو واتساب.
4. لتحديث الموقع لاحقاً: فقط ادفع التعديلات إلى فرع `main` على GitHub وسيتم البناء والاختبار والنشر تلقائياً.

---

## 4. بناء تطبيق أندرويد (APK) وتحديثه

### أ) مزامنة كود الويب مع أندرويد
```bash
npm run cap:sync
```

### ب) إنتاج APK تجريبي (Debug)
```bash
cd android
./gradlew assembleDebug
```
الناتج: `android/app/build/outputs/apk/debug/app-debug.apk`

### ج) إنتاج APK نهائي موقّع (Release)
> **تحذير أمني:** لا ترفع أبداً ملف `.jks` أو `keystore.properties` إلى GitHub (تم استثناؤهما في `.gitignore`).

1. أنشئ ملف `android/keystore.properties` محلياً:
   ```properties
   storeFile=C:/path/to/last-seen-release.jks
   storePassword=YOUR_STORE_PASSWORD
   keyAlias=lastseen
   keyPassword=YOUR_KEY_PASSWORD
   ```
2. نفّذ أمر البناء:
   ```bash
   cd android
   ./gradlew assembleRelease
   ```
   الناتج: `android/app/build/outputs/apk/release/app-release.apk`

---

## 5. الضمانات والشفافية الأمنية

- يتم تشفير النص داخل جهاز المرسل وفك تشفيره داخل جهاز المستلم فقط؛ لا يصل النص الأصلي ولا مفتاح التشفير إلى الخادم ولا يستطيع مدير التطبيق قراءة الرسائل.
- يتم استهلاك عدد المشاهدات ذرياً عبر `FOR UPDATE` في قاعدة البيانات **فقط** عند صحة اسم الرسالة وكلمة المرور، مع قفل مؤقت تلقائي بعد 5 محاولات فاشلة.
- **شفافية:** لا يدّعي التطبيق منع التقاط لقطات الشاشة بشكل مضمون، كما أن حذف أو إلغاء الرسالة يمنع فتحها مستقبلاً لكنه لا يمحو نسخة سبق أن قرأها المستلم.
