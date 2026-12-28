-- AddIndex
CREATE INDEX "rating_states_leaderboard_order_idx" ON "rating_states"("rating" DESC, "user_id" ASC);
