-- AlterTable
ALTER TABLE "games" ADD COLUMN "expires_at" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "games_status_expires_at_idx" ON "games"("status", "expires_at");
