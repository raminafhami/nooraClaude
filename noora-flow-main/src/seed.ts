/**
 * Standalone seeding entry point: `npm run seed` / `npm run seed:roles`.
 *
 * Runs outside the HTTP server so that a deployment can seed once, explicitly,
 * instead of racing several application replicas against each other on boot.
 *
 * Modes:
 * - default (`npm run seed`): system categories/indicators + missing roles + admin
 * - roles only (`npm run seed:roles` or `SEED_MODE=roles`): upsert missing
 *   system roles only — never deletes customer roles, never wipes permissions
 *   on roles that already exist.
 */
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { AdminSeederService } from './modules/seeders/admin-seeder.service';
import { SystemDataSeederService } from './modules/seeders/system-data-seeder.service';

function isRolesOnlyMode(): boolean {
  if (process.env.SEED_MODE === 'roles') return true;
  return process.argv.includes('--roles-only');
}

async function seed() {
  const logger = new Logger('Seed');
  const rolesOnly = isRolesOnlyMode();
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn', 'log'],
  });

  try {
    const systemSeeder = app.get(SystemDataSeederService);

    if (rolesOnly) {
      const {
        created,
        skipped,
        parentsLinked,
        labelsAdded,
        manageAllEnsured,
      } = await systemSeeder.seedMissingSystemRoles();
      logger.log(
        [
          created.length
            ? `Created: ${created.join(', ')}`
            : `Nothing created; ${skipped.length} catalog roles already present`,
          parentsLinked.length
            ? `Empty parents linked: ${parentsLinked.join(', ')}`
            : null,
          labelsAdded.length
            ? `System label added: ${labelsAdded.join(', ')}`
            : null,
          manageAllEnsured.length
            ? `Manage-all ensured: ${manageAllEnsured.join(', ')}`
            : null,
        ]
          .filter(Boolean)
          .join('. ') + '.',
      );
      return;
    }

    await systemSeeder.seedSystemData();

    const adminSeeder = app.get(AdminSeederService);
    const { created, phoneNo } = await adminSeeder.seedAdmin();
    logger.log(
      created
        ? `Admin ${phoneNo} created.`
        : `Admin ${phoneNo} already present - nothing to do.`,
    );
  } finally {
    await app.close();
  }
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    new Logger('Seed').error(error?.message ?? error);
    process.exit(1);
  });
