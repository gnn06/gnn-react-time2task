import { test, expect, Page } from '@playwright/test';
import { uniqueTitle, creerTache } from './helpers/tasks';
import { mockSnapToday } from './helpers/snapdates';
import { setTaskSlotExpr, deleteE2ETasks, resetViewConf, resetFilterConf, setFilterSlots, setViewConf } from './helpers/tasks-api';
import { waitForAppReady } from './helpers/api';

// Vue ligne, case du créneau filtré (docs/line-view-spec.md) : filtre today, niveau Hour, fusion today (today stocké =
// mercredi). Les tâches posées sur today, sans heure, sont dans une case « Sans heure » au-dessus des heures, pas dans
// la zone « Autres créneaux ». Filtre et conf de vue posés en base avant la navigation.

const W = 'this_month this_week';
const SCREENSHOT_DIR = process.env.E2E_SCREENSHOT_DIR;

async function preparer(page: Page, tasks: Array<[string, string]>, around: boolean): Promise<void> {
    await mockSnapToday(page, 'mercredi');
    await page.goto('');
    await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
    await waitForAppReady(page);
    for (const [title, slotExpr] of tasks) {
        await creerTache(page, title);
        await setTaskSlotExpr(title, slotExpr);
    }
    await setFilterSlots([`${W} today`]);
    await setViewConf({ view: 'line', levelMaxIncluded: 4, mergeToday: true, around });
    await page.reload();
    await waitForAppReady(page);
}

test.describe('Vue ligne — case du créneau filtré', () => {

    test.beforeEach(async () => {
        await resetFilterConf();
        await deleteE2ETasks();
    });

    test.afterEach(async () => {
        await deleteE2ETasks();
        await resetViewConf();
    });

    for (const around of [false, true]) {
        test(`tâche today sans heure dans la case « Sans heure », au-dessus des heures${around ? ' (Voir autour)' : ''}`, async ({ page }) => {
            const tSans = uniqueTitle('case-sans-heure');
            const tMatin = uniqueTitle('case-matin');
            await preparer(page, [[tSans, 'today'], [tMatin, 'today matin']], around);

            // Repliée par défaut : une puce « Sans heure » avec le nombre de tâches.
            await expect(page.getByTestId('around-crumb-line-filtered')).toContainText('Sans heure');
            await expect(page.getByTestId('around-count-line-filtered')).toHaveText('1');
            await expect(page.getByTestId('line-filtered')).toHaveCount(0);
            await page.getByLabel('expand-line-filtered', { exact: true }).click();

            const filtered = page.getByTestId('line-filtered');
            await expect(filtered).toContainText('Sans heure');
            await expect(filtered.getByText(tSans)).toBeVisible();
            await expect(filtered.getByText(tMatin)).toHaveCount(0);
            await expect(page.locator(`[data-slot-path="${W} today matin"]`).getByText(tMatin)).toBeVisible();
            await expect(page.getByTestId(/^line-others-\d+$/).getByText(tSans)).toHaveCount(0);
            // Zone « Autres créneaux » nommée par sa puce, même vide.
            await expect(page.getByTestId('line-others-header')).toContainText('Autres créneaux');

            // Case au-dessus de matin, une fois l'animation de dépliage terminée.
            const matin = page.locator(`[data-slot-path="${W} today matin"]`);
            await expect.poll(async () => {
                const caseBox = await filtered.boundingBox();
                const matinBox = await matin.boundingBox();
                return caseBox!.y + caseBox!.height <= matinBox!.y;
            }).toBe(true);

            if (SCREENSHOT_DIR) await page.screenshot({ path: `${SCREENSHOT_DIR}/case-filtre-${around ? 'autour' : 'simple'}.png`, fullPage: true });
        });
    }
});
