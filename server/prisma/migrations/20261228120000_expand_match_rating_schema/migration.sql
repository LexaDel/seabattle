-- CreateEnum
CREATE TYPE "match_mode" AS ENUM ('ONLINE');

-- CreateEnum
CREATE TYPE "match_status" AS ENUM ('FINISHED', 'FORFEITED');

-- CreateEnum
CREATE TYPE "match_source" AS ENUM ('LIVE', 'BACKFILL');

-- CreateEnum
CREATE TYPE "match_side" AS ENUM ('PLAYER1', 'PLAYER2');

-- CreateEnum
CREATE TYPE "match_result" AS ENUM ('WIN', 'LOSS');

-- CreateEnum
CREATE TYPE "presence_mode" AS ENUM ('AUTO', 'INVISIBLE');

-- CreateEnum
CREATE TYPE "friend_request_status" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "battle_invite_status" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "presence_mode" "presence_mode" NOT NULL DEFAULT 'AUTO';

-- CreateTable
CREATE TABLE "matches" (
    "id" TEXT NOT NULL,
    "game_id" TEXT NOT NULL,
    "mode" "match_mode" NOT NULL DEFAULT 'ONLINE',
    "status" "match_status" NOT NULL,
    "started_at" TIMESTAMP(3),
    "finished_at" TIMESTAMP(3) NOT NULL,
    "duration_sec" INTEGER,
    "data_version" INTEGER NOT NULL DEFAULT 1,
    "source" "match_source" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_participants" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "side" "match_side" NOT NULL,
    "result" "match_result" NOT NULL,
    "shots" INTEGER,
    "hits" INTEGER,
    "misses" INTEGER,
    "rating_eligible" BOOLEAN NOT NULL DEFAULT false,
    "rating_before" INTEGER,
    "rating_after" INTEGER,
    "rating_delta" INTEGER,
    "finished_at" TIMESTAMP(3) NOT NULL,
    "has_shots" BOOLEAN NOT NULL DEFAULT false,
    "has_ship_stats" BOOLEAN NOT NULL DEFAULT false,
    "has_boards" BOOLEAN NOT NULL DEFAULT false,
    "has_rating" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "match_participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_ship_stats" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "ship_size" INTEGER NOT NULL,
    "count" INTEGER NOT NULL,

    CONSTRAINT "match_ship_stats_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "match_board_snapshots" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "field_owner_side" "match_side" NOT NULL,
    "schema_version" INTEGER NOT NULL DEFAULT 1,
    "board" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "match_board_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rating_states" (
    "user_id" TEXT NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 1000,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rating_states_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "rating_changes" (
    "id" TEXT NOT NULL,
    "match_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "before" INTEGER NOT NULL,
    "delta" INTEGER NOT NULL,
    "after" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rating_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backfill_checkpoints" (
    "job_name" TEXT NOT NULL,
    "cursor" TEXT,
    "status" TEXT NOT NULL,
    "batch_size" INTEGER NOT NULL,
    "processed" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "conflicts" INTEGER NOT NULL DEFAULT 0,
    "started_at" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,
    "finished_at" TIMESTAMP(3),
    "last_error" TEXT,

    CONSTRAINT "backfill_checkpoints_pkey" PRIMARY KEY ("job_name")
);

-- CreateIndex
CREATE UNIQUE INDEX "matches_game_id_key" ON "matches"("game_id");

-- CreateIndex
CREATE INDEX "matches_finished_at_id_idx" ON "matches"("finished_at", "id");

-- CreateIndex
CREATE INDEX "match_participants_user_id_finished_at_match_id_idx" ON "match_participants"("user_id", "finished_at", "match_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_participants_match_id_user_id_key" ON "match_participants"("match_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "match_participants_match_id_side_key" ON "match_participants"("match_id", "side");

-- CreateIndex
CREATE UNIQUE INDEX "match_ship_stats_match_id_user_id_ship_size_key" ON "match_ship_stats"("match_id", "user_id", "ship_size");

-- CreateIndex
CREATE INDEX "match_board_snapshots_created_at_idx" ON "match_board_snapshots"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "match_board_snapshots_match_id_user_id_key" ON "match_board_snapshots"("match_id", "user_id");

-- CreateIndex
CREATE INDEX "rating_states_rating_user_id_idx" ON "rating_states"("rating", "user_id");

-- CreateIndex
CREATE INDEX "rating_changes_user_id_created_at_idx" ON "rating_changes"("user_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "rating_changes_match_id_user_id_key" ON "rating_changes"("match_id", "user_id");

-- AddForeignKey
ALTER TABLE "matches" ADD CONSTRAINT "matches_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_participants" ADD CONSTRAINT "match_participants_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_participants" ADD CONSTRAINT "match_participants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_ship_stats" ADD CONSTRAINT "match_ship_stats_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_ship_stats" ADD CONSTRAINT "match_ship_stats_match_id_user_id_fkey" FOREIGN KEY ("match_id", "user_id") REFERENCES "match_participants"("match_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_board_snapshots" ADD CONSTRAINT "match_board_snapshots_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "match_board_snapshots" ADD CONSTRAINT "match_board_snapshots_match_id_user_id_fkey" FOREIGN KEY ("match_id", "user_id") REFERENCES "match_participants"("match_id", "user_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rating_states" ADD CONSTRAINT "rating_states_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rating_changes" ADD CONSTRAINT "rating_changes_match_id_fkey" FOREIGN KEY ("match_id") REFERENCES "matches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rating_changes" ADD CONSTRAINT "rating_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
