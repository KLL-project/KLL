-- CreateTable
CREATE TABLE `EligibilitySettings` (
    `id` CHAR(36) NOT NULL,
    `maxFoirPercent` DOUBLE NOT NULL DEFAULT 60,
    `salariedMaxAge` INTEGER NOT NULL DEFAULT 60,
    `businessMaxAge` INTEGER NOT NULL DEFAULT 70,
    `defaultInterestRate` DOUBLE NOT NULL DEFAULT 8.5,
    `maxTenureYears` INTEGER NOT NULL DEFAULT 30,
    `salariedMaturityAge` INTEGER NOT NULL DEFAULT 60,
    `businessMaturityAge` INTEGER NOT NULL DEFAULT 70,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LoanProduct` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `category` VARCHAR(80) NOT NULL,
    `content` JSON NOT NULL,
    `published` BOOLEAN NOT NULL DEFAULT false,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LoanProduct_slug_key`(`slug`),
    INDEX `LoanProduct_category_published_idx`(`category`, `published`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `LoanCategory` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(120) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `secured` BOOLEAN NOT NULL DEFAULT false,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `LoanCategory_slug_key`(`slug`),
    INDEX `LoanCategory_active_sortOrder_idx`(`active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

