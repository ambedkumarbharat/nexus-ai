-- READ ONLY. Export result as CSV; verify row count against total_rows.
WITH tables AS (
    SELECT c.*, n.nspname AS schema_name
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
      AND c.relname IN ('image_jobs','model_catalog','nexus_chat_history',
        'nexus_document_chunks','nexus_documents','nexus_embedding_jobs',
        'research_jobs','research_reports','user_memories')
), objects AS (
SELECT 'TABLE'::text AS object_type, t.relname::text AS object_name,
 jsonb_build_object('rls_enabled',t.relrowsecurity,'rls_forced',t.relforcerowsecurity,
 'owner',pg_get_userbyid(t.relowner),'permissions',t.relacl) AS definition FROM tables t
UNION ALL
SELECT 'COLUMN',t.relname||'.'||a.attname,
 jsonb_build_object('position',a.attnum,'type',format_type(a.atttypid,a.atttypmod),
 'not_null',a.attnotnull,'identity',a.attidentity,'generated',a.attgenerated,
 'default',pg_get_expr(d.adbin,d.adrelid), 'sequence',pg_get_serial_sequence(format('%I.%I',t.schema_name,t.relname),a.attname),
 'permissions',a.attacl)
 FROM tables t JOIN pg_attribute a ON a.attrelid=t.oid
 LEFT JOIN pg_attrdef d ON d.adrelid=t.oid AND d.adnum=a.attnum
 WHERE a.attnum>0 AND NOT a.attisdropped
UNION ALL
SELECT 'CONSTRAINT',t.relname||'.'||c.conname,to_jsonb(pg_get_constraintdef(c.oid))
 FROM pg_constraint c JOIN tables t ON t.oid=c.conrelid
UNION ALL
SELECT 'INDEX',t.relname||'.'||i.relname,to_jsonb(pg_get_indexdef(i.oid))
 FROM pg_index x JOIN tables t ON t.oid=x.indrelid JOIN pg_class i ON i.oid=x.indexrelid
UNION ALL
SELECT 'FUNCTION',p.proname||'('||pg_get_function_identity_arguments(p.oid)||')',
 jsonb_build_object('sql',pg_get_functiondef(p.oid),'owner',pg_get_userbyid(p.proowner),'permissions',p.proacl)
 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='public' AND p.prokind IN ('f','p')
 AND p.proname IN ('nexus_queue_document_index','nexus_worker_claim_test','nexus_worker_complete_test','nexus_worker_fail_test')
UNION ALL
SELECT 'POLICY',p.tablename||'.'||p.policyname,to_jsonb(p)
 FROM pg_policies p JOIN tables t ON p.tablename=t.relname WHERE p.schemaname='public'
UNION ALL
SELECT 'TRIGGER',t.relname||'.'||g.tgname,to_jsonb(pg_get_triggerdef(g.oid))
 FROM pg_trigger g JOIN tables t ON t.oid=g.tgrelid WHERE NOT g.tgisinternal
UNION ALL
SELECT 'SEQUENCE',s.sequencename,to_jsonb(s)-'last_value'
 FROM pg_sequences s WHERE s.schemaname='public' AND s.sequencename IN
 ('nexus_chat_history_id_seq','user_memories_id_seq')
UNION ALL
SELECT 'EXTENSION',e.extname,jsonb_build_object('version',e.extversion,'schema',n.nspname)
 FROM pg_extension e JOIN pg_namespace n ON n.oid=e.extnamespace
UNION ALL
SELECT 'ROLE',rolname,jsonb_build_object('can_login',rolcanlogin,'superuser',rolsuper,
 'bypass_rls',rolbypassrls,'inherit',rolinherit,'create_role',rolcreaterole,'create_db',rolcreatedb,'replication',rolreplication)
 FROM pg_roles WHERE rolname='nexus_embedding_worker'
)
SELECT object_type,object_name,definition,count(*) OVER () AS total_rows
FROM objects ORDER BY object_type,object_name LIMIT 10000;
