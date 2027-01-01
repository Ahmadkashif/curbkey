-- When an owner decided about a leak credit. Only an owner can delete a request that has it.
alter table claim add column finished_at text;
create trigger claim_decided after update of status on claim when new.status <> 'open' and new.finished_at is null begin
  update claim set finished_at = coalesce(new.decided_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
create trigger claim_added after insert on claim when new.status <> 'open' begin
  update claim set finished_at = coalesce(new.decided_at, strftime('%Y-%m-%dT%H:%M:%fZ', 'now')) where id = new.id;
end;
update claim set finished_at = coalesce(decided_at, updated_at) where status <> 'open';

-- Warnings somebody said didn't go out. They no longer count, and what they said stays, with who took them back.
create table notice_back (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meter_id text not null references meter(id) on delete cascade,
  batch text not null,
  how text not null,
  sent_to text not null,
  words text not null,
  by_name text not null,
  made_at text not null,
  back_by text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index notice_back_meter on notice_back (workspace_id, meter_id, created_at);
