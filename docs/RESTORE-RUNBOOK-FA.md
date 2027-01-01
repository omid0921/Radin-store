# راهنمای بازیابی کامل رادین (نسخه عملیاتی)

> وضعیت تهیه: ۱ ژانویه ۲۰۲۷  
> این سند فقط اطلاعات عملیاتی غیرمحرمانه را ثبت می‌کند. هیچ رمز، توکن، کلید API یا connection string نباید در Git، ZIP عمومی یا این سند ذخیره شود.

## ۱) نقشه اجزای سامانه

| جزء | سرویس/مسیر | وضعیت ثبت‌شده |
|---|---|---|
| کد و تاریخچه | GitHub: `omid0921/Radin-store` | مخزن عمومی؛ شاخه اصلی `main` |
| PWA و پنل مدیریت | Cloudflare Pages، پروژه `radin-store`، پوشه انتشار `Customer-pwa/` | workflow انتشار در مخزن موجود است |
| API | Render، سرویس `Radin-store` | Node.js، منطقه Ohio، پلن Free |
| دیتابیس | Neon، پروژه `Radin-store-db` | PostgreSQL 18، شاخه اصلی `production` |
| تصاویر محصول | Neon Object Storage، bucket `radin-product-images` | ۹۰ شیء در آخرین فهرست؛ انتقال جداگانه و غیرمسدودکننده |

## ۲) نقاط مرجع کد

- شاخه اصلی بررسی‌شده: `main`
- commit اصلی در زمان تهیه این سند: `bc98f72652bddfffc68caf4ba4c2c371b8af6431`
- PR شماره ۲۹۴ در زمان بررسی: باز، Draft و ادغام‌نشده؛ شاخه مبنا `design/radin-customer-template-rebuild-20261231` است. این PR را با نسخه اصلی یا نسخه عملیاتی یکی فرض نکنید.
- بسته‌های کد محلی که قبلاً تهیه شده‌اند:
  - `Radin-MAIN-20270101.tar.gz`
  - `Radin-PR294-20270101.tar.gz`
  - `Radin-store-mirror-20270101.git`
  - `Radin-Git-Full-20270101.bundle`
- بررسی قبلی آرشیوها: تست فهرست TAR، بررسی کامل Git mirror با `git fsck --full` و بررسی bundle موفق بوده است.

**قاعده:** برای بازسازی، ابتدا commit/شاخه موردنظر را مشخص کنید. `main` مرجع کد اصلی است؛ PRهای Draft یا شاخه‌های طراحی تا زمان تأیید و ادغام، نسخه عملیاتی محسوب نمی‌شوند.

## ۳) دیتابیس Neon

مشخصات ثبت‌شده:
- Project ID: `super-lab-16124834`
- شاخه عملیاتی: `br-solitary-salad-be9v5xhp` با نام `production`
- PostgreSQL: نسخه ۱۸
- آخرین بررسی ساختار: ۷۵ جدول

بکاپ منطقی محلی:
- فایل: `02-Database-Backups/Radin-Database-20270101-retry4.dump`
- فرمت: PostgreSQL custom archive
- فهرست TOC: `Radin-Database-20270101-retry4-TOC.txt`
- هش: `Radin-Database-20270101-retry4-SHA256.txt`
- بررسی ثبت‌شده: ۷۵ بخش `TABLE DATA` در TOC و تطبیق SHA-256 موفق.

Snapshot موجود در Neon:
- نام: `pre-radin-repair-2026-12-22`
- تاریخ: ۲۲ دسامبر ۲۰۲۶
- این Snapshot قدیمی‌تر از dump اول ژانویه است و جایگزین آن نیست.
- در آخرین بررسی، Snapshot خودکار زمان‌بندی‌شده‌ای برای شاخه Production ثبت نشده بود.

### روش Restore آزمایشی dump

این کار باید فقط روی یک PostgreSQL 18 تازه و خالی، یا یک دیتابیس آزمایشی مستقل انجام شود؛ هرگز روی Production اجرا نشود.

