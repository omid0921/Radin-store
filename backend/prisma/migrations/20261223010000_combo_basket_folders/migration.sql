CREATE TABLE "ComboBasketFolder" (
  "id" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "icon" TEXT NOT NULL DEFAULT '🧺',
  "parentId" TEXT,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ComboBasketFolder_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ComboBasketFolder_slug_key" ON "ComboBasketFolder"("slug");
CREATE INDEX "ComboBasketFolder_parentId_isActive_sortOrder_idx" ON "ComboBasketFolder"("parentId", "isActive", "sortOrder");
ALTER TABLE "ComboBasketFolder" ADD CONSTRAINT "ComboBasketFolder_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ComboBasketFolder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ComboBasket" ADD COLUMN "folderId" TEXT;
CREATE INDEX "ComboBasket_folderId_status_sortOrder_idx" ON "ComboBasket"("folderId", "status", "sortOrder");
ALTER TABLE "ComboBasket" ADD CONSTRAINT "ComboBasket_folderId_fkey" FOREIGN KEY ("folderId") REFERENCES "ComboBasketFolder"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "ComboBasketFolder" ("id","slug","name","icon","parentId","sortOrder") VALUES
('folder-mobile','mobile','موبایل و محافظت','📱',NULL,10),
('folder-mobile-cases','mobile-cases','قاب و کاور','📱','folder-mobile',10),
('folder-mobile-screen','mobile-screen','محافظ صفحه و لنز','🛡️','folder-mobile',20),
('folder-mobile-power','mobile-power','شارژ و انرژی','🔋','folder-mobile',30),
('folder-mobile-cables','mobile-cables','کابل و تبدیل','🔌','folder-mobile',40),
('folder-mobile-holder','mobile-holder','نگهدارنده موبایل','📱','folder-mobile',50),
('folder-laptop','laptop','جانبی لپ‌تاپ','💻',NULL,20),
('folder-laptop-case','laptop-case','کیف و کاور','💼','folder-laptop',10),
('folder-laptop-cooling','laptop-cooling','پایه و خنک‌کننده','❄️','folder-laptop',20),
('folder-laptop-mouse','laptop-mouse','ماوس و کیبورد','🖱️','folder-laptop',30),
('folder-laptop-hub','laptop-hub','هاب و تبدیل','🔌','folder-laptop',40),
('folder-laptop-charger','laptop-charger','شارژر و کابل','🔋','folder-laptop',50),
('folder-console','console','جانبی کنسول بازی','🎮',NULL,30),
('folder-console-controller','console-controller','دسته و کنترلر','🎮','folder-console',10),
('folder-console-headset','console-headset','هدست و صدا','🎧','folder-console',20),
('folder-console-charge','console-charge','شارژر و پایه','🔋','folder-console',30),
('folder-console-cable','console-cable','کابل و اتصال','🔌','folder-console',40),
('folder-console-case','console-case','محافظ و کیف','🛡️','folder-console',50),
('folder-pc','pc','کامپیوتر و گیمینگ','🖥️',NULL,40),
('folder-pc-mouse','pc-mouse','ماوس و کیبورد','🖱️','folder-pc',10),
('folder-pc-headset','pc-headset','هدست گیمینگ','🎧','folder-pc',20),
('folder-pc-speaker','pc-speaker','اسپیکر','🔊','folder-pc',30),
('folder-pc-cable','pc-cable','کابل و مبدل','🔌','folder-pc',40),
('folder-pc-desk','pc-desk','لوازم میز گیمینگ','🖥️','folder-pc',50),
('folder-audio','audio','صوتی و سرگرمی','🎧',NULL,50),
('folder-audio-earbuds','audio-earbuds','هندزفری و ایرباد','🎧','folder-audio',10),
('folder-audio-headphones','audio-headphones','هدفون و هدست','🎧','folder-audio',20),
('folder-audio-speaker','audio-speaker','اسپیکر بلوتوثی','🔊','folder-audio',30),
('folder-audio-watch','audio-watch','ساعت هوشمند','⌚','folder-audio',40),
('folder-audio-accessories','audio-accessories','لوازم جانبی صوتی','🎵','folder-audio',50),
('folder-wholesale','wholesale','پک همکاران و مغازه‌داران','📦',NULL,60),
('folder-wholesale-value','wholesale-value','پک اقتصادی','📦','folder-wholesale',10),
('folder-wholesale-bestseller','wholesale-bestseller','پک پرفروش','⭐','folder-wholesale',20),
('folder-wholesale-complement','wholesale-complement','پک مکمل فروش','🧩','folder-wholesale',30),
('folder-wholesale-display','wholesale-display','پک تنوع ویترین','🛍️','folder-wholesale',40),
('folder-wholesale-restock','wholesale-restock','پک شارژ مجدد موجودی','🔄','folder-wholesale',50)
ON CONFLICT ("slug") DO NOTHING;