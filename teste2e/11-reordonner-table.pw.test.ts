import { test, expect, Page } from '@playwright/test';
import { uniqueTitle, creerTache, getTaskRowIndex } from './helpers/tasks';
import { waitForApiIdle } from './helpers/api';
import { clearTaskOrder } from './helpers/tasks-api';

const taskRows = (page: Page) =>
    page.locator('tr').filter({ has: page.locator('input[placeholder="Titre"]') });

/** Glisse la poignée de la ligne `from` sur la ligne `to` (indices parmi les tr de tâches). */
async function dragRowOnto(page: Page, title: string, targetTitle: string) {
    const from = taskRows(page).nth(await getTaskRowIndex(page, title));
    const to   = taskRows(page).nth(await getTaskRowIndex(page, targetTitle));
    // le panneau des tâches défile : les deux lignes doivent être visibles pour viser la cible à la souris
    await to.scrollIntoViewIfNeeded();
    await from.scrollIntoViewIfNeeded();
    const handle = await from.locator('td').first().locator('svg').boundingBox();
    const target = await to.boundingBox();
    expect(handle).not.toBeNull();
    expect(target).not.toBeNull();

    await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
    await page.mouse.down();
    await page.mouse.move(handle!.x + 5, handle!.y + 5, { steps: 3 });
    await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 10 });
    await page.mouse.up();
    await waitForApiIdle(page);
}

test.describe('Réordonnancement des tâches par drag and drop dans la table', () => {

    test.beforeEach(async ({ page }) => {
        await page.goto('');
        await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
    });

    test('monter une tâche : elle passe avant la tâche cible', async ({ page }) => {
        const titleA = uniqueTitle('reorder-A');
        const titleB = uniqueTitle('reorder-B');
        await creerTache(page, titleA);
        await creerTache(page, titleB);   // order = count + 1 : B est après A, même créneau (aucun)
        expect(await getTaskRowIndex(page, titleA)).toBeLessThan(await getTaskRowIndex(page, titleB));

        await dragRowOnto(page, titleB, titleA);

        await expect(async () => {
            expect(await getTaskRowIndex(page, titleB)).toBeLessThan(await getTaskRowIndex(page, titleA));
        }).toPass({ timeout: 10000 });
    });

    test('descendre une tâche : elle passe après la tâche cible', async ({ page }) => {
        const titleA = uniqueTitle('reorder-down-A');
        const titleB = uniqueTitle('reorder-down-B');
        await creerTache(page, titleA);
        await creerTache(page, titleB);

        await dragRowOnto(page, titleA, titleB);

        await expect(async () => {
            expect(await getTaskRowIndex(page, titleA)).toBeGreaterThan(await getTaskRowIndex(page, titleB));
        }).toPass({ timeout: 10000 });
    });

    test('tâches sans order : réordonnables, le nouvel ordre survit au rechargement', async ({ page }) => {
        const titleA = uniqueTitle('reorder-null-A');
        const titleB = uniqueTitle('reorder-null-B');
        const titleC = uniqueTitle('reorder-null-C');
        await creerTache(page, titleA);
        await creerTache(page, titleB);
        await creerTache(page, titleC);
        // tâches anciennes : plus aucun order, donc égales pour le tri (999)
        for (const title of [titleA, titleB, titleC]) await clearTaskOrder(title);
        await page.reload();
        await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
        await expect(async () => {
            expect(await getTaskRowIndex(page, titleC)).toBeGreaterThanOrEqual(0);
        }).toPass({ timeout: 10000 });
        const sansOrder = [titleA, titleB, titleC];
        const rangs = async () => {
            const idx = await Promise.all(sansOrder.map(t => getTaskRowIndex(page, t)));
            return sansOrder.slice().sort((x, y) => idx[sansOrder.indexOf(x)] - idx[sansOrder.indexOf(y)]);
        };
        const avant = await rangs();
        const [premier, deuxieme, troisieme] = avant;

        // le dernier monte sur le deuxième : ordre attendu premier, troisième, deuxième
        await dragRowOnto(page, troisieme, deuxieme);

        const attendu = [premier, troisieme, deuxieme];
        await expect(async () => { expect(await rangs()).toEqual(attendu); }).toPass({ timeout: 10000 });

        await page.reload();
        await expect(async () => {
            expect(await getTaskRowIndex(page, titleC)).toBeGreaterThanOrEqual(0);
            expect(await rangs()).toEqual(attendu);
        }).toPass({ timeout: 10000 });
    });
});