۱. یک دیتابیس آزمایشی جدید بسازید و دسترسی آن را محدود نگه دارید.  
۲. فایل dump را به محیط آزمایش منتقل و هش آن را با فایل SHA256 تطبیق دهید.  
۳. فهرست آرشیو را با `pg_restore --list` بررسی کنید.  
۴. روی دیتابیس خالی، Restore را اجرا کنید:

```bash
pg_restore --no-owner --no-acl --exit-on-error --dbname="$RESTORE_DATABASE_URL" "Radin-Database-20270101-retry4.dump"
```

۵. خروجی خطا را بررسی کنید؛ سپس تعداد جدول‌ها، تعداد ردیف‌های کلیدی، وجود جدول `_prisma_migrations` و وضعیت migrationها را کنترل کنید.  
۶. API آزمایشی را با متغیرهای محیطی آزمایشی به دیتابیس آزمایشی متصل کنید و `GET /health` را بررسی کنید.  
۷. چند مسیر خواندنی کاتالوگ، سفارش، موجودی و گزارش‌ها را در محیط آزمایش بررسی کنید. داده واقعی را تغییر ندهید.

**هشدار:** تا پیش از موفقیت Restore آزمایشی، dump را «قابل‌بازیابی اثبات‌شده» اعلام نکنید. هنگام بازگردانی dump کامل، ابتدا migration جدید اجرا نکنید؛ ابتدا dump را روی دیتابیس خالی Restore و سپس وضعیت migration را ارزیابی کنید.

## ۴) Render API

مشخصات فعلی سرویس:
- Service: `Radin-store`
- Service ID: `srv-dc46a0c9v7es73e08d60`
- Repository: `omid0921/Radin-store`
- Branch: `main`
- Root directory: `backend/`
- Build: `bash render-build.sh`
- Start: `npm start`
- Node: `24.x`
- Auto Deploy: خاموش؛ انتشار باید دستی و آگاهانه باشد.
- آخرین deploy زنده مشاهده‌شده: commit `076b70c2a1e126710739eb53ebb07d2e4aec0aba` (۲۸ دسامبر ۲۰۲۶). این SHA با commit فعلی main که در بالا ثبت شده یکسان نیست؛ در بازسازی، SHA عملیاتی را از صفحه Deploys دوباره بررسی کنید.

### متغیرهای محیطی ثبت‌شده

فقط نام متغیرها ثبت می‌شود؛ مقدارها باید از مخزن امن یا داشبورد سرویس بازیابی شوند:

```text
AWS_ACCESS_KEY_ID
AWS_ENDPOINT_URL_S3
AWS_REGION
AWS_SECRET_ACCESS_KEY
CORS_ORIGIN
DATABASE_URL
GITHUB_BRANCH
GITHUB_OWNER
GITHUB_REPO
GITHUB_TOKEN
JWT_SECRET
NEON_AI_GATEWAY_BASE_URL
NEON_AI_GATEWAY_TOKEN
OTP_HMAC_SECRET
OWNER_BOOTSTRAP_SECRET
RADIN_ADMIN_ALERT_PHONE
RADIN_AI_MODEL
RADIN_PAGES_PROXY_SECRET
RADIN_PRODUCT_IMAGE_BUCKET
SMS_GATEWAY_PASSWORD
SMS_GATEWAY_USERNAME
```

ملف `backend/.env.example` فقط نمونه‌ای از بخشی از تنظیمات است و فهرست کامل ۲۱ متغیر Render نیست. پیش از بازسازی، وجود و کاربرد هر متغیر را از کد و داشبورد بررسی کنید؛ مقدار محرمانه را در Git یا سند وارد نکنید.

### ترتیب امن بازسازی API

