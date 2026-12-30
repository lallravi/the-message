-- AlterTable
ALTER TABLE "PendingDevice" ADD COLUMN "isp" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "asn" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "networkType" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "connectionLabel" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "isVpn" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PendingDevice" ADD COLUMN "isProxy" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PendingDevice" ADD COLUMN "isHosting" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PendingDevice" ADD COLUMN "isMobileNetwork" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PendingDevice" ADD COLUMN "deviceLabel" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "platform" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "browser" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "previousCountry" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "previousDevice" TEXT;
ALTER TABLE "PendingDevice" ADD COLUMN "sameCountry" BOOLEAN;
ALTER TABLE "PendingDevice" ADD COLUMN "sameDeviceType" BOOLEAN;
ALTER TABLE "PendingDevice" ADD COLUMN "comparisonNote" TEXT;
