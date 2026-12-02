-- ИИ-персонажи из фото пары («Новый уровень», lib/aiCharacter.ts): один раз на оплаченный сайт
ALTER TABLE "Invitation" ADD COLUMN "aiCharacterUsedAt" DATETIME;
ALTER TABLE "Invitation" ADD COLUMN "aiCharacterImages" TEXT NOT NULL DEFAULT '[]';
