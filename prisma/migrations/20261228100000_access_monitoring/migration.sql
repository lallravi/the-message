-- CreateEnum
CREATE TYPE "AccessOutcome" AS ENUM ('SUCCESS', 'PENDING_DEVICE', 'BLOCKED_VPN', 'BLOCKED_NEW_DEVICE', 'BLOCKED_REVOKED', 'INVALID_PASSWORD');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "accessRevoked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "approvedDeviceTokenHash" TEXT;
ALTER TABLE "User" ADD COLUMN "approvedDeviceUserAgent" TEXT;
ALTER TABLE "User" ADD COLUMN "approvedDeviceIp" TEXT;
ALTER TABLE "User" ADD COLUMN "approvedDeviceCity" TEXT;
ALTER TABLE "User" ADD COLUMN "approvedDeviceCountry" TEXT;
ALTER TABLE "User" ADD COLUMN "approvedDeviceAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PendingDevice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "ipAddress" TEXT,
    "city" TEXT,
    "region" TEXT,
    "country" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PendingDevice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AccessLog" (
    "id" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT,
    "email" TEXT,
    "name" TEXT,
    "ipAddress" TEXT,
    "city" TEXT,
    "region" TEXT,
    "country" TEXT,
    "userAgent" TEXT,
    "deviceLabel" TEXT,
    "isVpn" BOOLEAN NOT NULL DEFAULT false,
    "vpnCheckStatus" TEXT,
    "outcome" "AccessOutcome" NOT NULL,
    "reason" TEXT,

    CONSTRAINT "AccessLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PendingDevice_userId_idx" ON "PendingDevice"("userId");

-- CreateIndex
CREATE INDEX "AccessLog_timestamp_idx" ON "AccessLog"("timestamp");

-- CreateIndex
CREATE INDEX "AccessLog_userId_idx" ON "AccessLog"("userId");

-- AddForeignKey
ALTER TABLE "PendingDevice" ADD CONSTRAINT "PendingDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AccessLog" ADD CONSTRAINT "AccessLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
