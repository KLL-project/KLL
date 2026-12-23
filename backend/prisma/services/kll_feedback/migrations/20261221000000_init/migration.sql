-- CreateTable
CREATE TABLE `CustomerFeedback` (
    `id` CHAR(36) NOT NULL,
    `displayName` VARCHAR(120) NOT NULL,
    `profession` VARCHAR(30) NOT NULL,
    `phone` VARCHAR(40) NOT NULL,
    `email` VARCHAR(254) NOT NULL,
    `feedback` VARCHAR(300) NOT NULL,
    `rating` INTEGER NOT NULL,
    `mediaId` CHAR(36) NULL,
    `consent` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `CustomerFeedback_status_createdAt_idx`(`status`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Testimonial` (
    `id` CHAR(36) NOT NULL,
    `displayName` VARCHAR(120) NOT NULL,
    `text` VARCHAR(1000) NOT NULL,
    `mediaId` CHAR(36) NULL,
    `consent` BOOLEAN NOT NULL DEFAULT false,
    `status` VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `Testimonial_status_sortOrder_idx`(`status`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