۱. کد را روی SHA تأییدشده checkout کنید.  
۲. PostgreSQL آزمایشی را Restore و بررسی کنید.  
۳. متغیرهای محیطی را در محیط امن وارد کنید؛ هیچ‌کدام را در فایل عمومی ثبت نکنید.  
۴. Build را فقط پس از آماده بودن دیتابیس انجام دهید. توجه کنید `backend/render-build.sh` دستور `prisma migrate deploy` را اجرا می‌کند؛ بنابراین اجرای Build با DATABASE_URL اشتباه یا متصل به Production می‌تواند پیامد عملیاتی داشته باشد.  
۵. API را ابتدا در محیط آزمایشی اجرا کنید و `GET /health` را بررسی کنید. پاسخ سالم باید `ok: true` و `database: "connected"` داشته باشد.  
۶. تنها پس از بازبینی مستقل، برای انتشار Production تصمیم‌گیری شود.

## ۵) Cloudflare Pages و اتصال امن API

مواردی که از مخزن تأیید شده‌اند:
- نام پروژه Pages: `radin-store`
- پوشه انتشار: `Customer-pwa/`
- شاخه انتشار مورد انتظار در workflow: `main`
- Pages Function: `Customer-pwa/functions/api/[[path]].js`
- مسیر واسط API: `/api/*`
- مبدأ API: سرویس Render با نشانی ثبت‌شده در کد
- متغیر محرمانه Pages: `RADIN_PAGES_PROXY_SECRET`؛ مقدار آن باید دقیقاً با متغیر هم‌نام در Render یکسان باشد.
- GitHub Actions secrets موردنیاز برای انتشار Pages:
  - `CLOUDFLARE_API_TOKEN`
  - `CLOUDFLARE_ACCOUNT_ID`

### مواردی که هنوز باید از داشبورد Cloudflare ثبت شوند

- حساب و شناسه حساب Cloudflare
- دامنه‌های سفارشی متصل به Pages و وضعیت تأیید آن‌ها
- DNS zone و همه رکوردها (A/AAAA/CNAME/TXT/MX و سایر موارد موجود)
- وضعیت SSL/TLS، حالت رمزنگاری و تنظیمات امنیتی
- تنظیمات Redirect، Rules، Cache و هر تنظیم دستی دیگر
- متغیرهای محیطی و Secrets پروژه Pages، بدون ثبت مقدار Secretها
- آخرین Production Deployment و SHA آن

تا وقتی این اطلاعات از داشبورد صادر و در محل امن نگهداری نشده‌اند، بازسازی کامل دامنه و لایه Cloudflare اثبات نشده است.

## ۶) فایل‌ها و Object Storage

در آخرین فهرست، bucket با نام `radin-product-images` شامل ۹۰ شیء بود. تصاویر برای بازیابی تجربه کامل فروشگاه لازم‌اند، اما به درخواست مالک پروژه، انتقال تک‌تک تصاویر در اولویت فعلی نیست و مانع تکمیل مستندات کد/دیتابیس/سرویس‌ها نمی‌شود.

هنگام انتقال آینده:
- کلیدهای object و مسیرها را حفظ کنید.
- پیش از تغییر تنظیمات API، تعداد و اندازه فایل‌های مقصد را تطبیق دهید.
- URLهای ذخیره‌شده در رکوردهای محصول را بررسی کنید.
- هیچ فایل یا شیئی را از مبدأ حذف نکنید تا نسخه مقصد تأیید شود.

## ۷) چک‌لیست نهایی پذیرش بازیابی

- [x] کد main به‌صورت آرشیو و Git mirror/bundle تهیه شده است.
- [x] صحت ساختاری آرشیوهای کد و سلامت Git در بررسی قبلی تأیید شده است.
- [x] dump دیتابیس تهیه شده، TOC آن شامل ۷۵ بخش داده است و SHA-256 تطبیق دارد.
- [ ] Restore کامل dump روی PostgreSQL 18 آزمایشی با موفقیت انجام شود.
- [ ] شمارش و نمونه‌خوانی داده‌های کلیدی پس از Restore ثبت شود.
- [ ] فهرست کامل و توضیح کاربرد ۲۱ متغیر Render تکمیل شود؛ مقادیر فقط در مخزن امن نگهداری شوند.
- [ ] تنظیمات دامنه، DNS، SSL و Pages از Cloudflare صادر و مستند شوند.
- [ ] وجود و صحت Secret مشترک Pages/Render در محل امن تأیید شود.
- [ ] PWA، پنل مدیریت، API و دیتابیس در محیط آزمایشی با هم بالا بیایند.
- [ ] یک Recovery Drill کامل با ثبت زمان و نتیجه اجرا شود.
- [ ] پس از تأیید بکاپ و بازیابی، رمز دیتابیس افشاشده قبلی تعویض و مقدار جدید در Render به‌روزرسانی شود؛ این کار تا آن مرحله عمداً انجام نشده است.
- [ ] سه نسخه مستقل از آرشیو نهایی در فلش، لپ‌تاپ و سیستم مغازه نگهداری شوند.

