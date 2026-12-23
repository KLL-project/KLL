-- CreateTable
CREATE TABLE `Partner` (
    `id` CHAR(36) NOT NULL,
    `kind` VARCHAR(20) NOT NULL,
    `name` VARCHAR(160) NOT NULL,
    `logoKey` VARCHAR(500) NULL,
    `website` VARCHAR(500) NULL,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Partner_kind_active_sortOrder_idx`(`kind`, `active`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `InterestRate` (
    `id` CHAR(36) NOT NULL,
    `partnerId` CHAR(36) NOT NULL,
    `loanType` VARCHAR(100) NOT NULL,
    `minRate` DECIMAL(5, 2) NOT NULL,
    `maxRate` DECIMAL(5, 2) NOT NULL,
    `processingFees` VARCHAR(300) NULL,
    `effectiveFrom` DATETIME(3) NULL,
    `effectiveTo` DATETIME(3) NULL,
    `verifiedAt` DATETIME(3) NULL,
    `active` BOOLEAN NOT NULL DEFAULT false,

    INDEX `InterestRate_loanType_active_effectiveFrom_idx`(`loanType`, `active`, `effectiveFrom`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `InterestRate` ADD CONSTRAINT `InterestRate_partnerId_fkey` FOREIGN KEY (`partnerId`) REFERENCES `Partner`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

