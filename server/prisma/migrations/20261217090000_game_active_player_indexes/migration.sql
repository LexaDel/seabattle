-- CreateIndex
CREATE INDEX "games_player1_id_status_idx" ON "games"("player1_id", "status");

-- CreateIndex
CREATE INDEX "games_player2_id_status_idx" ON "games"("player2_id", "status");
