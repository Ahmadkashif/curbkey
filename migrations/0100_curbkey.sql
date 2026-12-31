-- How this town works: its clock, its files, its waiting time, its rates and its credit policy. JSON is empty until the town fills it in.
create table setup (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  zone text not null default 'America/Chicago',
  phone text not null default '',
  address text not null default '',
  layout text not null default '',
  wait integer not null default 30,
  strong real not null default 0,
  keep integer not null default 90,
  idle integer not null default 45,
  rates text not null default '',
  policy text not null default '',
  letters text not null default '',
  inbox_hash text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index setup_one on setup (workspace_id);
create unique index setup_inbox on setup (inbox_hash) where inbox_hash is not null;

-- One water meter, whose account it is on, and what the last check found. "state" is worked out again after every file.
create table meter (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  number text not null,
  account text not null default '',
  name text not null default '',
  service text not null default '',
  mail text not null default '',
  email text not null default '',
  phone text not null default '',
  letters_only integer not null default 0,
  kind text not null default 'register' check (kind in ('register', 'use')),
  every integer not null default 60,
  gal real not null default 1,
  step real not null default 1,
  digits integer,
  state text not null default '',
  end_t integer,
  quiet_until text,
  quiet_why text not null default '',
  note text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index meter_one on meter (workspace_id, number);

-- One day (in UTC) of readings of one meter, as JSON pairs of a minute since 1970 and gallons. Deleted after the days the town chose.
create table reading (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meter_id text not null references meter(id) on delete cascade,
  day integer not null,
  points text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index reading_one on reading (meter_id, day);
create index reading_day on reading (workspace_id, day);

-- Gallons in one month. "known" is the part of the month that the readings cover. This is what stays.
create table month (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meter_id text not null references meter(id) on delete cascade,
  month text not null,
  gallons real not null,
  known real not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create unique index month_one on month (meter_id, month);

-- One file of readings or accounts that came in.
create table arrival (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  what text not null check (what in ('readings', 'accounts')),
  name text not null,
  by_name text not null,
  rows integer not null default 0,
  meters integer not null default 0,
  bad_count integer not null default 0,
  bad text not null default '[]',
  first_t integer,
  last_t integer,
  refused text not null default '',
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

-- One warning, word for word, and when the water stopped after it.
create table notice (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meter_id text not null references meter(id) on delete cascade,
  batch text not null,
  kind text not null check (kind in ('run', 'high')),
  how text not null check (how in ('letter', 'email', 'text')),
  sent_to text not null,
  words text not null,
  since_t integer,
  data_t integer,
  flow real,
  gallons real,
  cost real,
  stopped_t integer,
  by_name text not null,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
create index notice_meter on notice (workspace_id, meter_id, created_at);
create index notice_batch on notice (workspace_id, batch);

-- One request for a leak credit. "result" keeps the working as it was when an owner decided.
create table claim (
  id text primary key,
  workspace_id text not null references organization(id) on delete cascade,
  meter_id text not null references meter(id) on delete cascade,
  bills text not null,
  repaired text,
  asked text not null,
  proof integer not null default 0,
  file_id text,
  note text not null default '',
  status text not null default 'open' check (status in ('open', 'approved', 'declined')),
  result text not null default '',
  total real,
  reason text not null default '',
  by_name text not null,
  decided_by text,
  decided_at text,
  created_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at text not null default (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
