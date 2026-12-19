import { test, expect } from '@playwright/test';
import { uniqueTitle, creerTache } from './helpers/tasks';
import { mockSnapToday } from './helpers/snapdates';
import { deleteE2ETasks, resetViewConf, resetFilterConf, setViewConf } from './helpers/tasks-api';
import { waitForAppReady } from './helpers/api';

// Zone « Autres créneaux » des vues arbre et liste (docs/slot-view-spec.md) : mêmes règles que la vue ligne. Une tâche
// créée par l'UI sans filtre n'a pas de créneau : elle n'a aucune case, elle va dans la zone. Le compte E2E peut porter
// d'autres tâches sans créneau : la présence de la tâche est vérifiée, pas le compteur.

const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR;

test.describe('Vues arbre et liste — zone « Autres créneaux »', () => {

    test.beforeEach(async () => {
        await resetFilterConf();
        await deleteE2ETasks();
    });

    test.afterEach(async () => {
        await deleteE2ETasks();
        await resetViewConf();
    });

    for (const view of ['tree', 'list']) {
        test(`vue ${view} : la tâche sans créneau est dans la zone, en bas`, async ({ page }) => {
            await mockSnapToday(page, 'mercredi');
            await page.goto('');
            await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
            await waitForAppReady(page);
            const title = uniqueTitle(`autres-${view}`);
            await creerTache(page, title);
            await setViewConf({ view });
            await page.reload();
            await waitForAppReady(page);

            await expect(page.getByTestId('others-header')).toContainText('Autres créneaux');
            await expect(page.getByTestId(new RegExp(`^${view}-others-\\d+$`)).getByText(title)).toBeVisible();
            // En bas : la puce est sous la dernière case.
            const header = await page.getByTestId('others-header').boundingBox();
            const lastSlot = await page.locator('[data-slot-path]').last().boundingBox();
            expect(header!.y).toBeGreaterThan(lastSlot!.y);

            if (SCREENSHOT_DIR) await page.screenshot({ path: `${SCREENSHOT_DIR}/autres-${view}.png`, fullPage: true });
        });
    }
});
