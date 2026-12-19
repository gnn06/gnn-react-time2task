import { test, expect, Page } from '@playwright/test';
import { uniqueTitle, creerTache, getTaskRowIndex } from './helpers/tasks';
import { mockSnapToday } from './helpers/snapdates';
import { setTaskSlotExpr, deleteE2ETasks, resetViewConf, resetFilterConf, setFilterSlots, setViewConf } from './helpers/tasks-api';
import { waitForApiIdle, waitForAppReady } from './helpers/api';

// Vue ligne, « Voir autour » (docs/line-view-spec.md) : parents et frères voisins du créneau filtré, repliés par
// défaut (puce + compteur), dépliés au niveau direct. Today stocké = mercredi, fusion today active : filtre today,
// voisins today - 1/mardi (la veille) et tomorrow/jeudi. Filtre et conf de vue posés en base avant la navigation.
// Hypothèse (comme 10-sections-jour) : le compte E2E ne porte pas de tâche non-E2E sur la semaine courante ; les
// compteurs sont lus avant et après une action plutôt que comparés à une valeur absolue.

const W = 'this_month this_week';
const crumbCount = (page: Page, path: string) => page.getByTestId(`around-count-${path}`);

async function ouvrir(page: Page): Promise<void> {
    await mockSnapToday(page, 'mercredi');
    await page.goto('');
    await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
    await waitForAppReady(page);
}

/** Tâches créées par l'UI (filtre vide), créneaux posés par API, puis filtre et conf de vue posés en base. */
async function preparer(page: Page, tasks: Array<[string, string]>, mergeToday = true): Promise<void> {
    await ouvrir(page);
    for (const [title, slotExpr] of tasks) {
        await creerTache(page, title);
        await setTaskSlotExpr(title, slotExpr);
    }
    await setFilterSlots([`${W} today`]);
    await setViewConf({ view: 'line', levelMaxIncluded: 4, mergeToday, around: true, families: ['weekDays', 'rollingDays'] });
    await page.reload();
    await waitForAppReady(page);
}

test.describe('Vue ligne — Voir autour', () => {

    test.beforeEach(async () => {
        await resetFilterConf();
        await deleteE2ETasks();
    });

    test.afterEach(async () => {
        await deleteE2ETasks();
        await resetViewConf();
    });

    test('parents et voisins repliés ; dépliés au niveau direct ; la table garde le filtre strict', async ({ page }) => {
        const tSemaine = uniqueTitle('autour-semaine');
        const tMardi = uniqueTitle('autour-mardi-aprem');
        const tToday = uniqueTitle('autour-today-matin');
        await preparer(page, [[tSemaine, 'this_week'], [tMardi, 'mardi aprem'], [tToday, 'today matin']]);

        // Puces : parents, voisins ; créneau filtré « today/mercredi » sans compteur.
        await expect(page.getByTestId(`around-crumb-${W}`)).toBeVisible();
        await expect(page.getByTestId(`around-crumb-${W} today - 1`)).toContainText('today - 1/mardi');
        await expect(page.getByTestId(`around-crumb-${W} tomorrow`)).toContainText('tomorrow/jeudi');
        await expect(page.getByTestId(`around-crumb-${W} today`)).toContainText('today/mercredi');
        await expect(page.getByTestId(`around-count-${W} today`)).toHaveCount(0);

        // Repliés : leurs tâches ne sont pas affichées ; la tâche du créneau filtré l'est.
        const slots = page.getByTestId('around-filtered');
        await expect(slots.getByText(tToday)).toBeVisible();
        await expect(page.locator(`[data-slot-path="${W} today - 1"]`)).toHaveCount(0);

        // Déplier la veille (today - 1/mardi) : une case jour, qui reçoit la tâche de mardi après-midi.
        await page.getByLabel(`expand-${W} today - 1`, { exact: true }).click();
        await expect(page.locator(`[data-slot-path="${W} today - 1"]`).getByText(tMardi)).toBeVisible();

        // Déplier this_week : sa case, avec la tâche posée dessus.
        await page.getByLabel(`expand-${W}`, { exact: true }).click();
        await expect(page.locator(`[data-slot-path="${W}"]`).getByText(tSemaine)).toBeVisible();

        // Panneau table : filtre strict, seule la tâche du créneau filtré.
        await expect(page.locator('input[placeholder="Titre"]').and(page.locator(`[value="${tToday}"]`))).toHaveCount(1);
        await expect(page.locator(`input[placeholder="Titre"][value="${tSemaine}"]`)).toHaveCount(0);
    });

    /** Glisse une tâche de la table (poignée) jusqu'au centre de la boîte cible. */
    async function glisser(page: Page, title: string, target: { x: number, y: number, width: number, height: number } | null): Promise<void> {
        const row = page.locator('tr').filter({ has: page.locator('input[placeholder="Titre"]') }).nth(await getTaskRowIndex(page, title));
        const handle = await row.locator('td').first().locator('svg').boundingBox();
        expect(handle).not.toBeNull();
        expect(target).not.toBeNull();
        await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
        await page.mouse.down();
        await page.mouse.move(handle!.x + 5, handle!.y + 5, { steps: 3 });
        await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 10 });
        await page.mouse.up();
        await waitForApiIdle(page);
    }

    test('déposer une tâche sur la case d\'un voisin déplié ; une puce repliée n\'est pas une cible', async ({ page }) => {
        const tToday = uniqueTitle('autour-depot');
        await preparer(page, [[tToday, 'today aprem']]);
        const before = Number(await crumbCount(page, `${W} tomorrow`).textContent());

        // Puce repliée : pas une cible de dépôt, le compteur ne bouge pas.
        await glisser(page, tToday, await page.getByTestId(`around-crumb-${W} tomorrow`).boundingBox());
        await expect(crumbCount(page, `${W} tomorrow`)).toHaveText(String(before));

        // Case dépliée : cible de dépôt, la tâche y apparaît.
        await page.getByLabel(`expand-${W} tomorrow`, { exact: true }).click();
        const slot = page.locator(`[data-slot-path="${W} tomorrow"]`);
        await expect(slot).toBeVisible();
        await glisser(page, tToday, await slot.boundingBox());
        await expect(slot.getByText(tToday)).toBeVisible();
    });

    test('sans fusion, deux familles : mardi avant ; tomorrow puis jeudi empilés après (famille du filtré d\'abord)', async ({ page }) => {
        await preparer(page, [], false);
        await expect(page.getByTestId(`around-crumb-${W} mardi`)).toBeVisible();
        const after = page.getByTestId(`around-neighbor-${W} tomorrow`);
        const tomorrow = after.getByTestId(`around-crumb-${W} tomorrow`);
        const jeudi = after.getByTestId(`around-crumb-${W} jeudi`);
        await expect(tomorrow).toBeVisible();
        await expect(jeudi).toBeVisible();
        expect((await tomorrow.boundingBox())!.y).toBeLessThan((await jeudi.boundingBox())!.y);
        if (process.env.E2E_SCREENSHOT_DIR) await page.screenshot({ path: `${process.env.E2E_SCREENSHOT_DIR}/autour-sans-fusion.png` });
    });

    test('interrupteur grisé hors vue ligne', async ({ page }) => {
        await setFilterSlots([`${W} today`]);
        await setViewConf({ view: 'tree' });
        await ouvrir(page);
        await expect(page.getByLabel('around-switch')).toBeDisabled();
    });
});
