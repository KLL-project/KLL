-- CreateTable
CREATE TABLE `EmiProfile` (
    `id` CHAR(36) NOT NULL,
    `slug` VARCHAR(100) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `minRate` DOUBLE NOT NULL DEFAULT 5,
    `maxRate` DOUBLE NOT NULL DEFAULT 30,
    `defaultRate` DOUBLE NOT NULL DEFAULT 8.5,
    `minTenureYears` INTEGER NOT NULL DEFAULT 1,
    `maxTenureYears` INTEGER NOT NULL DEFAULT 30,
    `maxAmount` DECIMAL(18, 2) NOT NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `EmiProfile_slug_key`(`slug`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

