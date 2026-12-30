-- AlterEnum
ALTER TYPE "match_mode" ADD VALUE 'AI';

-- AlterTable
ALTER TABLE "matches" ADD COLUMN     "ai_difficulty" TEXT,
ADD COLUMN     "ai_side" JSONB,
ADD COLUMN     "client_match_id" TEXT,
ALTER COLUMN "game_id" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "matches_client_match_id_key" ON "matches"("client_match_id");

-- Domain invariants for non-ranked local AI training matches (no Game row, no fake User rows).
-- Written without referencing the new enum value 'AI' so the migration is safe under single-transaction runners.
ALTER TABLE "matches" ADD CONSTRAINT "matches_mode_shape_chk"
    CHECK (
        ("game_id" IS NOT NULL AND "client_match_id" IS NULL AND "ai_difficulty" IS NULL AND "ai_side" IS NULL)
        OR
        ("game_id" IS NULL AND "client_match_id" IS NOT NULL AND "ai_difficulty" IS NOT NULL AND "ai_side" IS NOT NULL)
    );

ALTER TABLE "matches" ADD CONSTRAINT "matches_ai_difficulty_chk"
    CHECK ("ai_difficulty" IS NULL OR "ai_difficulty" IN ('easy', 'medium', 'hard'));
