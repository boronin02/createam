DROP TRIGGER IF EXISTS trg_audit_operation ON operation_register;
DROP FUNCTION IF EXISTS fn_audit_operation();
DROP TABLE IF EXISTS audit_log;