## ۸) قواعد غیرقابل‌چشم‌پوشی

- هیچ Restore، migration، حذف، overwrite یا آزمایش مخرب روی Production انجام نشود.
- بکاپ‌های قبلی حذف یا جایگزین نشوند؛ هر نسخه جدید با نام و تاریخ جدید ذخیره شود.
- آرشیو عمومی بدون رمز باشد، اما Secretها و کلیدهای دسترسی جداگانه و امن نگهداری شوند.
- موفقیت ZIP test یا `pg_restore --list` به‌تنهایی اثبات بازیابی کامل نیست.
- پیش از هر انتقال یا تغییر سرویس، ابتدا بازیابی آزمایشی و چک‌لیست پذیرش تکمیل شود.


## ۹) جزئیات تأییدشدهٔ متغیرهای محیطی

بررسی کد شاخه `main` در ۱ ژانویه ۲۰۲۷ این کاربردها را تأیید کرد:

| متغیر | کاربرد تأییدشده |
|---|---|
| `DATABASE_URL` | اتصال Prisma به PostgreSQL/Neon |
| `JWT_SECRET` | امضای JWT کارکنان؛ حداقل ۳۲ کاراکتر |
| `OTP_HMAC_SECRET` | HMAC کد OTP و نشست مشتری؛ حداقل ۳۲ کاراکتر |
| `SMS_GATEWAY_USERNAME` / `SMS_GATEWAY_PASSWORD` | ورود به درگاه پیامک |
| `SMS_GATEWAY_BASE_URL` | اختیاری؛ مبدأ درگاه پیامک، مقدار پیش‌فرض در کد وجود دارد |
| `NEON_AI_GATEWAY_BASE_URL` / `NEON_AI_GATEWAY_TOKEN` | اتصال به AI Gateway برای ترجمه خبرهای باشگاه |
| `RADIN_AI_MODEL` | انتخاب مدل ترجمه؛ در صورت خالی بودن مدل پیش‌فرض کد استفاده می‌شود |
| `AWS_ENDPOINT_URL_S3`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION`, `RADIN_PRODUCT_IMAGE_BUCKET` | اتصال S3-compatible به Neon Object Storage برای تصاویر محصول |
| `RADIN_PAGES_PROXY_SECRET` | راز مشترک Pages Function و Render API؛ باید در هر دو سمت یکسان باشد |
| `PORT` | پورت HTTP؛ در Render معمولاً توسط پلتفرم تزریق می‌شود |

این نام‌ها در فهرست متغیرهای Render وجود دارند، اما در بررسی جست‌وجوی کد شاخه main، کاربرد مستقیم این موارد هنوز تأیید نشده است: `GITHUB_BRANCH`، `GITHUB_OWNER`، `GITHUB_REPO`، `GITHUB_TOKEN`، `RADIN_ADMIN_ALERT_PHONE`، `CORS_ORIGIN`، `OWNER_BOOTSTRAP_SECRET`. آن‌ها را حذف نکنید؛ در زمان بازسازی، قبل از تصمیم‌گیری با کل کد، نسخه عملیاتی و تنظیمات خارجی تطبیق دهید. به‌خصوص `GITHUB_TOKEN` یک راز است و باید خارج از Git نگهداری شود.

نکته: `OWNER_BOOTSTRAP_SECRET` در فایل نمونه و راهنمای ساخت مدیر اولیه آمده، اما کاربرد مستقیم آن در کد شاخه main با جست‌وجوی فعلی پیدا نشد؛ بنابراین وضعیت آن «نیازمند بازبینی» است، نه متغیر بی‌استفاده قطعی.

## ۱۰) جزئیات Cloudflare/GitHub Actions

از workflow انتشار Production تأیید شده است:
- Workflow: `.github/workflows/radin-cloudflare-pages-deploy.yml`
- در push به `main` در صورت تغییر `Customer-pwa/**` یا فایل workflow اجرا می‌شود؛ همچنین اجرای دستی دارد.
- پیش از انتشار، workflow مقدار `production_branch` پروژه Pages را روی `main` تنظیم می‌کند.
- سپس پوشه `Customer-pwa` را با Wrangler 4 به پروژه `radin-store` منتشر می‌کند.
- Secrets لازم در GitHub Actions: `CLOUDFLARE_API_TOKEN` و `CLOUDFLARE_ACCOUNT_ID`.
- workflow پس از انتشار، پوسته پنل مدیریت، فایل‌های PWA، هدرهای امنیتی و مسیر `/api/health` را بررسی می‌کند.
- workflow نگه‌داشت API: `.github/workflows/radin-api-keepalive.yml`؛ هر ۵ دقیقه تلاش می‌کند `https://radin-store.onrender.com/health` را فراخوانی کند. این ابزار پایش و هشدار تضمین‌شده نیست.

آدرس Pages تأییدشده در اسناد مخزن: `https://radin-store.pages.dev`. این مورد وجود دامنه سفارشی یا DNS zone را ثابت نمی‌کند؛ فهرست دامنه‌های متصل، DNS، SSL و Rules هنوز باید از Cloudflare صادر شود.

## ۱۱) نتیجهٔ تلاش برای ایجاد محیط Restore مستقل

در ۱ ژانویه ۲۰۲۷ تلاش شد یک شاخه آزمایشی مستقل از شاخه Production Neon با نام `radin-restore-drill-20270101` ساخته شود. Neon درخواست را با خطای `branches limit exceeded` رد کرد. هیچ شاخه‌ای حذف یا تغییر داده نشد.

بنابراین:
- Restore dump در Neon هنوز اجرا نشده است.
- این خطا به معنی خراب بودن dump نیست؛ فقط ظرفیت ساخت شاخه جدید در پروژه فعلی پر است.
- برای اثبات Restore باید از یکی از این مسیرهای جداگانه استفاده شود: (الف) محیط PostgreSQL 18 مستقل و خالی خارج از پروژه فعلی، یا (ب) افزایش ظرفیت/آزادسازی شاخه پس از شناسایی و تأیید مالک، یا (ج) پروژه Neon آزمایشی جداگانه پس از بررسی هزینه و مجوز.
- تا فراهم شدن محیط مستقل، هیچ ادعایی مبنی بر موفقیت Restore کامل مطرح نشود.

## ۱۲) احتیاط ویژه در Build و migration

فایل `backend/render-build.sh` در جریان Build:
1. `npm ci --include=dev` را اجرا می‌کند؛
2. Prisma Client را می‌سازد؛
3. دستور `PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=1 npx prisma migrate deploy` را اجرا می‌کند؛
4. وابستگی‌های توسعه را حذف می‌کند و راه‌اندازی Prisma runtime را بررسی می‌کند.

پس اجرای این اسکریپت با `DATABASE_URL` عملیاتی می‌تواند migration را روی دیتابیس مقصد اعمال کند. برای Restore Drill، Build را فقط با آدرس دیتابیس آزمایشی اجرا کنید. هرگز از DATABASE_URL سرویس Production در محیط آزمایش استفاده نکنید.



### فهرست شاخه‌های فعلی Neon هنگام برخورد به سقف

در بازبینی بعدی فهرست، تعداد شاخه‌ها ۱۰ عدد بود:
- `production` — شاخه اصلی و زنده؛
- `test-combo-folders-db-2026-12-23`
- `test-schema-production-copy-2026-12-22`
- `backup-production-before-product-onboarding-2026-12-23`
- `test-combo-basket-folders-2026-12-23`
- `test-schema-validation-copy-2026-12-22`
- `backup-production-2026-12-22`
- `backup-production-2026-12-21`
- `lab-migration-checkpoint-2026-12-21`
- `lab-migration-2026-12-21`

این شاخه‌ها بدون بررسی مالکیت و محتوای داده نباید حذف شوند. تلاش برای ایجاد شاخه یازدهم با خطای سقف شاخه‌ها رد شد؛ هیچ شاخه‌ای تغییر نکرد.


## ۱۳) محیط آزمایشی مستقل Restore — ایجاد شد

در ۱ ژانویه ۲۰۲۷ با اجازه مالک، پروژه مستقل Neon برای آزمایش بازیابی ساخته شد:

- نام پروژه: `Radin-restore-drill-20270101`
- Project ID: `crimson-leaf-25202473`
- Organization: همان سازمان Free موجود
- Region: `aws-us-east-2` (همان منطقه دیتابیس اصلی)
- PostgreSQL: نسخه ۱۸
- شاخه پیش‌فرض: `restore-test`
- Branch ID: `br-red-moon-bodq21j8`
- Database: `radin_restore`
- Compute: حداقل و حداکثر ۰٫۲۵ CU

پس از ساخت، بررسی شد که دیتابیس آزمایشی خالی است و هیچ جدول کاربری ندارد. Compute پس از بررسی به حالت idle/suspended منتقل شد تا مصرف Compute غیرضروری ادامه پیدا نکند.

**مهم:** این پروژه به Production وصل نیست و هیچ داده‌ای از دیتابیس زنده در آن کپی نشده است. فایل dump هنوز به این پروژه Restore نشده؛ بنابراین این گام فقط محیط ایزوله را آماده کرده، نه اثبات صحت Restore را.

برای ادامه Restore باید فایل `Radin-Database-20270101-retry4.dump` از آرشیو محلی به یک محیط دارای `pg_restore` منتقل شود و فقط به دیتابیس `radin_restore` همین پروژه متصل گردد. قبل از شروع باید compute آزمایشی را فعال کرد و پس از پایان آزمایش دوباره suspend کرد. هیچ‌گاه connection string یا رمز این پروژه را در Git، ZIP یا چت ثبت نکنید.


## ۱۴) وضعیت ادامه Restore — فایل dump در انتظار انتقال

در ادامه تلاش برای بازیابی واقعی، فایل‌های Library و Conversation در دسترس بررسی شدند؛ فایل باینری `Radin-Database-20270101-retry4.dump` یا ZIP حاوی آن در Library پیدا نشد. موجود بودن نام فایل و گزارش قبلی Termux جایگزین دسترسی به بایت‌های فایل نیست.

وضعیت فعلی:
- محیط آزمایشی مستقل همچنان آماده است: project `crimson-leaf-25202473`، branch `br-red-moon-bodq21j8`، database `radin_restore`.
- دیتابیس آزمایشی در زمان بررسی خالی بود.
- Compute آزمایشی پس از ساخت suspend شد و باید فقط برای Restore روشن شود.
- فایل dump معتبر قبلاً روی گوشی گزارش شده (۵۵۴ KiB، دارای ۷۵ بخش TABLE DATA و ۷۵ جدول در TOC و SHA256 محلی OK)، اما هنوز به محیط اجرایی این Restore منتقل نشده است.
- اقدام لازم: مالک باید فقط فایل `Radin-Database-20270101-retry4.dump` را به‌عنوان پیوست گفتگو بارگذاری کند؛ هیچ connection string، رمز یا فایل secret لازم نیست.
- پس از دریافت فایل، ابتدا با `pg_restore --list` و SHA256 بررسی می‌شود؛ سپس فقط به دیتابیس آزمایشی `radin_restore` Restore می‌شود. در پایان شمار جدول‌ها، داده‌ها، sequenceها و نتیجهٔ آزمون خواندن بررسی خواهد شد.
- تا پایان Restore موفق و اعتبارسنجی، این نسخه بکاپ «کامل و قابل‌بازیابی» محسوب نمی‌شود. دیتابیس Production دست‌نخورده می‌ماند.
