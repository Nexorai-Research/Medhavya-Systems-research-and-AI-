import * as migration_20261110_164951_initial from './20261110_164951_initial';
import * as migration_20261110_170000_rate_limit from './20261110_170000_rate_limit';
import * as migration_20261208_185534_lead_admin_phase1 from './20261208_185534_lead_admin_phase1';
import * as migration_20261208_185917_demo_followups_phase2 from './20261208_185917_demo_followups_phase2';

export const migrations = [
  {
    up: migration_20261110_164951_initial.up,
    down: migration_20261110_164951_initial.down,
    name: '20261110_164951_initial',
  },
  {
    up: migration_20261110_170000_rate_limit.up,
    down: migration_20261110_170000_rate_limit.down,
    name: '20261110_170000_rate_limit',
  },
  {
    up: migration_20261208_185534_lead_admin_phase1.up,
    down: migration_20261208_185534_lead_admin_phase1.down,
    name: '20261208_185534_lead_admin_phase1',
  },
  {
    up: migration_20261208_185917_demo_followups_phase2.up,
    down: migration_20261208_185917_demo_followups_phase2.down,
    name: '20261208_185917_demo_followups_phase2'
  },
];
