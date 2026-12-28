-- CreateTable
CREATE TABLE "battle_invites" (
    "id" TEXT NOT NULL,
    "initiator_id" TEXT NOT NULL,
    "invitee_id" TEXT NOT NULL,
    "game_id" TEXT NOT NULL,
    "status" "battle_invite_status" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "responded_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "battle_invites_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "battle_invites_invitee_id_status_idx" ON "battle_invites"("invitee_id", "status");

-- CreateIndex
CREATE INDEX "battle_invites_initiator_id_status_idx" ON "battle_invites"("initiator_id", "status");

-- CreateIndex
CREATE INDEX "battle_invites_expires_at_idx" ON "battle_invites"("expires_at");

-- CreateIndex
CREATE INDEX "battle_invites_game_id_status_idx" ON "battle_invites"("game_id", "status");

-- AddForeignKey
ALTER TABLE "battle_invites" ADD CONSTRAINT "battle_invites_initiator_id_fkey" FOREIGN KEY ("initiator_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_invites" ADD CONSTRAINT "battle_invites_invitee_id_fkey" FOREIGN KEY ("invitee_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "battle_invites" ADD CONSTRAINT "battle_invites_game_id_fkey" FOREIGN KEY ("game_id") REFERENCES "games"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Domain invariants not expressible in Prisma schema DSL (stage 4 battle invites).
-- One active PENDING invite per ordered (initiator, invitee) pair; repeats return the existing row.
CREATE UNIQUE INDEX "battle_invites_one_pending_pair_idx"
    ON "battle_invites"("initiator_id", "invitee_id")
    WHERE "status" = 'PENDING';

ALTER TABLE "battle_invites" ADD CONSTRAINT "battle_invites_distinct_users_chk"
    CHECK ("initiator_id" <> "invitee_id");
