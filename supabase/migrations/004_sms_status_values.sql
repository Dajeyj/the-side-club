-- Avant le branchement Brevo, tous les SMS étaient simulés.
update sms_messages set status = 'mock' where status = 'sent';
alter table sms_messages alter column status set default 'queued';
alter table sms_messages add constraint sms_messages_status_check check (status in ('mock','queued','sent','failed'));
