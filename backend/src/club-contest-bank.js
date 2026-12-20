
const CONTESTS = [
  { title:"چالش شناخت فناوری", question:"کدام فناوری معمولاً برای اتصال بی‌سیم هدفون به گوشی استفاده می‌شود؟", options:["HDMI","Bluetooth","Ethernet","VGA"], correctOptionIndex:1 },
  { title:"مسابقه دنیای حافظه", question:"کدام واحد برای بیان ظرفیت حافظه گوشی رایج است؟", options:["ولت","آمپر","گیگابایت","وات"], correctOptionIndex:2 },
  { title:"چالش شارژ", question:"توان خروجی شارژر معمولاً با چه واحدی بیان می‌شود؟", options:["وات","متر","هرتز","گیگابایت"], correctOptionIndex:0 },
  { title:"دانش گجت‌ها", question:"کار اصلی پاوربانک چیست؟", options:["تقویت آنتن","افزایش حافظه","خنک‌کردن گوشی","شارژ دستگاه‌ها"], correctOptionIndex:3 },
  { title:"مسابقه قطعات کامپیوتر", question:"کدام قطعه اجرای دستورها و پردازش اصلی کامپیوتر را بر عهده دارد؟", options:["مانیتور","CPU","کیبورد","ماوس"], correctOptionIndex:1 },
  { title:"چالش نمایشگر", question:"نرخ نوسازی نمایشگر با چه واحدی سنجیده می‌شود؟", options:["آمپر","وات","هرتز","گیگابایت"], correctOptionIndex:2 },
  { title:"آزمون شبکه", question:"Wi-Fi چه نوع ارتباطی را فراهم می‌کند؟", options:["شبکه بی‌سیم","ذخیره‌سازی اطلاعات","چاپ سه‌بعدی","خنک‌سازی پردازنده"], correctOptionIndex:0 },
  { title:"دانش باتری", question:"ظرفیت باتری گوشی معمولاً با کدام واحد اعلام می‌شود؟", options:["مگاهرتز","میلی‌آمپر ساعت","دسی‌بل","مگابایت"], correctOptionIndex:1 },
  { title:"چالش درگاه‌ها", question:"کدام درگاه برای انتقال تصویر و صدا به نمایشگر کاربرد دارد؟", options:["RJ11","جک میکروفون","HDMI","درگاه شبکه"], correctOptionIndex:2 },
  { title:"مسابقه امنیت دیجیتال", question:"کدام روش امنیت حساب کاربری را بهتر می‌کند؟", options:["یک رمز برای همه حساب‌ها","ارسال رمز برای دوستان","خاموش‌کردن قفل گوشی","رمز قوی و تأیید دومرحله‌ای"], correctOptionIndex:3 },
  { title:"چالش ذخیره‌سازی", question:"SSD نسبت به هارد مکانیکی معمولاً چه مزیتی دارد؟", options:["سرعت بیشتر","نیاز به دیسک چرخان","صدای بیشتر","مصرف همیشگی برق بیشتر"], correctOptionIndex:0 },
  { title:"دانش کابل‌ها", question:"کابل شبکه رایج برای اتصال سیمی به مودم معمولاً چه نام دارد؟", options:["HDMI","Ethernet","AUX","SATA"], correctOptionIndex:1 },
  { title:"آزمون صدا", question:"واحد رایج اندازه‌گیری فرکانس صدا چیست؟", options:["وات","ولت","هرتز","آمپر"], correctOptionIndex:2 },
  { title:"چالش حافظه موقت", question:"RAM در کامپیوتر چه نقشی دارد؟", options:["ذخیره دائمی فایل‌ها","نمایش تصویر","تأمین برق","نگهداری موقت داده‌های در حال استفاده"], correctOptionIndex:3 },
  { title:"مسابقه شارژ بی‌سیم", question:"شارژ بی‌سیم رایج گوشی‌ها معمولاً بر پایه چه پدیده‌ای است؟", options:["القای الکترومغناطیسی","نور خورشید","فشار هوا","امواج صوتی"], correctOptionIndex:0 },
  { title:"دانش نمایشگر", question:"وضوح تصویر 1920×1080 معمولاً با چه عنوانی شناخته می‌شود؟", options:["4K","Full HD","HD Ready","8K"], correctOptionIndex:1 },
  { title:"چالش قطعات", question:"کدام قطعه مسئول پردازش گرافیکی است؟", options:["RAM","پاور","GPU","SSD"], correctOptionIndex:2 },
  { title:"آزمون اتصال", question:"کدام فناوری برای ارتباط نزدیک و پرداخت بدون تماس هم کاربرد دارد؟", options:["VGA","SATA","Ethernet","NFC"], correctOptionIndex:3 },
  { title:"دانش شارژ", question:"استفاده از شارژر نامتناسب و بی‌کیفیت چه خطری دارد؟", options:["آسیب به دستگاه و باتری","افزایش قطعی حافظه","بهبود خودکار دوربین","افزایش سرعت اینترنت"], correctOptionIndex:0 },
  { title:"چالش نگهداری", question:"برای افزایش عمر باتری گوشی کدام کار مناسب‌تر است؟", options:["قرار دادن گوشی در گرمای شدید","پرهیز از گرمای زیاد","استفاده از شارژر آسیب‌دیده","پوشاندن دائمی منافذ تهویه"], correctOptionIndex:1 }
];

export function chooseClubContest(recentTitles = [], date = new Date()) {
  const used = new Set(recentTitles);
  const day = Math.floor(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) / 86400000);
  const ordered = CONTESTS.map((_, i) => CONTESTS[(day + i) % CONTESTS.length]);
  return ordered.find(item => !used.has(item.title)) || null;
}

export function buildClubContest(contest) {
  return {
    title: contest.title,
    question: contest.question,
    options: contest.options,
    correctOptionIndex: contest.correctOptionIndex,
    status: "DRAFT"
  };
}

export function validateClubContestBank() {
  return CONTESTS.every(item =>
    typeof item.title === "string" &&
    typeof item.question === "string" &&
    Array.isArray(item.options) &&
    item.options.length >= 2 &&
    item.options.length <= 8 &&
    new Set(item.options).size === item.options.length &&
    Number.isInteger(item.correctOptionIndex) &&
    item.correctOptionIndex >= 0 &&
    item.correctOptionIndex < item.options.length
  );
}
