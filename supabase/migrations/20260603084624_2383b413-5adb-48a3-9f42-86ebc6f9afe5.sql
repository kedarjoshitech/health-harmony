
-- Storage: UPDATE policy for health-documents (owner-only)
DROP POLICY IF EXISTS "health_documents_owner_update" ON storage.objects;
CREATE POLICY "health_documents_owner_update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'health-documents' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'health-documents' AND (storage.foldername(name))[1] = auth.uid()::text);

-- supplement_logs: missing DELETE policy
DROP POLICY IF EXISTS "supplement_logs_owner_delete" ON public.supplement_logs;
CREATE POLICY "supplement_logs_owner_delete"
ON public.supplement_logs FOR DELETE TO authenticated
USING (auth.uid() = user_id);
