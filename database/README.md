# Database recovery status

**Incomplete metadata export — not safe to restore yet.** The uploaded CSV contains exactly 100 records: 97 column definitions across nine tables and three constraints, all belonging to `image_jobs`. `recovered_columns.sql.txt` is a reference draft, not an executable migration. No user records were included.

The separately reported function inventory includes `nexus_queue_document_index(jsonb)`, `nexus_worker_claim_test()`, `nexus_worker_complete_test(uuid,text,jsonb)` and `nexus_worker_fail_test(uuid,text)`. Function bodies are not present in the CSV. The reported vector extension is version 0.8.2 in `extensions`.

Run the read-only query in `export_metadata.sql` in Supabase SQL Editor. Set the editor's result limit to No limit or 1,000, then export CSV. Compare the number of CSV records to `total_rows` in the export. Inspect function bodies, defaults and permissions for secrets and environment-specific identifiers before sharing. Do not publish raw metadata or passwords. This export is not a full pg_dump: sequence runtime values, role memberships, extension-managed objects, and other schemas are outside its scope. Validate migrations in an isolated test project before applying them anywhere else.
