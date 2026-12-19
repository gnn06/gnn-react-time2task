import { test, expect } from '@playwright/test';
import { uniqueTitle, creerTache } from './helpers/tasks';
import { mockSnapToday } from './helpers/snapdates';
import { setTaskSlotExpr, deleteE2ETasks, resetViewConf, resetFilterConf, setViewConf } from './helpers/tasks-api';
import { waitForAppReady } from './helpers/api';

// Vue ligne sans filtre créneau (docs/line-view-spec.md, Aperçu sans filtre) : message par-dessus un aperçu grisé de la
// vue « filtre today, niveau jour, deux familles, fusion, Voir autour », figée, sans tâche. Today stocké = mercredi.
// La conf de vue est volontairement différente (fusion et Voir autour coupés, niveau heure) : l'aperçu ne la suit pas.

const W = 'this_month this_week';

test.describe('Vue ligne — aperçu sans filtre créneau', () => {

    test.beforeEach(async () => {
        await resetFilterConf();
        await deleteE2ETasks();
    });

    test.afterEach(async () => {
        await deleteE2ETasks();
        await resetViewConf();
    });

    test('message par-dessus, aperçu figé déplié sans tâche, contrôles grisés', async ({ page }) => {
        await mockSnapToday(page, 'mercredi');
        await page.goto('');
        await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
        await waitForAppReady(page);
        const tMardi = uniqueTitle('apercu-mardi');
        await creerTache(page, tMardi);
        await setTaskSlotExpr(tMardi, 'mardi');
        await setViewConf({ view: 'line', levelMaxIncluded: 4, mergeToday: false, around: false, families: ['weekDays'] });
        await page.reload();
        await waitForAppReady(page);

        await expect(page.getByTestId('line-preview-message')).toContainText('Choisir un créneau à filtrer');
        const preview = page.getByTestId('line-preview');
        await expect(preview.getByTestId('around-crumb-this_month')).toBeVisible();
        await expect(preview.getByTestId(`around-crumb-${W}`)).toBeVisible();
        await expect(preview.getByTestId(`around-crumb-${W} today - 1`)).toContainText('today - 1/mardi');
        await expect(preview.getByTestId(`around-crumb-${W} today`)).toContainText('today/mercredi');
        await expect(preview.getByTestId(`around-crumb-${W} tomorrow`)).toContainText('tomorrow/jeudi');
        // Dépliés : la case de chaque parent et frère est affichée.
        await expect(preview.locator(`[data-slot-path="${W} today - 1"]`)).toBeVisible();
        await expect(preview.locator(`[data-slot-path="${W}"]`)).toBeVisible();
        // Sans tâche, même celles qui passent le filtre.
        await expect(preview.getByText(tMardi)).toHaveCount(0);
        await expect(preview.getByTestId('others-count')).toHaveText('0');

        await expect(page.getByLabel('slot-level-max-select')).toHaveAttribute('aria-disabled', 'true');
        await expect(page.getByLabel('slot-families-select')).toHaveAttribute('aria-disabled', 'true');
        await expect(page.getByLabel('merge-today-switch')).toBeDisabled();
        await expect(page.getByLabel('around-switch')).toBeDisabled();

        await page.screenshot({ path: 'test-results/14-apercu-sans-filtre.png', fullPage: true });
    });
});
