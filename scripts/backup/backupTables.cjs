// Explicit list of business tables to back up (snake_case DB columns matching prisma/schema.prisma @map).
// Intentionally excludes sessions and email_tokens (transient auth tokens).
// Order is topological for inserts (parents before children) to make restore straightforward.

const EXCLUDED_TABLES = ['sessions', 'email_tokens'];

const BACKUP_TABLES = [
  {
    modelName: 'User',
    table: 'users',
    pk: 'id',
    columns: [
      'id',
      'email',
      'password_hash',
      'display_name',
      'email_verified_at',
      'wins',
      'losses',
      'presence_mode',
      'created_at',
    ],
  },
  {
    modelName: 'Game',
    table: 'games',
    pk: 'id',
    columns: [
      'id',
      'room_code',
      'player1_id',
      'player2_id',
      'winner_id',
      'status',
      'started_at',
      'finished_at',
      'expires_at',
    ],
  },
  {
    modelName: 'Match',
    table: 'matches',
    pk: 'id',
    columns: [
      'id',
      'game_id',
      'client_match_id',
      'mode',
      'status',
      'started_at',
      'finished_at',
      'duration_sec',
      'data_version',
      'source',
      'ai_difficulty',
      'ai_side',
      'created_at',
      'updated_at',
    ],
  },
  {
    modelName: 'MatchParticipant',
    table: 'match_participants',
    pk: 'id',
    columns: [
      'id',
      'match_id',
      'user_id',
      'side',
      'result',
      'shots',
      'hits',
      'misses',
      'rating_eligible',
      'rating_before',
      'rating_after',
      'rating_delta',
      'finished_at',
      'has_shots',
      'has_ship_stats',
      'has_boards',
      'has_rating',
    ],
  },
  {
    modelName: 'MatchShipStat',
    table: 'match_ship_stats',
    pk: 'id',
    columns: ['id', 'match_id', 'user_id', 'ship_size', 'count'],
  },
  {
    modelName: 'MatchBoardSnapshot',
    table: 'match_board_snapshots',
    pk: 'id',
    columns: ['id', 'match_id', 'user_id', 'field_owner_side', 'schema_version', 'board', 'created_at'],
  },
  {
    modelName: 'RatingState',
    table: 'rating_states',
    pk: 'user_id',
    columns: ['user_id', 'rating', 'updated_at'],
  },
  {
    modelName: 'RatingChange',
    table: 'rating_changes',
    pk: 'id',
    columns: ['id', 'match_id', 'user_id', 'before', 'delta', 'after', 'created_at'],
  },
  {
    modelName: 'FriendRequest',
    table: 'friend_requests',
    pk: 'id',
    columns: ['id', 'sender_id', 'receiver_id', 'status', 'created_at', 'updated_at', 'responded_at'],
  },
  {
    modelName: 'Friendship',
    table: 'friendships',
    pk: 'id',
    columns: ['id', 'user_low_id', 'user_high_id', 'created_at'],
  },
  {
    modelName: 'BattleInvite',
    table: 'battle_invites',
    pk: 'id',
    columns: [
      'id',
      'initiator_id',
      'invitee_id',
      'game_id',
      'status',
      'created_at',
      'expires_at',
      'responded_at',
      'version',
    ],
  },
  {
    modelName: 'BackfillCheckpoint',
    table: 'backfill_checkpoints',
    pk: 'job_name',
    columns: [
      'job_name',
      'cursor',
      'status',
      'batch_size',
      'processed',
      'skipped',
      'conflicts',
      'started_at',
      'updated_at',
      'finished_at',
      'last_error',
    ],
  },
];

/**
 * Builds explicit read-only SELECT for a table spec (all identifiers quoted).
 * @param {{ table: string, pk: string, columns: string[] }} spec
 * @param {boolean} withCursor
 * @returns {string}
 */
function buildSelectSql(spec, withCursor) {
  const q = (id) => '"' + String(id).replace(/"/g, '""') + '"';
  const cols = spec.columns.map(q).join(', ');
  const where = withCursor ? ` WHERE ${q(spec.pk)} > $1` : '';
  return `SELECT ${cols} FROM ${q(spec.table)}${where} ORDER BY ${q(spec.pk)} ASC LIMIT ${withCursor ? '$2' : '$1'}`;
}

module.exports = { BACKUP_TABLES, EXCLUDED_TABLES, buildSelectSql };
