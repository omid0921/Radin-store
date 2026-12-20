export const DEFAULT_CHART = [
  ["1000","دارایی‌ها","ASSET","DEBIT",null],
  ["1010","صندوق","ASSET","DEBIT","1000"],
  ["1020","حساب‌های بانکی","ASSET","DEBIT","1000"],
  ["1030","چک‌های دریافتنی","ASSET","DEBIT","1000"],
 ["1040","مطالبات چک‌های برگشتی","ASSET","DEBIT","1000"],
  ["1100","حساب‌های دریافتنی مشتریان","ASSET","DEBIT","1000"],
  ["1200","موجودی کالا","ASSET","DEBIT","1000"],
  ["1300","پیش‌پرداخت‌ها","ASSET","DEBIT","1000"],
  ["1500","تجهیزات و دارایی ثابت","ASSET","DEBIT","1000"],

  ["2000","بدهی‌ها","LIABILITY","CREDIT",null],
  ["2010","حساب‌های پرداختنی تأمین‌کنندگان","LIABILITY","CREDIT","2000"],
  ["2020","پیش‌دریافت از مشتریان","LIABILITY","CREDIT","2000"],
  ["2030","چک‌های پرداختنی","LIABILITY","CREDIT","2000"],
  ["2040","مالیات و عوارض پرداختنی","LIABILITY","CREDIT","2000"],
  ["2060","اعتبار خرید مشتریان","LIABILITY","CREDIT","2000"],

  ["3000","حقوق مالکانه","EQUITY","CREDIT",null],
  ["3010","سرمایه مالک","EQUITY","CREDIT","3000"],
  ["3020","برداشت مالک","EQUITY","DEBIT","3000"],
  ["3030","سود و زیان انباشته","EQUITY","CREDIT","3000"],

  ["4000","درآمدها","REVENUE","CREDIT",null],
  ["4010","درآمد فروش کالا","REVENUE","CREDIT","4000"],
  ["4020","درآمد خدمات","REVENUE","CREDIT","4000"],
  ["4030","سایر درآمدهای عملیاتی","REVENUE","CREDIT","4000"],
  ["4090","برگشت از فروش و تخفیفات","REVENUE","DEBIT","4000"],

  ["5000","بهای تمام‌شده","EXPENSE","DEBIT",null],
  ["5010","بهای تمام‌شده کالای فروش‌رفته","EXPENSE","DEBIT","5000"],
  ["5020","هزینه مستقیم خدمات","EXPENSE","DEBIT","5000"],
  ["5090","تعدیل بهای تمام‌شده برگشت خرید","EXPENSE","DEBIT","5000"],

  ["6000","هزینه‌های عملیاتی","EXPENSE","DEBIT",null],
  ["6010","اجاره و شارژ","EXPENSE","DEBIT","6000"],
  ["6020","حقوق و دستمزد","EXPENSE","DEBIT","6000"],
  ["6030","آب، برق، گاز و ارتباطات","EXPENSE","DEBIT","6000"],
  ["6040","تبلیغات و بازاریابی","EXPENSE","DEBIT","6000"],
  ["6050","حمل‌ونقل و ارسال","EXPENSE","DEBIT","6000"],
  ["6060","تعمیر و نگهداری","EXPENSE","DEBIT","6000"],
  ["6070","هزینه‌های اداری و متفرقه","EXPENSE","DEBIT","6000"],
  ["6080","کارمزد بانکی","EXPENSE","DEBIT","6000"]
];

export async function ensureChartOfAccounts(tx) {
  const result = [];
  const ids = new Map();

  for (const [code,name,type,normalBalance,parentCode] of DEFAULT_CHART) {
    const parentId = parentCode ? ids.get(parentCode) : null;
    if (parentCode && !parentId)
      throw new Error("حساب والد تعریف نشده است: " + parentCode);

    const account = await tx.chartAccount.upsert({
      where: { code },
      create: {
        code, name, type, normalBalance,
        parentId, isSystem: true, isActive: true
      },
      update: {
        name, type, normalBalance, parentId, isSystem: true
      }
    });

    ids.set(code, account.id);
    result.push(account);
  }
  return result;
}
