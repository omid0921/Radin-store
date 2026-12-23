-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PricingDiscountType" AS ENUM ('PERCENT', 'AMOUNT');

-- CreateEnum
CREATE TYPE "CustomerOtpPurpose" AS ENUM ('LOGIN', 'VERIFY_MOBILE', 'CHANGE_MOBILE', 'CLAIM_ORDERS');

-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('OWNER', 'SELLER', 'WAREHOUSE', 'ORDER_MANAGER');

-- CreateEnum
CREATE TYPE "InventoryCountStatus" AS ENUM ('DRAFT', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "StockMovementType" AS ENUM ('IN', 'OUT', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "ComboBasketStatus" AS ENUM ('DRAFT', 'ACTIVE', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "OrderChannel" AS ENUM ('ONLINE', 'IN_STORE');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING_REVIEW', 'CONFIRMED', 'PREPARING', 'SHIPPED', 'DELIVERED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "OrderPaymentStatus" AS ENUM ('UNPAID', 'PAID', 'REFUNDED');

-- CreateEnum
CREATE TYPE "OrderPaymentMethod" AS ENUM ('STANDARD', 'CHEQUE');

-- CreateEnum
CREATE TYPE "PaymentRecordType" AS ENUM ('DOWN_PAYMENT', 'ORDER_PAYMENT', 'ACCOUNT_SETTLEMENT', 'REFUND', 'SERVICE_PAYMENT');

-- CreateEnum
CREATE TYPE "PaymentRecordMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CARD_TO_CARD', 'CHEQUE');

-- CreateEnum
CREATE TYPE "PaymentRecordStatus" AS ENUM ('PENDING', 'CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "OrderPricingType" AS ENUM ('RETAIL', 'RETAIL_CREDIT', 'WHOLESALE_CASH', 'WHOLESALE_CHEQUE');

-- CreateEnum
CREATE TYPE "OrderCreditStatus" AS ENUM ('NOT_REQUIRED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RetailCreditStatus" AS ENUM ('NOT_ELIGIBLE', 'PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "WholesaleCreditCheckStatus" AS ENUM ('NOT_REQUIRED', 'PENDING', 'VERIFIED', 'FAILED');

-- CreateEnum
CREATE TYPE "WholesaleApplicationStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "WholesaleApplicationType" AS ENUM ('CASH', 'CREDIT');

-- CreateEnum
CREATE TYPE "WholesaleReviewSmsStatus" AS ENUM ('PENDING', 'SENT', 'FAILED');

-- CreateEnum
CREATE TYPE "ChequeExpenseCategory" AS ENUM ('BANK_FEE', 'RETURN_PENALTY', 'LEGAL_FEE', 'FOLLOW_UP', 'OTHER');

-- CreateEnum
CREATE TYPE "ChequeExpensePayer" AS ENUM ('STORE', 'CUSTOMER', 'OTHER');

-- CreateEnum
CREATE TYPE "ChequeExpenseStatus" AS ENUM ('PENDING', 'PAID', 'RECOVERED', 'WAIVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChequeStatus" AS ENUM ('REGISTERED', 'PRESENTED', 'CLEARED', 'BOUNCED', 'REPLACED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "OrderShippingPaymentType" AS ENUM ('POSTPAID', 'RADIN_GIFT');

-- CreateEnum
CREATE TYPE "SupplierInvoiceStatus" AS ENUM ('DRAFT', 'POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "CustomerReturnStatus" AS ENUM ('REQUESTED', 'RECEIVED', 'INSPECTING', 'REVIEWED', 'COMPLETED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "CustomerReturnDecision" AS ENUM ('REFUND', 'STORE_CREDIT', 'EXCHANGE', 'NO_REFUND');

-- CreateEnum
CREATE TYPE "CustomerReturnDisposition" AS ENUM ('RESTOCK', 'REPAIR', 'REPLACE', 'SCRAP', 'PARTS');

-- CreateEnum
CREATE TYPE "SupplierReturnStatus" AS ENUM ('DRAFT', 'POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "SupplierPaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'CARD_TO_CARD', 'CHEQUE');

-- CreateEnum
CREATE TYPE "SupplierPaymentStatus" AS ENUM ('PENDING', 'CONFIRMED', 'VOIDED');

-- CreateEnum
CREATE TYPE "SupplierPayableChequeStatus" AS ENUM ('REGISTERED', 'PRESENTED', 'CLEARED', 'BOUNCED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChequeFollowUpMethod" AS ENUM ('CALL', 'IN_PERSON', 'MESSAGE', 'OTHER');

-- CreateEnum
CREATE TYPE "ChequeFollowUpResult" AS ENUM ('REACHED', 'NO_ANSWER', 'PROMISED', 'PAYMENT_MADE', 'DISPUTE', 'OTHER');

-- CreateEnum
CREATE TYPE "CashAccountType" AS ENUM ('CASH', 'BANK');

-- CreateEnum
CREATE TYPE "CashLedgerDirection" AS ENUM ('IN', 'OUT');

-- CreateEnum
CREATE TYPE "CashLedgerEntryType" AS ENUM ('OPENING_BALANCE', 'SALE_RECEIPT', 'CUSTOMER_PAYMENT', 'SUPPLIER_PAYMENT', 'EXPENSE', 'REFUND', 'CHEQUE_CLEARANCE', 'CHEQUE_EXPENSE', 'TRANSFER', 'ADJUSTMENT', 'OTHER_INCOME', 'CHEQUE_EXPENSE_RECOVERY');

-- CreateEnum
CREATE TYPE "CashLedgerStatus" AS ENUM ('POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "FinanceCategoryKind" AS ENUM ('INCOME', 'EXPENSE');

-- CreateEnum
CREATE TYPE "ExpenseRecordStatus" AS ENUM ('DRAFT', 'POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "InventoryUnitStatus" AS ENUM ('DRAFT', 'IN_STOCK', 'RESERVED', 'SOLD', 'RETURNED_TO_SUPPLIER', 'QUARANTINED', 'RETURN_PENDING');

-- CreateEnum
CREATE TYPE "InventoryUnitIdentifierType" AS ENUM ('SERIAL_NUMBER', 'IMEI1', 'IMEI2');

-- CreateEnum
CREATE TYPE "InventoryUnitHistoryAction" AS ENUM ('PURCHASED', 'RESERVED', 'SOLD', 'RELEASED', 'CUSTOMER_RETURNED', 'QUARANTINED', 'RESTOCKED', 'SUPPLIER_RETURN_PENDING', 'RETURNED_TO_SUPPLIER', 'WARRANTY_STARTED', 'WARRANTY_ENDED', 'NOTE_UPDATED', 'RECONCILED');

-- CreateEnum
CREATE TYPE "CustomerCreditEntryType" AS ENUM ('CREDIT', 'DEBIT');

-- CreateEnum
CREATE TYPE "ServiceCaseType" AS ENUM ('REPAIR', 'WARRANTY_INSPECTION', 'REPLACEMENT', 'TECHNICAL_SUPPORT');

-- CreateEnum
CREATE TYPE "ServiceCaseStatus" AS ENUM ('NEW', 'RECEIVED', 'DIAGNOSING', 'WAITING_FOR_PARTS', 'IN_REPAIR', 'READY_FOR_DELIVERY', 'DELIVERED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ServiceCaseEventType" AS ENUM ('CREATED', 'STATUS_CHANGED', 'DIAGNOSIS_RECORDED', 'REPAIR_STARTED', 'REPAIR_COMPLETED', 'CUSTOMER_NOTIFIED', 'PART_ADDED', 'DEVICE_DELIVERED', 'NOTE_ADDED');

-- CreateEnum
CREATE TYPE "ServiceCaseCostType" AS ENUM ('LABOR', 'OTHER');

-- CreateEnum
CREATE TYPE "IncomeRecordStatus" AS ENUM ('DRAFT', 'POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "ChartAccountType" AS ENUM ('ASSET', 'LIABILITY', 'EQUITY', 'REVENUE', 'EXPENSE');

-- CreateEnum
CREATE TYPE "ChartAccountNormalBalance" AS ENUM ('DEBIT', 'CREDIT');

-- CreateEnum
CREATE TYPE "JournalEntryStatus" AS ENUM ('POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "ClubContentStatus" AS ENUM ('DRAFT', 'SCHEDULED', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ClubReferralStatus" AS ENUM ('PENDING', 'QUALIFIED', 'REWARDED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ClubReferralCreditType" AS ENUM ('EARNED', 'REVERSAL');

-- CreateEnum
CREATE TYPE "ClubPointEntryType" AS ENUM ('CREDIT', 'RESERVE', 'RELEASE', 'DEBIT');

-- CreateEnum
CREATE TYPE "ClubPointEntryStatus" AS ENUM ('PENDING', 'POSTED', 'VOIDED');

-- CreateEnum
CREATE TYPE "ClubRewardRequestStatus" AS ENUM ('REQUESTED', 'APPROVED', 'PREPARING', 'SHIPPED', 'DELIVERED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ClubPollStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ClubFeedbackStatus" AS ENUM ('NEW', 'IN_REVIEW', 'ANSWERED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ClubContestStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'CLOSED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ProductReviewStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ClubNewsItemStatus" AS ENUM ('NEEDS_TRANSLATION', 'TRANSLATED', 'PENDING_APPROVAL', 'PUBLISHED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "ClubReferralCreditUsageStatus" AS ENUM ('RESERVED', 'SPENT', 'RELEASED');

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "mobileVerifiedAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "retailCreditStatus" "RetailCreditStatus" NOT NULL DEFAULT 'NOT_ELIGIBLE',
    "retailCreditApprovedAt" TIMESTAMP(3),
    "referralCode" TEXT,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerOtp" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "purpose" "CustomerOtpPurpose" NOT NULL,
    "codeHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "consumedAt" TIMESTAMP(3),
    "requestedIp" TEXT,
    "customerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerOtp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerSession" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerAddress" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "recipientMobile" TEXT NOT NULL,
    "province" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "postalCode" TEXT,
    "plaque" TEXT,
    "unit" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "channel" "OrderChannel" NOT NULL DEFAULT 'ONLINE',
    "orderNumber" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "customerId" TEXT,
    "customerName" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "postalCode" TEXT,
    "recipientName" TEXT,
    "recipientMobile" TEXT,
    "province" TEXT,
    "addressTitle" TEXT,
    "plaque" TEXT,
    "unit" TEXT,
    "sourceAddressId" TEXT,
    "notes" TEXT,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING_REVIEW',
    "deliveredAt" TIMESTAMP(3),
    "paymentStatus" "OrderPaymentStatus" NOT NULL DEFAULT 'UNPAID',
    "paymentMethod" "OrderPaymentMethod" NOT NULL DEFAULT 'STANDARD',
    "pricingType" "OrderPricingType" NOT NULL DEFAULT 'RETAIL',
    "creditStatus" "OrderCreditStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "chequeMonths" INTEGER,
    "downPaymentAmount" BIGINT NOT NULL DEFAULT 0,
    "chequeAmount" BIGINT NOT NULL DEFAULT 0,
    "chequeDueDate" TIMESTAMP(3),
    "creditReviewedAt" TIMESTAMP(3),
    "creditReviewNote" TEXT,
    "creditReviewedById" TEXT,
    "isWholesaleOrder" BOOLEAN NOT NULL DEFAULT false,
    "shippingBenefit" BOOLEAN NOT NULL DEFAULT false,
    "shippingPaymentType" "OrderShippingPaymentType" NOT NULL DEFAULT 'POSTPAID',
    "shippingActualCost" BIGINT,
    "chequeReminderSentAt" TIMESTAMP(3),
    "chequeDecisionReminderSentAt" TIMESTAMP(3),
    "totalAmount" BIGINT NOT NULL,
    "loyaltyDiscountBps" INTEGER NOT NULL DEFAULT 0,
    "loyaltyDiscountAmount" BIGINT NOT NULL DEFAULT 0,
    "customBasketDiscountAmount" BIGINT NOT NULL DEFAULT 0,
    "customBasketProfitShareBps" INTEGER NOT NULL DEFAULT 0,
    "loyaltyPurchaseCount" INTEGER NOT NULL DEFAULT 0,
    "storeCreditApplied" BIGINT NOT NULL DEFAULT 0,
    "referralCreditApplied" BIGINT NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "supplierInvoiceItemId" TEXT,
    "productTitle" TEXT NOT NULL,
    "variantTitle" TEXT NOT NULL,
    "unitPrice" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "lineTotal" BIGINT NOT NULL,
    "isCustomBasketItem" BOOLEAN NOT NULL DEFAULT false,
    "customBasketDiscountAmount" BIGINT NOT NULL DEFAULT 0,
    "customBasketProfitShareBps" INTEGER NOT NULL DEFAULT 0,
    "unitCostSnapshot" BIGINT,
    "totalCostSnapshot" BIGINT,
    "warrantyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "warrantyMonths" INTEGER,
    "warrantyTerms" TEXT,
    "warrantyStartAt" TIMESTAMP(3),
    "warrantyEndAt" TIMESTAMP(3),
    "comboBasketId" TEXT,
    "comboBasketTitle" TEXT,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Staff" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "StaffRole" NOT NULL DEFAULT 'SELLER',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Staff_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "mobile" TEXT,
    "phone" TEXT,
    "businessName" TEXT,
    "nationalId" TEXT,
    "address" TEXT,
    "city" TEXT,
    "note" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierInvoice" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "invoiceNumber" TEXT,
    "invoiceDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "SupplierInvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotal" BIGINT NOT NULL DEFAULT 0,
    "discountAmount" BIGINT NOT NULL DEFAULT 0,
    "shippingAmount" BIGINT NOT NULL DEFAULT 0,
    "totalAmount" BIGINT NOT NULL DEFAULT 0,
    "note" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierInvoiceItem" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "remainingQuantity" INTEGER,
    "unitCost" BIGINT NOT NULL,
    "lineTotal" BIGINT NOT NULL,
    "landedDiscountAmount" BIGINT,
    "landedShippingAmount" BIGINT,
    "landedTotalCost" BIGINT,
    "remainingLandedCost" BIGINT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "warrantyEnabled" BOOLEAN,
    "warrantyMonths" INTEGER,
    "warrantyTerms" TEXT,

    CONSTRAINT "SupplierInvoiceItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierReturn" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "returnNumber" TEXT,
    "returnDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "status" "SupplierReturnStatus" NOT NULL DEFAULT 'DRAFT',
    "reason" TEXT NOT NULL,
    "subtotal" BIGINT NOT NULL DEFAULT 0,
    "totalAmount" BIGINT NOT NULL DEFAULT 0,
    "note" TEXT,
    "postedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierReturnItem" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "supplierInvoiceItemId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCost" BIGINT NOT NULL,
    "lineTotal" BIGINT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "returnedLandedCost" BIGINT,
    "returnedCostEstimated" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SupplierReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierPayment" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "method" "SupplierPaymentMethod" NOT NULL,
    "status" "SupplierPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" BIGINT NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "paidAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "chequeNumber" TEXT,
    "bankName" TEXT,
    "issuerName" TEXT,
    "dueDate" TIMESTAMP(3),
    "chequeStatus" "SupplierPayableChequeStatus",
    "presentedAt" TIMESTAMP(3),
    "clearedAt" TIMESTAMP(3),
    "bouncedAt" TIMESTAMP(3),

    CONSTRAINT "SupplierPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "description" TEXT,
    "imageUrl" TEXT,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "categoryId" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComboBasket" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "status" "ComboBasketStatus" NOT NULL DEFAULT 'DRAFT',
    "discountType" "PricingDiscountType" NOT NULL DEFAULT 'PERCENT',
    "discountValue" BIGINT NOT NULL DEFAULT 0,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ComboBasket_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ComboBasketItem" (
    "id" TEXT NOT NULL,
    "basketId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "ComboBasketItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PricingSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "monthlyChequeRateBps" INTEGER NOT NULL DEFAULT 400,
    "cashTier1DiscountBps" INTEGER NOT NULL DEFAULT 0,
    "cashTier2DiscountBps" INTEGER NOT NULL DEFAULT 0,
    "cashTier3DiscountBps" INTEGER NOT NULL DEFAULT 0,
    "retailDiscountEnabled" BOOLEAN NOT NULL DEFAULT false,
    "retailDiscountType" "PricingDiscountType" NOT NULL DEFAULT 'PERCENT',
    "retailDiscountValue" BIGINT NOT NULL DEFAULT 0,
    "wholesaleDiscountEnabled" BOOLEAN NOT NULL DEFAULT false,
    "wholesaleDiscountType" "PricingDiscountType" NOT NULL DEFAULT 'PERCENT',
    "wholesaleDiscountValue" BIGINT NOT NULL DEFAULT 0,
    "customBasketEnabled" BOOLEAN NOT NULL DEFAULT true,
    "customBasketProfitShareBps" INTEGER NOT NULL DEFAULT 1750,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PricingSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductVariant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sku" TEXT,
    "barcode" TEXT,
    "retailPrice" BIGINT NOT NULL DEFAULT 0,
    "wholesalePrice" BIGINT NOT NULL DEFAULT 0,
    "purchasePrice" BIGINT NOT NULL DEFAULT 0,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "reservedQuantity" INTEGER NOT NULL DEFAULT 0,
    "minimumStock" INTEGER NOT NULL DEFAULT 3,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "wholesaleCashTier1Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCashTier2Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCashTier3Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque1MonthBasePrice" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque1MonthTier1Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque1MonthTier2Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque1MonthTier3Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque2MonthBasePrice" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque2MonthTier1Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque2MonthTier2Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque2MonthTier3Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque3MonthBasePrice" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque3MonthTier1Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque3MonthTier2Price" BIGINT NOT NULL DEFAULT 0,
    "wholesaleCheque3MonthTier3Price" BIGINT NOT NULL DEFAULT 0,
    "radinCode" TEXT,
    "radinBarcode" TEXT,
    "qrToken" TEXT,
    "serialTrackingEnabled" BOOLEAN NOT NULL DEFAULT false,
    "warrantyEnabled" BOOLEAN NOT NULL DEFAULT false,
    "warrantyMonths" INTEGER,
    "warrantyTerms" TEXT,

    CONSTRAINT "ProductVariant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "supplierInvoiceItemId" TEXT,
    "supplierReturnItemId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "customerReturnItemId" TEXT,
    "serviceCasePartId" TEXT,

    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryCount" (
    "id" TEXT NOT NULL,
    "countNumber" TEXT NOT NULL,
    "status" "InventoryCountStatus" NOT NULL DEFAULT 'DRAFT',
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryCount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryCountItem" (
    "id" TEXT NOT NULL,
    "countId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "snapshotQuantity" INTEGER NOT NULL,
    "countedQuantity" INTEGER,
    "difference" INTEGER,
    "countedAt" TIMESTAMP(3),
    "systemQuantityAtCount" INTEGER,
    "deviceSnapshot" JSONB,
    "foundDeviceIds" JSONB,
    "appliedStockQuantity" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryCountItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WholesaleApplication" (
    "id" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "businessName" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT,
    "status" "WholesaleApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "type" "WholesaleApplicationType" NOT NULL DEFAULT 'CASH',
    "creditCheckStatus" "WholesaleCreditCheckStatus" NOT NULL DEFAULT 'NOT_REQUIRED',
    "creditCheckedAt" TIMESTAMP(3),
    "creditCheckNote" TEXT,
    "adminNote" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "reviewedById" TEXT,
    "customerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "lastReminderSentAt" TIMESTAMP(3),
    "nextReminderAt" TIMESTAMP(3),
    "reviewSmsStatus" "WholesaleReviewSmsStatus" NOT NULL DEFAULT 'PENDING',
    "reviewSmsAttempts" INTEGER NOT NULL DEFAULT 0,
    "reviewSmsNextAttemptAt" TIMESTAMP(3),
    "reviewSmsSentAt" TIMESTAMP(3),
    "reviewSmsProviderId" TEXT,
    "reviewSmsLastError" TEXT,

    CONSTRAINT "WholesaleApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentRecord" (
    "id" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "customerId" TEXT,
    "orderId" TEXT,
    "type" "PaymentRecordType" NOT NULL,
    "method" "PaymentRecordMethod" NOT NULL,
    "status" "PaymentRecordStatus" NOT NULL DEFAULT 'PENDING',
    "amount" BIGINT NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "receivedAt" TIMESTAMP(3),
    "confirmedAt" TIMESTAMP(3),
    "recordedById" TEXT,
    "confirmedById" TEXT,
    "chequeId" TEXT,
    "chequeExpenseId" TEXT,
    "customerReturnId" TEXT,
    "serviceCaseId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeFollowUp" (
    "id" TEXT NOT NULL,
    "chequeId" TEXT NOT NULL,
    "method" "ChequeFollowUpMethod" NOT NULL,
    "result" "ChequeFollowUpResult" NOT NULL,
    "note" TEXT NOT NULL,
    "nextActionAt" TIMESTAMP(3),
    "recordedById" TEXT,
    "completedAt" TIMESTAMP(3),
    "completedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeFollowUp_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeRecord" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "orderId" TEXT,
    "chequeNumber" TEXT NOT NULL,
    "bankName" TEXT NOT NULL,
    "issuerName" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "status" "ChequeStatus" NOT NULL DEFAULT 'REGISTERED',
    "presentedAt" TIMESTAMP(3),
    "clearedAt" TIMESTAMP(3),
    "bouncedAt" TIMESTAMP(3),
    "note" TEXT,
    "replacementOfId" TEXT,
    "recordedById" TEXT,
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChequeRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeExpense" (
    "id" TEXT NOT NULL,
    "chequeId" TEXT NOT NULL,
    "category" "ChequeExpenseCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "payer" "ChequeExpensePayer" NOT NULL,
    "status" "ChequeExpenseStatus" NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "settledAt" TIMESTAMP(3),
    "recordedById" TEXT,
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChequeExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeExpenseStatusHistory" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT NOT NULL,
    "fromStatus" "ChequeExpenseStatus",
    "toStatus" "ChequeExpenseStatus" NOT NULL,
    "note" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeExpenseStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChequeStatusHistory" (
    "id" TEXT NOT NULL,
    "chequeId" TEXT NOT NULL,
    "fromStatus" "ChequeStatus",
    "toStatus" "ChequeStatus" NOT NULL,
    "note" TEXT,
    "changedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChequeStatusHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "FinanceCategoryKind" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "note" TEXT,
    "chartAccountCode" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FinanceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashAccount" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "CashAccountType" NOT NULL,
    "chartAccountId" TEXT,
    "bankName" TEXT,
    "accountHolder" TEXT,
    "accountNumberMasked" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CashAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CashLedgerEntry" (
    "categoryId" TEXT,
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "direction" "CashLedgerDirection" NOT NULL,
    "entryType" "CashLedgerEntryType" NOT NULL,
    "amount" BIGINT NOT NULL,
    "status" "CashLedgerStatus" NOT NULL DEFAULT 'POSTED',
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT,
    "reference" TEXT,
    "counterparty" TEXT,
    "sourceType" TEXT,
    "sourceId" TEXT,
    "transferGroupId" TEXT,
    "recordedById" TEXT NOT NULL,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "voidedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CashLedgerEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpenseRecord" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "counterparty" TEXT,
    "totalAmount" BIGINT NOT NULL,
    "status" "ExpenseRecordStatus" NOT NULL DEFAULT 'DRAFT',
    "postedAt" TIMESTAMP(3),
    "incurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3),
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExpenseRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ExpensePayment" (
    "id" TEXT NOT NULL,
    "expenseId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ExpensePayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RadinCodeSequence" (
    "id" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RadinCodeSequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierPaymentChequeHistory" (
    "id" TEXT NOT NULL,
    "supplierPaymentId" TEXT NOT NULL,
    "fromStatus" "SupplierPayableChequeStatus",
    "toStatus" "SupplierPayableChequeStatus" NOT NULL,
    "note" TEXT,
    "changedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupplierPaymentChequeHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryUnit" (
    "id" TEXT NOT NULL,
    "radinUnitCode" TEXT NOT NULL,
    "serialNumber" TEXT,
    "imei1" TEXT,
    "imei2" TEXT,
    "variantId" TEXT NOT NULL,
    "supplierInvoiceItemId" TEXT NOT NULL,
    "supplierReturnItemId" TEXT,
    "orderItemId" TEXT,
    "status" "InventoryUnitStatus" NOT NULL DEFAULT 'DRAFT',
    "warrantyStartAt" TIMESTAMP(3),
    "warrantyEndAt" TIMESTAMP(3),
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "InventoryUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryUnitIdentifier" (
    "id" TEXT NOT NULL,
    "inventoryUnitId" TEXT NOT NULL,
    "type" "InventoryUnitIdentifierType" NOT NULL,
    "value" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryUnitIdentifier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerReturn" (
    "id" TEXT NOT NULL,
    "returnNumber" TEXT NOT NULL,
    "customerId" TEXT,
    "orderId" TEXT NOT NULL,
    "status" "CustomerReturnStatus" NOT NULL DEFAULT 'REQUESTED',
    "reason" TEXT NOT NULL,
    "note" TEXT,
    "decision" "CustomerReturnDecision",
    "refundAmount" BIGINT NOT NULL DEFAULT 0,
    "storeCreditAmount" BIGINT NOT NULL DEFAULT 0,
    "receivedAt" TIMESTAMP(3),
    "inspectedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "reviewedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerReturn_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerReturnItem" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "inventoryUnitId" TEXT,
    "quantity" INTEGER NOT NULL,
    "unitPrice" BIGINT NOT NULL,
    "lineTotal" BIGINT NOT NULL,
    "reason" TEXT,
    "inspectionNote" TEXT,
    "disposition" "CustomerReturnDisposition",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CustomerReturnItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InventoryUnitHistory" (
    "id" TEXT NOT NULL,
    "inventoryUnitId" TEXT NOT NULL,
    "action" "InventoryUnitHistoryAction" NOT NULL,
    "fromStatus" "InventoryUnitStatus",
    "toStatus" "InventoryUnitStatus",
    "details" JSONB,
    "actorType" TEXT,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InventoryUnitHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CustomerCreditEntry" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "customerReturnId" TEXT,
    "entryType" "CustomerCreditEntryType" NOT NULL,
    "amount" BIGINT NOT NULL,
    "description" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CustomerCreditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceCase" (
    "id" TEXT NOT NULL,
    "caseNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "orderId" TEXT,
    "orderItemId" TEXT,
    "inventoryUnitId" TEXT,
    "createdById" TEXT NOT NULL,
    "assignedToId" TEXT,
    "type" "ServiceCaseType" NOT NULL,
    "status" "ServiceCaseStatus" NOT NULL DEFAULT 'NEW',
    "title" TEXT NOT NULL,
    "customerComplaint" TEXT NOT NULL,
    "diagnosis" TEXT,
    "resolution" TEXT,
    "warrantyCovered" BOOLEAN,
    "warrantyDecisionNote" TEXT,
    "receivedAt" TIMESTAMP(3),
    "estimatedCompletionAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "deliveredToName" TEXT,
    "deliveredToMobile" TEXT,
    "deliveryNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceCase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceCasePart" (
    "id" TEXT NOT NULL,
    "serviceCaseId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitCost" BIGINT NOT NULL,
    "customerUnitPrice" BIGINT NOT NULL DEFAULT 0,
    "totalCost" BIGINT NOT NULL,
    "note" TEXT,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceCasePart_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceCaseCost" (
    "id" TEXT NOT NULL,
    "serviceCaseId" TEXT NOT NULL,
    "type" "ServiceCaseCostType" NOT NULL,
    "description" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "customerCharge" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "actorId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceCaseCost_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceCaseEvent" (
    "id" TEXT NOT NULL,
    "serviceCaseId" TEXT NOT NULL,
    "type" "ServiceCaseEventType" NOT NULL,
    "title" TEXT NOT NULL,
    "details" TEXT,
    "fromStatus" "ServiceCaseStatus",
    "toStatus" "ServiceCaseStatus",
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ServiceCaseEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncomeRecord" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "counterparty" TEXT,
    "totalAmount" BIGINT NOT NULL,
    "status" "IncomeRecordStatus" NOT NULL DEFAULT 'DRAFT',
    "postedAt" TIMESTAMP(3),
    "incurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "dueAt" TIMESTAMP(3),
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "IncomeRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "IncomeReceipt" (
    "id" TEXT NOT NULL,
    "incomeId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "amount" BIGINT NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "note" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "IncomeReceipt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChartAccount" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ChartAccountType" NOT NULL,
    "normalBalance" "ChartAccountNormalBalance" NOT NULL,
    "parentId" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChartAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalSequence" (
    "id" TEXT NOT NULL,
    "value" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalSequence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" TEXT NOT NULL,
    "entryNumber" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "status" "JournalEntryStatus" NOT NULL DEFAULT 'POSTED',
    "totalDebit" BIGINT NOT NULL,
    "totalCredit" BIGINT NOT NULL,
    "createdById" TEXT NOT NULL,
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "voidedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalLine" (
    "id" TEXT NOT NULL,
    "entryId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "debit" BIGINT NOT NULL DEFAULT 0,
    "credit" BIGINT NOT NULL DEFAULT 0,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "JournalLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubContent" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "summary" TEXT,
    "body" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'ARTICLE',
    "status" "ClubContentStatus" NOT NULL DEFAULT 'DRAFT',
    "imageUrl" TEXT,
    "sourceName" TEXT,
    "sourceUrl" TEXT,
    "audience" TEXT NOT NULL DEFAULT 'ALL',
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "scheduledAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubContent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubReferral" (
    "id" TEXT NOT NULL,
    "inviterId" TEXT NOT NULL,
    "inviteeId" TEXT NOT NULL,
    "referralCode" TEXT NOT NULL,
    "status" "ClubReferralStatus" NOT NULL DEFAULT 'PENDING',
    "qualifyingOrderId" TEXT,
    "qualifiedAt" TIMESTAMP(3),
    "rewardedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "rewardRateBps" INTEGER,

    CONSTRAINT "ClubReferral_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubReferralSettings" (
    "id" TEXT NOT NULL DEFAULT 'GLOBAL',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "rateBps" INTEGER NOT NULL DEFAULT 500,
    "validityMonths" INTEGER NOT NULL DEFAULT 12,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubReferralSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubReferralOrderReward" (
    "id" TEXT NOT NULL,
    "referralId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "profitBase" BIGINT NOT NULL,
    "rateBps" INTEGER NOT NULL,
    "creditedAmount" BIGINT NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubReferralOrderReward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubReferralCreditEntry" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "referralId" TEXT NOT NULL,
    "rewardId" TEXT NOT NULL,
    "type" "ClubReferralCreditType" NOT NULL,
    "amount" BIGINT NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubReferralCreditEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubPointRule" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "points" INTEGER NOT NULL DEFAULT 0,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT true,
    "dailyLimit" INTEGER,
    "maxPerCustomer" INTEGER,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubPointRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubPointEntry" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "type" "ClubPointEntryType" NOT NULL,
    "status" "ClubPointEntryStatus" NOT NULL DEFAULT 'POSTED',
    "amount" INTEGER NOT NULL,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT,
    "idempotencyKey" TEXT,
    "description" TEXT NOT NULL,
    "actorId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubPointEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubReward" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "pointsCost" INTEGER NOT NULL,
    "stockQuantity" INTEGER NOT NULL DEFAULT 0,
    "costAmount" BIGINT NOT NULL DEFAULT 0,
    "maxPerCustomer" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT false,
    "availableFrom" TIMESTAMP(3),
    "availableUntil" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubReward_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubRewardRequest" (
    "id" TEXT NOT NULL,
    "requestNumber" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "rewardId" TEXT NOT NULL,
    "pointsReserved" INTEGER NOT NULL,
    "status" "ClubRewardRequestStatus" NOT NULL DEFAULT 'REQUESTED',
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "deliveryNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubRewardRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubActivitySubmission" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "activityKey" TEXT NOT NULL,
    "activityDate" TEXT NOT NULL,
    "answer" INTEGER NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "pointsAwarded" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubActivitySubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubFeedback" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "wantsPublic" BOOLEAN NOT NULL DEFAULT false,
    "publicApproved" BOOLEAN NOT NULL DEFAULT false,
    "status" "ClubFeedbackStatus" NOT NULL DEFAULT 'NEW',
    "adminReply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubContest" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "question" TEXT NOT NULL,
    "options" JSONB NOT NULL,
    "correctOptionIndex" INTEGER NOT NULL,
    "status" "ClubContestStatus" NOT NULL DEFAULT 'DRAFT',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubContest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubContestSubmission" (
    "id" TEXT NOT NULL,
    "contestId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "answerIndex" INTEGER NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubContestSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubPoll" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "options" JSONB NOT NULL,
    "status" "ClubPollStatus" NOT NULL DEFAULT 'DRAFT',
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubPoll_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubPollVote" (
    "id" TEXT NOT NULL,
    "pollId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "optionIndex" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClubPollVote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductReview" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "status" "ProductReviewStatus" NOT NULL DEFAULT 'PENDING',
    "adminReply" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProductReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubAutomationSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "contentEnabled" BOOLEAN NOT NULL DEFAULT true,
    "pollsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "contestsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "newsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "intervalMinutes" INTEGER NOT NULL DEFAULT 1,
    "lastRunAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubAutomationSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubAutomationRun" (
    "id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "result" JSONB,
    "error" TEXT,

    CONSTRAINT "ClubAutomationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubNewsSource" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "host" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastFetchedAt" TIMESTAMP(3),
    "lastSuccessAt" TIMESTAMP(3),
    "lastError" TEXT,
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubNewsSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubNewsItem" (
    "id" TEXT NOT NULL,
    "sourceId" TEXT NOT NULL,
    "externalUrl" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL DEFAULT '',
    "translatedTitle" TEXT,
    "translatedSummary" TEXT,
    "translatedBody" TEXT,
    "imageUrl" TEXT,
    "sourcePublishedAt" TIMESTAMP(3),
    "status" "ClubNewsItemStatus" NOT NULL DEFAULT 'NEEDS_TRANSLATION',
    "reviewedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubNewsItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ClubReferralCreditUsage" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "reservedAmount" BIGINT NOT NULL DEFAULT 0,
    "spentAmount" BIGINT NOT NULL DEFAULT 0,
    "returnedAmount" BIGINT NOT NULL DEFAULT 0,
    "status" "ClubReferralCreditUsageStatus" NOT NULL DEFAULT 'RESERVED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ClubReferralCreditUsage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Customer_mobile_key" ON "Customer"("mobile");

-- CreateIndex
CREATE UNIQUE INDEX "Customer_referralCode_key" ON "Customer"("referralCode");

-- CreateIndex
CREATE INDEX "CustomerOtp_mobile_purpose_createdAt_idx" ON "CustomerOtp"("mobile", "purpose", "createdAt");

-- CreateIndex
CREATE INDEX "CustomerOtp_expiresAt_idx" ON "CustomerOtp"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerSession_tokenHash_key" ON "CustomerSession"("tokenHash");

-- CreateIndex
CREATE INDEX "CustomerSession_customerId_expiresAt_idx" ON "CustomerSession"("customerId", "expiresAt");

-- CreateIndex
CREATE INDEX "CustomerAddress_customerId_isDefault_idx" ON "CustomerAddress"("customerId", "isDefault");

-- CreateIndex
CREATE UNIQUE INDEX "Order_orderNumber_key" ON "Order"("orderNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Order_idempotencyKey_key" ON "Order"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Order_mobile_createdAt_idx" ON "Order"("mobile", "createdAt");

-- CreateIndex
CREATE INDEX "Order_status_createdAt_idx" ON "Order"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Order_customerId_idempotencyKey_key" ON "Order"("customerId", "idempotencyKey");

-- CreateIndex
CREATE INDEX "OrderItem_supplierInvoiceItemId_idx" ON "OrderItem"("supplierInvoiceItemId");

-- CreateIndex
CREATE INDEX "OrderItem_comboBasketId_idx" ON "OrderItem"("comboBasketId");

-- CreateIndex
CREATE UNIQUE INDEX "Staff_mobile_key" ON "Staff"("mobile");

-- CreateIndex
CREATE INDEX "Supplier_name_idx" ON "Supplier"("name");

-- CreateIndex
CREATE INDEX "Supplier_mobile_idx" ON "Supplier"("mobile");

-- CreateIndex
CREATE INDEX "Supplier_isActive_idx" ON "Supplier"("isActive");

-- CreateIndex
CREATE INDEX "SupplierInvoice_supplierId_invoiceDate_idx" ON "SupplierInvoice"("supplierId", "invoiceDate");

-- CreateIndex
CREATE INDEX "SupplierInvoice_status_invoiceDate_idx" ON "SupplierInvoice"("status", "invoiceDate");

-- CreateIndex
CREATE INDEX "SupplierInvoice_invoiceNumber_idx" ON "SupplierInvoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "SupplierInvoiceItem_invoiceId_idx" ON "SupplierInvoiceItem"("invoiceId");

-- CreateIndex
CREATE INDEX "SupplierInvoiceItem_variantId_idx" ON "SupplierInvoiceItem"("variantId");

-- CreateIndex
CREATE INDEX "SupplierReturn_supplierId_returnDate_idx" ON "SupplierReturn"("supplierId", "returnDate");

-- CreateIndex
CREATE INDEX "SupplierReturn_invoiceId_status_idx" ON "SupplierReturn"("invoiceId", "status");

-- CreateIndex
CREATE INDEX "SupplierReturn_status_returnDate_idx" ON "SupplierReturn"("status", "returnDate");

-- CreateIndex
CREATE INDEX "SupplierReturn_returnNumber_idx" ON "SupplierReturn"("returnNumber");

-- CreateIndex
CREATE INDEX "SupplierReturnItem_returnId_idx" ON "SupplierReturnItem"("returnId");

-- CreateIndex
CREATE INDEX "SupplierReturnItem_supplierInvoiceItemId_idx" ON "SupplierReturnItem"("supplierInvoiceItemId");

-- CreateIndex
CREATE INDEX "SupplierReturnItem_variantId_idx" ON "SupplierReturnItem"("variantId");

-- CreateIndex
CREATE INDEX "SupplierPayment_invoiceId_status_idx" ON "SupplierPayment"("invoiceId", "status");

-- CreateIndex
CREATE INDEX "SupplierPayment_method_status_idx" ON "SupplierPayment"("method", "status");

-- CreateIndex
CREATE INDEX "SupplierPayment_paidAt_idx" ON "SupplierPayment"("paidAt");

-- CreateIndex
CREATE INDEX "SupplierPayment_chequeStatus_dueDate_idx" ON "SupplierPayment"("chequeStatus", "dueDate");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierPayment_bankName_chequeNumber_key" ON "SupplierPayment"("bankName", "chequeNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- CreateIndex
CREATE INDEX "Category_parentId_idx" ON "Category"("parentId");

-- CreateIndex
CREATE INDEX "ComboBasket_status_startsAt_endsAt_idx" ON "ComboBasket"("status", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "ComboBasket_sortOrder_createdAt_idx" ON "ComboBasket"("sortOrder", "createdAt");

-- CreateIndex
CREATE INDEX "ComboBasketItem_variantId_idx" ON "ComboBasketItem"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "ComboBasketItem_basketId_variantId_key" ON "ComboBasketItem"("basketId", "variantId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_sku_key" ON "ProductVariant"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_barcode_key" ON "ProductVariant"("barcode");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_radinCode_key" ON "ProductVariant"("radinCode");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_radinBarcode_key" ON "ProductVariant"("radinBarcode");

-- CreateIndex
CREATE UNIQUE INDEX "ProductVariant_qrToken_key" ON "ProductVariant"("qrToken");

-- CreateIndex
CREATE INDEX "ProductVariant_productId_isActive_idx" ON "ProductVariant"("productId", "isActive");

-- CreateIndex
CREATE INDEX "ProductVariant_stockQuantity_minimumStock_idx" ON "ProductVariant"("stockQuantity", "minimumStock");

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_supplierInvoiceItemId_key" ON "StockMovement"("supplierInvoiceItemId");

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_supplierReturnItemId_key" ON "StockMovement"("supplierReturnItemId");

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_customerReturnItemId_key" ON "StockMovement"("customerReturnItemId");

-- CreateIndex
CREATE UNIQUE INDEX "StockMovement_serviceCasePartId_key" ON "StockMovement"("serviceCasePartId");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryCount_countNumber_key" ON "InventoryCount"("countNumber");

-- CreateIndex
CREATE INDEX "InventoryCount_status_createdAt_idx" ON "InventoryCount"("status", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryCountItem_countId_countedQuantity_idx" ON "InventoryCountItem"("countId", "countedQuantity");

-- CreateIndex
CREATE INDEX "InventoryCountItem_variantId_idx" ON "InventoryCountItem"("variantId");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryCountItem_countId_variantId_key" ON "InventoryCountItem"("countId", "variantId");

-- CreateIndex
CREATE INDEX "WholesaleApplication_mobile_status_idx" ON "WholesaleApplication"("mobile", "status");

-- CreateIndex
CREATE INDEX "WholesaleApplication_status_createdAt_idx" ON "WholesaleApplication"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRecord_idempotencyKey_key" ON "PaymentRecord"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRecord_chequeId_key" ON "PaymentRecord"("chequeId");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRecord_chequeExpenseId_key" ON "PaymentRecord"("chequeExpenseId");

-- CreateIndex
CREATE INDEX "PaymentRecord_customerId_createdAt_idx" ON "PaymentRecord"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentRecord_orderId_createdAt_idx" ON "PaymentRecord"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentRecord_customerReturnId_createdAt_idx" ON "PaymentRecord"("customerReturnId", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentRecord_status_createdAt_idx" ON "PaymentRecord"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PaymentRecord_serviceCaseId_createdAt_idx" ON "PaymentRecord"("serviceCaseId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentRecord_customerReturnId_type_key" ON "PaymentRecord"("customerReturnId", "type");

-- CreateIndex
CREATE INDEX "ChequeFollowUp_chequeId_createdAt_idx" ON "ChequeFollowUp"("chequeId", "createdAt");

-- CreateIndex
CREATE INDEX "ChequeFollowUp_nextActionAt_idx" ON "ChequeFollowUp"("nextActionAt");

-- CreateIndex
CREATE INDEX "ChequeRecord_customerId_dueDate_idx" ON "ChequeRecord"("customerId", "dueDate");

-- CreateIndex
CREATE INDEX "ChequeRecord_orderId_createdAt_idx" ON "ChequeRecord"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "ChequeRecord_status_dueDate_idx" ON "ChequeRecord"("status", "dueDate");

-- CreateIndex
CREATE INDEX "ChequeRecord_chequeNumber_idx" ON "ChequeRecord"("chequeNumber");

-- CreateIndex
CREATE UNIQUE INDEX "ChequeRecord_bankName_chequeNumber_key" ON "ChequeRecord"("bankName", "chequeNumber");

-- CreateIndex
CREATE INDEX "ChequeExpense_chequeId_createdAt_idx" ON "ChequeExpense"("chequeId", "createdAt");

-- CreateIndex
CREATE INDEX "ChequeExpense_status_createdAt_idx" ON "ChequeExpense"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ChequeExpense_payer_status_idx" ON "ChequeExpense"("payer", "status");

-- CreateIndex
CREATE INDEX "ChequeExpenseStatusHistory_expenseId_createdAt_idx" ON "ChequeExpenseStatusHistory"("expenseId", "createdAt");

-- CreateIndex
CREATE INDEX "ChequeStatusHistory_chequeId_createdAt_idx" ON "ChequeStatusHistory"("chequeId", "createdAt");

-- CreateIndex
CREATE INDEX "FinanceCategory_chartAccountCode_idx" ON "FinanceCategory"("chartAccountCode");

-- CreateIndex
CREATE INDEX "FinanceCategory_kind_isActive_sortOrder_idx" ON "FinanceCategory"("kind", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceCategory_name_kind_key" ON "FinanceCategory"("name", "kind");

-- CreateIndex
CREATE UNIQUE INDEX "CashAccount_chartAccountId_key" ON "CashAccount"("chartAccountId");

-- CreateIndex
CREATE INDEX "CashAccount_type_isActive_idx" ON "CashAccount"("type", "isActive");

-- CreateIndex
CREATE INDEX "CashAccount_createdAt_idx" ON "CashAccount"("createdAt");

-- CreateIndex
CREATE INDEX "CashLedgerEntry_accountId_occurredAt_idx" ON "CashLedgerEntry"("accountId", "occurredAt");

-- CreateIndex
CREATE INDEX "CashLedgerEntry_entryType_occurredAt_idx" ON "CashLedgerEntry"("entryType", "occurredAt");

-- CreateIndex
CREATE INDEX "CashLedgerEntry_status_occurredAt_idx" ON "CashLedgerEntry"("status", "occurredAt");

-- CreateIndex
CREATE INDEX "CashLedgerEntry_transferGroupId_idx" ON "CashLedgerEntry"("transferGroupId");

-- CreateIndex
CREATE INDEX "CashLedgerEntry_sourceType_sourceId_idx" ON "CashLedgerEntry"("sourceType", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "CashLedgerEntry_sourceType_sourceId_entryType_key" ON "CashLedgerEntry"("sourceType", "sourceId", "entryType");

-- CreateIndex
CREATE INDEX "ExpenseRecord_incurredAt_idx" ON "ExpenseRecord"("incurredAt");

-- CreateIndex
CREATE INDEX "ExpenseRecord_dueAt_idx" ON "ExpenseRecord"("dueAt");

-- CreateIndex
CREATE INDEX "ExpenseRecord_categoryId_incurredAt_idx" ON "ExpenseRecord"("categoryId", "incurredAt");

-- CreateIndex
CREATE INDEX "ExpensePayment_expenseId_paidAt_idx" ON "ExpensePayment"("expenseId", "paidAt");

-- CreateIndex
CREATE INDEX "ExpensePayment_accountId_paidAt_idx" ON "ExpensePayment"("accountId", "paidAt");

-- CreateIndex
CREATE INDEX "SupplierPaymentChequeHistory_supplierPaymentId_createdAt_idx" ON "SupplierPaymentChequeHistory"("supplierPaymentId", "createdAt");

-- CreateIndex
CREATE INDEX "SupplierPaymentChequeHistory_toStatus_createdAt_idx" ON "SupplierPaymentChequeHistory"("toStatus", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryUnit_radinUnitCode_key" ON "InventoryUnit"("radinUnitCode");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryUnit_serialNumber_key" ON "InventoryUnit"("serialNumber");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryUnit_imei1_key" ON "InventoryUnit"("imei1");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryUnit_imei2_key" ON "InventoryUnit"("imei2");

-- CreateIndex
CREATE INDEX "InventoryUnit_variantId_status_idx" ON "InventoryUnit"("variantId", "status");

-- CreateIndex
CREATE INDEX "InventoryUnit_supplierInvoiceItemId_status_idx" ON "InventoryUnit"("supplierInvoiceItemId", "status");

-- CreateIndex
CREATE INDEX "InventoryUnit_orderItemId_idx" ON "InventoryUnit"("orderItemId");

-- CreateIndex
CREATE INDEX "InventoryUnit_supplierReturnItemId_status_idx" ON "InventoryUnit"("supplierReturnItemId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "InventoryUnitIdentifier_value_key" ON "InventoryUnitIdentifier"("value");

-- CreateIndex
CREATE INDEX "InventoryUnitIdentifier_inventoryUnitId_type_idx" ON "InventoryUnitIdentifier"("inventoryUnitId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerReturn_returnNumber_key" ON "CustomerReturn"("returnNumber");

-- CreateIndex
CREATE INDEX "CustomerReturn_customerId_createdAt_idx" ON "CustomerReturn"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "CustomerReturn_orderId_createdAt_idx" ON "CustomerReturn"("orderId", "createdAt");

-- CreateIndex
CREATE INDEX "CustomerReturn_status_createdAt_idx" ON "CustomerReturn"("status", "createdAt");

-- CreateIndex
CREATE INDEX "CustomerReturnItem_returnId_idx" ON "CustomerReturnItem"("returnId");

-- CreateIndex
CREATE INDEX "CustomerReturnItem_orderItemId_idx" ON "CustomerReturnItem"("orderItemId");

-- CreateIndex
CREATE INDEX "CustomerReturnItem_inventoryUnitId_idx" ON "CustomerReturnItem"("inventoryUnitId");

-- CreateIndex
CREATE INDEX "InventoryUnitHistory_inventoryUnitId_createdAt_idx" ON "InventoryUnitHistory"("inventoryUnitId", "createdAt");

-- CreateIndex
CREATE INDEX "InventoryUnitHistory_action_createdAt_idx" ON "InventoryUnitHistory"("action", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerCreditEntry_customerReturnId_key" ON "CustomerCreditEntry"("customerReturnId");

-- CreateIndex
CREATE INDEX "CustomerCreditEntry_customerId_createdAt_idx" ON "CustomerCreditEntry"("customerId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CustomerCreditEntry_sourceType_sourceId_key" ON "CustomerCreditEntry"("sourceType", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceCase_caseNumber_key" ON "ServiceCase"("caseNumber");

-- CreateIndex
CREATE INDEX "ServiceCase_customerId_createdAt_idx" ON "ServiceCase"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceCase_orderId_idx" ON "ServiceCase"("orderId");

-- CreateIndex
CREATE INDEX "ServiceCase_inventoryUnitId_idx" ON "ServiceCase"("inventoryUnitId");

-- CreateIndex
CREATE INDEX "ServiceCase_status_createdAt_idx" ON "ServiceCase"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceCase_assignedToId_status_idx" ON "ServiceCase"("assignedToId", "status");

-- CreateIndex
CREATE INDEX "ServiceCasePart_serviceCaseId_createdAt_idx" ON "ServiceCasePart"("serviceCaseId", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceCasePart_variantId_createdAt_idx" ON "ServiceCasePart"("variantId", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceCaseCost_serviceCaseId_createdAt_idx" ON "ServiceCaseCost"("serviceCaseId", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceCaseCost_type_createdAt_idx" ON "ServiceCaseCost"("type", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceCaseEvent_serviceCaseId_createdAt_idx" ON "ServiceCaseEvent"("serviceCaseId", "createdAt");

-- CreateIndex
CREATE INDEX "ServiceCaseEvent_actorId_createdAt_idx" ON "ServiceCaseEvent"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "IncomeRecord_incurredAt_idx" ON "IncomeRecord"("incurredAt");

-- CreateIndex
CREATE INDEX "IncomeRecord_dueAt_idx" ON "IncomeRecord"("dueAt");

-- CreateIndex
CREATE INDEX "IncomeRecord_categoryId_incurredAt_idx" ON "IncomeRecord"("categoryId", "incurredAt");

-- CreateIndex
CREATE INDEX "IncomeRecord_status_incurredAt_idx" ON "IncomeRecord"("status", "incurredAt");

-- CreateIndex
CREATE INDEX "IncomeReceipt_incomeId_receivedAt_idx" ON "IncomeReceipt"("incomeId", "receivedAt");

-- CreateIndex
CREATE INDEX "IncomeReceipt_accountId_receivedAt_idx" ON "IncomeReceipt"("accountId", "receivedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ChartAccount_code_key" ON "ChartAccount"("code");

-- CreateIndex
CREATE INDEX "ChartAccount_parentId_isActive_idx" ON "ChartAccount"("parentId", "isActive");

-- CreateIndex
CREATE INDEX "ChartAccount_type_isActive_idx" ON "ChartAccount"("type", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "JournalEntry_entryNumber_key" ON "JournalEntry"("entryNumber");

-- CreateIndex
CREATE INDEX "JournalEntry_occurredAt_status_idx" ON "JournalEntry"("occurredAt", "status");

-- CreateIndex
CREATE UNIQUE INDEX "JournalEntry_sourceType_sourceId_key" ON "JournalEntry"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "JournalLine_entryId_idx" ON "JournalLine"("entryId");

-- CreateIndex
CREATE INDEX "JournalLine_accountId_createdAt_idx" ON "JournalLine"("accountId", "createdAt");

-- CreateIndex
CREATE INDEX "ClubContent_status_scheduledAt_idx" ON "ClubContent"("status", "scheduledAt");

-- CreateIndex
CREATE INDEX "ClubContent_status_publishedAt_idx" ON "ClubContent"("status", "publishedAt");

-- CreateIndex
CREATE INDEX "ClubContent_type_status_idx" ON "ClubContent"("type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ClubReferral_inviteeId_key" ON "ClubReferral"("inviteeId");

-- CreateIndex
CREATE UNIQUE INDEX "ClubReferral_qualifyingOrderId_key" ON "ClubReferral"("qualifyingOrderId");

-- CreateIndex
CREATE INDEX "ClubReferral_inviterId_status_idx" ON "ClubReferral"("inviterId", "status");

-- CreateIndex
CREATE INDEX "ClubReferral_status_createdAt_idx" ON "ClubReferral"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClubReferralOrderReward_orderId_key" ON "ClubReferralOrderReward"("orderId");

-- CreateIndex
CREATE INDEX "ClubReferralOrderReward_referralId_createdAt_idx" ON "ClubReferralOrderReward"("referralId", "createdAt");

-- CreateIndex
CREATE INDEX "ClubReferralCreditEntry_customerId_createdAt_idx" ON "ClubReferralCreditEntry"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "ClubReferralCreditEntry_referralId_createdAt_idx" ON "ClubReferralCreditEntry"("referralId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClubReferralCreditEntry_sourceType_sourceId_key" ON "ClubReferralCreditEntry"("sourceType", "sourceId");

-- CreateIndex
CREATE UNIQUE INDEX "ClubPointRule_key_key" ON "ClubPointRule"("key");

-- CreateIndex
CREATE INDEX "ClubPointRule_enabled_idx" ON "ClubPointRule"("enabled");

-- CreateIndex
CREATE UNIQUE INDEX "ClubPointEntry_idempotencyKey_key" ON "ClubPointEntry"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ClubPointEntry_customerId_status_createdAt_idx" ON "ClubPointEntry"("customerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ClubPointEntry_sourceType_sourceId_idx" ON "ClubPointEntry"("sourceType", "sourceId");

-- CreateIndex
CREATE INDEX "ClubReward_isActive_pointsCost_idx" ON "ClubReward"("isActive", "pointsCost");

-- CreateIndex
CREATE UNIQUE INDEX "ClubRewardRequest_requestNumber_key" ON "ClubRewardRequest"("requestNumber");

-- CreateIndex
CREATE INDEX "ClubRewardRequest_customerId_status_createdAt_idx" ON "ClubRewardRequest"("customerId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ClubRewardRequest_rewardId_status_idx" ON "ClubRewardRequest"("rewardId", "status");

-- CreateIndex
CREATE INDEX "ClubActivitySubmission_activityKey_activityDate_idx" ON "ClubActivitySubmission"("activityKey", "activityDate");

-- CreateIndex
CREATE UNIQUE INDEX "ClubActivitySubmission_customerId_activityKey_activityDate_key" ON "ClubActivitySubmission"("customerId", "activityKey", "activityDate");

-- CreateIndex
CREATE INDEX "ClubFeedback_status_createdAt_idx" ON "ClubFeedback"("status", "createdAt");

-- CreateIndex
CREATE INDEX "ClubFeedback_wantsPublic_publicApproved_status_idx" ON "ClubFeedback"("wantsPublic", "publicApproved", "status");

-- CreateIndex
CREATE INDEX "ClubFeedback_customerId_createdAt_idx" ON "ClubFeedback"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "ClubContest_status_startsAt_endsAt_idx" ON "ClubContest"("status", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "ClubContestSubmission_contestId_isCorrect_idx" ON "ClubContestSubmission"("contestId", "isCorrect");

-- CreateIndex
CREATE UNIQUE INDEX "ClubContestSubmission_contestId_customerId_key" ON "ClubContestSubmission"("contestId", "customerId");

-- CreateIndex
CREATE INDEX "ClubPoll_status_startsAt_endsAt_idx" ON "ClubPoll"("status", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "ClubPollVote_pollId_optionIndex_idx" ON "ClubPollVote"("pollId", "optionIndex");

-- CreateIndex
CREATE UNIQUE INDEX "ClubPollVote_pollId_customerId_key" ON "ClubPollVote"("pollId", "customerId");

-- CreateIndex
CREATE UNIQUE INDEX "ProductReview_orderItemId_key" ON "ProductReview"("orderItemId");

-- CreateIndex
CREATE INDEX "ProductReview_productId_status_createdAt_idx" ON "ProductReview"("productId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "ProductReview_customerId_createdAt_idx" ON "ProductReview"("customerId", "createdAt");

-- CreateIndex
CREATE INDEX "ClubAutomationRun_startedAt_idx" ON "ClubAutomationRun"("startedAt");

-- CreateIndex
CREATE INDEX "ClubAutomationRun_status_startedAt_idx" ON "ClubAutomationRun"("status", "startedAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClubNewsSource_key_key" ON "ClubNewsSource"("key");

-- CreateIndex
CREATE UNIQUE INDEX "ClubNewsItem_externalUrl_key" ON "ClubNewsItem"("externalUrl");

-- CreateIndex
CREATE INDEX "ClubNewsItem_sourceId_status_sourcePublishedAt_idx" ON "ClubNewsItem"("sourceId", "status", "sourcePublishedAt");

-- CreateIndex
CREATE INDEX "ClubNewsItem_status_createdAt_idx" ON "ClubNewsItem"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ClubReferralCreditUsage_orderId_key" ON "ClubReferralCreditUsage"("orderId");

-- CreateIndex
CREATE INDEX "ClubReferralCreditUsage_customerId_status_idx" ON "ClubReferralCreditUsage"("customerId", "status");

-- AddForeignKey
ALTER TABLE "CustomerOtp" ADD CONSTRAINT "CustomerOtp_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerSession" ADD CONSTRAINT "CustomerSession_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerAddress" ADD CONSTRAINT "CustomerAddress_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_creditReviewedById_fkey" FOREIGN KEY ("creditReviewedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_supplierInvoiceItemId_fkey" FOREIGN KEY ("supplierInvoiceItemId") REFERENCES "SupplierInvoiceItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_comboBasketId_fkey" FOREIGN KEY ("comboBasketId") REFERENCES "ComboBasket"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierInvoice" ADD CONSTRAINT "SupplierInvoice_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierInvoice" ADD CONSTRAINT "SupplierInvoice_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierInvoiceItem" ADD CONSTRAINT "SupplierInvoiceItem_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SupplierInvoice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierInvoiceItem" ADD CONSTRAINT "SupplierInvoiceItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReturn" ADD CONSTRAINT "SupplierReturn_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReturn" ADD CONSTRAINT "SupplierReturn_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SupplierInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReturn" ADD CONSTRAINT "SupplierReturn_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReturnItem" ADD CONSTRAINT "SupplierReturnItem_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "SupplierReturn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReturnItem" ADD CONSTRAINT "SupplierReturnItem_supplierInvoiceItemId_fkey" FOREIGN KEY ("supplierInvoiceItemId") REFERENCES "SupplierInvoiceItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierReturnItem" ADD CONSTRAINT "SupplierReturnItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "SupplierInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPayment" ADD CONSTRAINT "SupplierPayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Category" ADD CONSTRAINT "Category_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComboBasketItem" ADD CONSTRAINT "ComboBasketItem_basketId_fkey" FOREIGN KEY ("basketId") REFERENCES "ComboBasket"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ComboBasketItem" ADD CONSTRAINT "ComboBasketItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductVariant" ADD CONSTRAINT "ProductVariant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_supplierInvoiceItemId_fkey" FOREIGN KEY ("supplierInvoiceItemId") REFERENCES "SupplierInvoiceItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_supplierReturnItemId_fkey" FOREIGN KEY ("supplierReturnItemId") REFERENCES "SupplierReturnItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_customerReturnItemId_fkey" FOREIGN KEY ("customerReturnItemId") REFERENCES "CustomerReturnItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_serviceCasePartId_fkey" FOREIGN KEY ("serviceCasePartId") REFERENCES "ServiceCasePart"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryCount" ADD CONSTRAINT "InventoryCount_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryCountItem" ADD CONSTRAINT "InventoryCountItem_countId_fkey" FOREIGN KEY ("countId") REFERENCES "InventoryCount"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryCountItem" ADD CONSTRAINT "InventoryCountItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleApplication" ADD CONSTRAINT "WholesaleApplication_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WholesaleApplication" ADD CONSTRAINT "WholesaleApplication_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_confirmedById_fkey" FOREIGN KEY ("confirmedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "ChequeRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_customerReturnId_fkey" FOREIGN KEY ("customerReturnId") REFERENCES "CustomerReturn"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_serviceCaseId_fkey" FOREIGN KEY ("serviceCaseId") REFERENCES "ServiceCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentRecord" ADD CONSTRAINT "PaymentRecord_chequeExpenseId_fkey" FOREIGN KEY ("chequeExpenseId") REFERENCES "ChequeExpense"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeFollowUp" ADD CONSTRAINT "ChequeFollowUp_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "ChequeRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeFollowUp" ADD CONSTRAINT "ChequeFollowUp_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeFollowUp" ADD CONSTRAINT "ChequeFollowUp_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeRecord" ADD CONSTRAINT "ChequeRecord_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeRecord" ADD CONSTRAINT "ChequeRecord_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeRecord" ADD CONSTRAINT "ChequeRecord_replacementOfId_fkey" FOREIGN KEY ("replacementOfId") REFERENCES "ChequeRecord"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeRecord" ADD CONSTRAINT "ChequeRecord_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeRecord" ADD CONSTRAINT "ChequeRecord_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeExpense" ADD CONSTRAINT "ChequeExpense_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "ChequeRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeExpense" ADD CONSTRAINT "ChequeExpense_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeExpense" ADD CONSTRAINT "ChequeExpense_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeExpenseStatusHistory" ADD CONSTRAINT "ChequeExpenseStatusHistory_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "ChequeExpense"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeExpenseStatusHistory" ADD CONSTRAINT "ChequeExpenseStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeStatusHistory" ADD CONSTRAINT "ChequeStatusHistory_chequeId_fkey" FOREIGN KEY ("chequeId") REFERENCES "ChequeRecord"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChequeStatusHistory" ADD CONSTRAINT "ChequeStatusHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceCategory" ADD CONSTRAINT "FinanceCategory_chartAccountCode_fkey" FOREIGN KEY ("chartAccountCode") REFERENCES "ChartAccount"("code") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashAccount" ADD CONSTRAINT "CashAccount_chartAccountId_fkey" FOREIGN KEY ("chartAccountId") REFERENCES "ChartAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashAccount" ADD CONSTRAINT "CashAccount_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashLedgerEntry" ADD CONSTRAINT "CashLedgerEntry_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FinanceCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashLedgerEntry" ADD CONSTRAINT "CashLedgerEntry_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CashAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashLedgerEntry" ADD CONSTRAINT "CashLedgerEntry_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CashLedgerEntry" ADD CONSTRAINT "CashLedgerEntry_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseRecord" ADD CONSTRAINT "ExpenseRecord_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FinanceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpenseRecord" ADD CONSTRAINT "ExpenseRecord_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpensePayment" ADD CONSTRAINT "ExpensePayment_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "ExpenseRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpensePayment" ADD CONSTRAINT "ExpensePayment_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CashAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ExpensePayment" ADD CONSTRAINT "ExpensePayment_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPaymentChequeHistory" ADD CONSTRAINT "SupplierPaymentChequeHistory_supplierPaymentId_fkey" FOREIGN KEY ("supplierPaymentId") REFERENCES "SupplierPayment"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierPaymentChequeHistory" ADD CONSTRAINT "SupplierPaymentChequeHistory_changedById_fkey" FOREIGN KEY ("changedById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryUnit" ADD CONSTRAINT "InventoryUnit_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryUnit" ADD CONSTRAINT "InventoryUnit_supplierInvoiceItemId_fkey" FOREIGN KEY ("supplierInvoiceItemId") REFERENCES "SupplierInvoiceItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryUnit" ADD CONSTRAINT "InventoryUnit_supplierReturnItemId_fkey" FOREIGN KEY ("supplierReturnItemId") REFERENCES "SupplierReturnItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryUnit" ADD CONSTRAINT "InventoryUnit_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryUnitIdentifier" ADD CONSTRAINT "InventoryUnitIdentifier_inventoryUnitId_fkey" FOREIGN KEY ("inventoryUnitId") REFERENCES "InventoryUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerReturn" ADD CONSTRAINT "CustomerReturn_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerReturn" ADD CONSTRAINT "CustomerReturn_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerReturn" ADD CONSTRAINT "CustomerReturn_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerReturn" ADD CONSTRAINT "CustomerReturn_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerReturnItem" ADD CONSTRAINT "CustomerReturnItem_returnId_fkey" FOREIGN KEY ("returnId") REFERENCES "CustomerReturn"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerReturnItem" ADD CONSTRAINT "CustomerReturnItem_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerReturnItem" ADD CONSTRAINT "CustomerReturnItem_inventoryUnitId_fkey" FOREIGN KEY ("inventoryUnitId") REFERENCES "InventoryUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InventoryUnitHistory" ADD CONSTRAINT "InventoryUnitHistory_inventoryUnitId_fkey" FOREIGN KEY ("inventoryUnitId") REFERENCES "InventoryUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCreditEntry" ADD CONSTRAINT "CustomerCreditEntry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CustomerCreditEntry" ADD CONSTRAINT "CustomerCreditEntry_customerReturnId_fkey" FOREIGN KEY ("customerReturnId") REFERENCES "CustomerReturn"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCase" ADD CONSTRAINT "ServiceCase_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCase" ADD CONSTRAINT "ServiceCase_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCase" ADD CONSTRAINT "ServiceCase_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCase" ADD CONSTRAINT "ServiceCase_inventoryUnitId_fkey" FOREIGN KEY ("inventoryUnitId") REFERENCES "InventoryUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCase" ADD CONSTRAINT "ServiceCase_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCase" ADD CONSTRAINT "ServiceCase_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCasePart" ADD CONSTRAINT "ServiceCasePart_serviceCaseId_fkey" FOREIGN KEY ("serviceCaseId") REFERENCES "ServiceCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCasePart" ADD CONSTRAINT "ServiceCasePart_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ProductVariant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCaseCost" ADD CONSTRAINT "ServiceCaseCost_serviceCaseId_fkey" FOREIGN KEY ("serviceCaseId") REFERENCES "ServiceCase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCaseEvent" ADD CONSTRAINT "ServiceCaseEvent_serviceCaseId_fkey" FOREIGN KEY ("serviceCaseId") REFERENCES "ServiceCase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceCaseEvent" ADD CONSTRAINT "ServiceCaseEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomeRecord" ADD CONSTRAINT "IncomeRecord_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "FinanceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomeRecord" ADD CONSTRAINT "IncomeRecord_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomeReceipt" ADD CONSTRAINT "IncomeReceipt_incomeId_fkey" FOREIGN KEY ("incomeId") REFERENCES "IncomeRecord"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomeReceipt" ADD CONSTRAINT "IncomeReceipt_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "CashAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "IncomeReceipt" ADD CONSTRAINT "IncomeReceipt_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ChartAccount" ADD CONSTRAINT "ChartAccount_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ChartAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_entryId_fkey" FOREIGN KEY ("entryId") REFERENCES "JournalEntry"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ChartAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubContent" ADD CONSTRAINT "ClubContent_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferral" ADD CONSTRAINT "ClubReferral_inviterId_fkey" FOREIGN KEY ("inviterId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferral" ADD CONSTRAINT "ClubReferral_inviteeId_fkey" FOREIGN KEY ("inviteeId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferralOrderReward" ADD CONSTRAINT "ClubReferralOrderReward_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "ClubReferral"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferralOrderReward" ADD CONSTRAINT "ClubReferralOrderReward_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferralCreditEntry" ADD CONSTRAINT "ClubReferralCreditEntry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferralCreditEntry" ADD CONSTRAINT "ClubReferralCreditEntry_referralId_fkey" FOREIGN KEY ("referralId") REFERENCES "ClubReferral"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferralCreditEntry" ADD CONSTRAINT "ClubReferralCreditEntry_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "ClubReferralOrderReward"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubPointRule" ADD CONSTRAINT "ClubPointRule_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubPointEntry" ADD CONSTRAINT "ClubPointEntry_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubPointEntry" ADD CONSTRAINT "ClubPointEntry_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReward" ADD CONSTRAINT "ClubReward_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "Staff"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubRewardRequest" ADD CONSTRAINT "ClubRewardRequest_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubRewardRequest" ADD CONSTRAINT "ClubRewardRequest_rewardId_fkey" FOREIGN KEY ("rewardId") REFERENCES "ClubReward"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubRewardRequest" ADD CONSTRAINT "ClubRewardRequest_reviewedById_fkey" FOREIGN KEY ("reviewedById") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubActivitySubmission" ADD CONSTRAINT "ClubActivitySubmission_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubFeedback" ADD CONSTRAINT "ClubFeedback_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubContestSubmission" ADD CONSTRAINT "ClubContestSubmission_contestId_fkey" FOREIGN KEY ("contestId") REFERENCES "ClubContest"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubContestSubmission" ADD CONSTRAINT "ClubContestSubmission_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubPollVote" ADD CONSTRAINT "ClubPollVote_pollId_fkey" FOREIGN KEY ("pollId") REFERENCES "ClubPoll"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubPollVote" ADD CONSTRAINT "ClubPollVote_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductReview" ADD CONSTRAINT "ProductReview_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubNewsItem" ADD CONSTRAINT "ClubNewsItem_sourceId_fkey" FOREIGN KEY ("sourceId") REFERENCES "ClubNewsSource"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferralCreditUsage" ADD CONSTRAINT "ClubReferralCreditUsage_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClubReferralCreditUsage" ADD CONSTRAINT "ClubReferralCreditUsage_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

