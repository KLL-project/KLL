-- CreateTable
CREATE TABLE `Faq` (
    `id` CHAR(36) NOT NULL,
    `sourceKey` CHAR(64) NOT NULL,
    `sourceIndex` INTEGER NOT NULL,
    `categorySlug` VARCHAR(100) NOT NULL,
    `categoryName` VARCHAR(120) NOT NULL,
    `sourceHeading` VARCHAR(180) NOT NULL,
    `question` VARCHAR(1000) NOT NULL,
    `answer` TEXT NOT NULL,
    `published` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Faq_sourceKey_key`(`sourceKey`),
    INDEX `Faq_categorySlug_published_sortOrder_idx`(`categorySlug`, `published`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `FaqCategory` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `pageSlug` VARCHAR(120) NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,

    UNIQUE INDEX `FaqCategory_slug_key`(`slug`),
    INDEX `FaqCategory_pageSlug_active_sortOrder_idx`(`pageSlug`, `active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

