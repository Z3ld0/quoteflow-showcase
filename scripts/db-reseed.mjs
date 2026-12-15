/** Explicitly destructive reset for an isolated fictional-data database ONLY. */
import pg from 'pg';

if (process.env.APP_ENV !== 'demo' || process.env.DEMO_ENABLED !== 'true' ||
    process.env.DEMO_RESEED_CONFIRM !== 'delete-isolated-fictional-data' || !process.env.DEMO_DATABASE_URL) {
  console.error('Refused: require APP_ENV=demo, DEMO_ENABLED=true, DEMO_RESEED_CONFIRM=delete-isolated-fictional-data and DEMO_DATABASE_URL. Use the in-app Reset demo button to reset only your visitor workspace.');
  process.exit(2);
}
const db = new pg.Client({connectionString:process.env.DEMO_DATABASE_URL});
await db.connect();
try {
  await db.query('begin');
  await db.query("select pg_advisory_xact_lock(hashtextextended('quoteflow:demo-capacity',0))");
  const actual = (await db.query('select exists(select 1 from public.organizations where not is_demo) real')).rows[0].real;
  if (actual) throw new Error('Refused: service organizations exist. No rows were deleted.');
  await db.query('select public.qf_configure_environment(true)');
  // Expire through the same idempotent janitor path so identities are queued,
  // never deleted by raw SQL. The next visitor gets a fresh normal-RLS seed.
  await db.query("update public.demo_workspaces set expires_at=least(expires_at,now()-interval '1 second')");
  const result=(await db.query('select public.qf_cleanup_demo() result')).rows[0].result;
  await db.query('commit');
  console.log(JSON.stringify({workspaces_deleted:result.workspaces_deleted,identity_cleanup_pending:result.pending_user_ids.length,next_visit:'Fresh seed created on authenticated demo entry.'}));
} catch(error) {
  await db.query('rollback');console.error(error instanceof Error?error.message:'Reseed failed.');process.exitCode=1;
} finally {await db.end();}
