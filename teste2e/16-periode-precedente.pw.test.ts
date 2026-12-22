import { test, expect, Page, Request } from '@playwright/test';
import moment from 'moment';
import { uniqueTitle, creerTache, getTaskRowIndex } from './helpers/tasks';
import { mockSnapToday } from './helpers/snapdates';
import { setTaskSlotExpr, deleteE2ETasks, resetViewConf, resetFilterConf, setFilterSlots, setViewConf } from './helpers/tasks-api';
import { waitForApiIdle, waitForAppReady } from './helpers/api';

// Période précédente (`today - 1`, `this_week - 1`, `this_month - 1`) : cf. docs/slot-model-spec.md (§ 3, § 8),
// docs/slot-view-spec.md, docs/line-view-spec.md, docs/drag-and-drop-spec.md. Today stocké = mercredi.
// Roulement : seule la fenêtre de « Démarrer Créneau » est vérifiée, puis annulée ; confirmer décalerait toutes les
// tâches du compte E2E, pas seulement celles du test.

const W = 'this_month this_week';

/** Tâches créées par l'UI, créneaux posés par API, puis filtre et conf de vue posés en base. */
async function preparer(page: Page, tasks: Array<[string, string]>, viewConf: Record<string, unknown> | null = null, filterSlots: string[] = []): Promise<void> {
    await mockSnapToday(page, 'mercredi');
    await page.goto('');
    await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
    await waitForAppReady(page);
    for (const [title, slotExpr] of tasks) {
        await creerTache(page, title);
        await setTaskSlotExpr(title, slotExpr);
    }
    await setFilterSlots(filterSlots);
    if (viewConf) await setViewConf(viewConf);
    await page.reload();
    await waitForAppReady(page);
}

const taskRows = (page: Page) => page.locator('tr').filter({ has: page.locator('input[placeholder="Titre"]') });
const slotWithTask = (page: Page, slotPath: string, title: string) =>
    page.locator(`[data-slot-path="${slotPath}"]`).filter({ hasText: title }).first();

test.describe('Période précédente', () => {

    test.beforeEach(async () => {
        await resetFilterConf();
        await deleteE2ETasks();
    });

    test.afterEach(async () => {
        await deleteE2ETasks();
        await resetViewConf();
        await resetFilterConf();
    });

    // --- Roulement : la fenêtre annonce les décalages (puis annulée) ---

    /** Ouvre « Démarrer Créneau », choisit le niveau, renvoie { titre: [avant, après] } des tâches annoncées. */
    async function decalagesAnnonces(page: Page, level: 'day' | 'week' | 'month', count = 1): Promise<Record<string, [string, string]>> {
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        await expect(dialog).toBeVisible();
        if (level !== 'day') {
            await dialog.getByRole('combobox').click({ force: true });
            await page.getByRole('option', { name: level, exact: true }).click();
        }
        // toujours saisi : le nombre proposé dépend de l'écart entre le today stocké (mercredi) et la date réelle
        await dialog.getByLabel('Nombre de crans').fill(String(count));
        const cells = await dialog.locator('.grid.grid-cols-3 > div').allTextContents();
        await dialog.getByRole('button', { name: 'Annuler' }).click();
        const result: Record<string, [string, string]> = {};
        for (let i = 0; i + 2 < cells.length; i += 3) result[cells[i]] = [cells[i + 1], cells[i + 2]];
        return result;
    }

    test('Démarrer Jour : today → today - 1, heure gardée ; today - 1 et every 2 today non annoncés', async ({ page }) => {
        const [tToday, tAprem, tVeille, tRepet] = ['roul-today', 'roul-aprem', 'roul-veille', 'roul-repet'].map(uniqueTitle);
        await preparer(page, [[tToday, 'today'], [tAprem, 'today aprem'], [tVeille, 'today - 1'], [tRepet, 'every 2 today']]);
        const annonces = await decalagesAnnonces(page, 'day');
        expect(annonces[tToday]).toEqual(['today', 'today - 1']);
        expect(annonces[tAprem]).toEqual(['today aprem', 'today - 1 aprem']);
        expect(annonces[tVeille]).toBeUndefined();
        expect(annonces[tRepet]?.[1] ?? '').not.toContain('- 1');
    });

    test('Démarrer Jour, 3 crans : tomorrow → today - 1, tomorrow + 3 → tomorrow ; today - 1 non annoncé', async ({ page }) => {
        const [tDemain, tLoin, tVeille] = ['crans-demain', 'crans-loin', 'crans-veille'].map(uniqueTitle);
        await preparer(page, [[tDemain, 'tomorrow'], [tLoin, 'tomorrow + 3'], [tVeille, 'today - 1']]);
        const annonces = await decalagesAnnonces(page, 'day', 3);
        expect(annonces[tDemain]).toEqual(['tomorrow', 'today - 1']);
        expect(annonces[tLoin]).toEqual(['tomorrow + 3', 'tomorrow']);
        expect(annonces[tVeille]).toBeUndefined();
    });

    test('N proposé : today stocké mercredi, date réelle le lundi suivant → 5 crans proposés', async ({ page }) => {
        const lundiSuivant = moment().startOf('isoWeek').add(7, 'days').hour(9).toDate();
        await page.clock.setFixedTime(lundiSuivant);
        await preparer(page, []);
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        await expect(dialog.getByLabel('Nombre de crans')).toHaveValue('5');
        await dialog.getByRole('button', { name: 'Annuler' }).click();
    });

    test('date cible et nombre de crans liés : today stocké mercredi, date cible vendredi → 2 ; 3 crans → samedi', async ({ page }) => {
        const mercredi = moment().startOf('isoWeek').add(2, 'days');
        await preparer(page, []);
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        await expect(dialog.getByLabel(/Dernier démarrage/)).toHaveValue(mercredi.format('YYYY-MM-DD'));
        await dialog.getByLabel(/Date cible/).fill(mercredi.clone().add(2, 'days').format('YYYY-MM-DD'));
        await expect(dialog.getByLabel('Nombre de crans')).toHaveValue('2');
        await dialog.getByLabel('Nombre de crans').fill('3');
        await expect(dialog.getByLabel(/Date cible/)).toHaveValue(mercredi.clone().add(3, 'days').format('YYYY-MM-DD'));
        await dialog.getByRole('button', { name: 'Annuler' }).click();
    });

    test('0 cran : date cible antérieure → 0, aucune tâche annoncée ; 0 saisi garde la date cible', async ({ page }) => {
        const mercredi = moment().startOf('isoWeek').add(2, 'days');
        const tDemain = uniqueTitle('zero-demain');
        await preparer(page, [[tDemain, 'tomorrow']]);
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        const lundi = mercredi.clone().subtract(2, 'days').format('YYYY-MM-DD');
        await dialog.getByLabel(/Date cible/).fill(lundi);
        await expect(dialog.getByLabel('Nombre de crans')).toHaveValue('0');
        await expect(dialog.getByLabel(/Date cible/)).toHaveValue(lundi);
        await expect(dialog).toContainText('Aucune tâche ne sera décalée');
        await expect(dialog).not.toContainText(tDemain);

        const vendredi = mercredi.clone().add(2, 'days').format('YYYY-MM-DD');
        await dialog.getByLabel(/Date cible/).fill(vendredi);
        await expect(dialog.getByLabel('Nombre de crans')).toHaveValue('2');
        await dialog.getByLabel('Nombre de crans').fill('0');
        await expect(dialog.getByLabel(/Date cible/)).toHaveValue(vendredi);
        await expect(dialog).not.toContainText(tDemain);
        await dialog.getByRole('button', { name: 'Annuler' }).click();
    });

    test('hauteur de la boîte stable quand N ou la date cible changent', async ({ page }) => {
        const mercredi = moment().startOf('isoWeek').add(2, 'days');
        await preparer(page, [[uniqueTitle('hauteur-demain'), 'tomorrow']]);
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        const paper = dialog.locator('.MuiDialog-paper');
        const heights: number[] = [];
        const steps: Array<() => Promise<void>> = [
            () => dialog.getByLabel('Nombre de crans').fill('1'),
            () => dialog.getByLabel('Nombre de crans').fill('0'),
            () => dialog.getByLabel('Nombre de crans').fill('5'),
            () => dialog.getByLabel(/Date cible/).fill(mercredi.clone().subtract(3, 'days').format('YYYY-MM-DD')),
            () => dialog.getByLabel(/Date cible/).fill(mercredi.clone().add(9, 'days').format('YYYY-MM-DD')),
        ];
        for (const step of steps) {
            await step();
            heights.push((await paper.boundingBox())!.height);
        }
        expect(new Set(heights).size).toBe(1);
        await dialog.getByRole('button', { name: 'Annuler' }).click();
    });

    /**
     * Intercepte les écritures de la validation (PATCH /tasks, POST /SnapDates) sans les envoyer à la base : la
     * validation peut être testée sans décaler les tâches du compte E2E.
     */
    async function interceptShiftWrites(page: Page): Promise<{ taskPatches: Request[]; snapPosts: Request[] }> {
        const writes = { taskPatches: [] as Request[], snapPosts: [] as Request[] };
        await page.route((url) => url.pathname.endsWith('/tasks'), (route) => {
            if (route.request().method() !== 'PATCH') return route.fallback();
            writes.taskPatches.push(route.request());
            return route.fulfill({ status: 204 });
        });
        await page.route((url) => url.pathname.endsWith('/SnapDates'), (route) => {
            if (route.request().method() !== 'POST') return route.fallback();
            writes.snapPosts.push(route.request());
            return route.fulfill({ status: 201 });
        });
        return writes;
    }

    test('validation, 2 crans : une écriture par tâche annoncée, snapDate = date cible', async ({ page }) => {
        const mercredi = moment().startOf('isoWeek').add(2, 'days');
        const tDemain = uniqueTitle('valid-demain');
        await preparer(page, [[tDemain, 'tomorrow']]);
        const writes = await interceptShiftWrites(page);
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        await expect(dialog.getByLabel(/Dernier démarrage/)).toHaveAttribute('readonly', '');
        await dialog.getByLabel('Nombre de crans').fill('2');
        const cible = mercredi.clone().add(2, 'days').format('YYYY-MM-DD');
        await expect(dialog.getByLabel(/Date cible/)).toHaveValue(cible);
        await expect(dialog.locator('.grid.grid-cols-3')).toContainText(tDemain);
        const annoncees = (await dialog.locator('.grid.grid-cols-3 > div').count()) / 3;
        await dialog.getByRole('button', { name: 'Confirmer' }).click();
        await expect.poll(() => writes.snapPosts.length).toBe(1);
        expect(writes.snapPosts[0].postDataJSON()).toMatchObject({ slotid: 'today', date: cible });
        await expect.poll(() => writes.taskPatches.length).toBe(annoncees);
    });

    test('validation, 0 cran : aucune tâche écrite, snapDate = date cible saisie (antérieure)', async ({ page }) => {
        const mercredi = moment().startOf('isoWeek').add(2, 'days');
        await preparer(page, [[uniqueTitle('valid-zero'), 'tomorrow']]);
        const writes = await interceptShiftWrites(page);
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        await expect(dialog).toContainText('0 : enregistre la date cible sans décaler les tâches');
        const lundi = mercredi.clone().subtract(2, 'days').format('YYYY-MM-DD');
        await dialog.getByLabel(/Date cible/).fill(lundi);
        await expect(dialog.getByLabel('Nombre de crans')).toHaveValue('0');
        await dialog.getByRole('button', { name: 'Confirmer' }).click();
        await expect.poll(() => writes.snapPosts.length).toBe(1);
        expect(writes.snapPosts[0].postDataJSON()).toMatchObject({ slotid: 'today', date: lundi });
        expect(writes.taskPatches).toHaveLength(0);
    });

    test('sans snapDate : date cible non modifiable', async ({ page }) => {
        await page.route((url) => url.pathname.endsWith('/SnapDates'), (route) => route.request().method() === 'GET'
            ? route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
            : route.fallback());
        await page.goto('');
        await waitForAppReady(page);
        await page.getByRole('button', { name: /Démarrer Créneau/i }).click();
        const dialog = page.getByTestId('confirm-dialog');
        await expect(dialog.getByLabel(/Date cible/)).toBeDisabled();
        await dialog.getByRole('button', { name: 'Annuler' }).click();
    });

    test('Démarrer Semaine : this_week → this_week - 1, jour gardé ; this_week - 1 et every 1 this_week non annoncés', async ({ page }) => {
        const [tSem, tMardi, tPrec, tNext, tRepet] = ['roul-sem', 'roul-mardi', 'roul-prec', 'roul-next', 'roul-repet'].map(uniqueTitle);
        await preparer(page, [[tSem, 'this_week'], [tMardi, 'this_week mardi'], [tPrec, 'this_week - 1'], [tNext, 'next_week'], [tRepet, 'every 1 this_week']]);
        const annonces = await decalagesAnnonces(page, 'week');
        expect(annonces[tSem]).toEqual(['this_week', 'this_week - 1']);
        expect(annonces[tMardi]).toEqual(['this_week mardi', 'this_week - 1 mardi']);
        expect(annonces[tNext]).toEqual(['next_week', 'this_week']);
        expect(annonces[tPrec]).toBeUndefined();
        expect(annonces[tRepet]?.[1] ?? '').not.toContain('- 1');
    });

    test('Démarrer Mois : this_month → this_month - 1, suite gardée ; this_month - 1 non annoncé', async ({ page }) => {
        const [tMois, tMardi, tPrec, tNext] = ['roul-mois', 'roul-mardi', 'roul-prec', 'roul-next'].map(uniqueTitle);
        await preparer(page, [[tMois, 'this_month'], [tMardi, 'this_month this_week mardi'], [tPrec, 'this_month - 1'], [tNext, 'next_month']]);
        const annonces = await decalagesAnnonces(page, 'month');
        expect(annonces[tMois]).toEqual(['this_month', 'this_month - 1']);
        expect(annonces[tMardi]).toEqual(['this_month this_week mardi', 'this_month - 1 this_week mardi']);
        expect(annonces[tNext]).toEqual(['next_month', 'this_month']);
        expect(annonces[tPrec]).toBeUndefined();
    });

    // --- Cases de la période précédente dans les vues ---

    test('today - 1 sans fusion : colonne de la veille en vue ligne et en arbre, Past en liste', async ({ page }) => {
        const tVeille = uniqueTitle('case-veille');
        const conf = { levelMaxIncluded: 3, mergeToday: false, around: false, families: ['weekDays', 'rollingDays'] };
        await preparer(page, [[tVeille, 'today - 1']], { ...conf, view: 'line' }, [W]);
        await expect(slotWithTask(page, `${W} today - 1`, tVeille)).toBeVisible();

        await setViewConf({ ...conf, view: 'tree', levelMaxIncluded: null });
        await setFilterSlots([]);
        await page.reload();
        await waitForAppReady(page);
        await expect(page.getByTestId('tcell-rolling-jour-mardi')).toContainText(tVeille);

        await setViewConf({ ...conf, view: 'list', levelMaxIncluded: null });
        await page.reload();
        await waitForAppReady(page);
        await expect(page.getByTestId('lcell-rolling-jour-past')).toContainText(tVeille);
    });

    test('this_week - 1 et this_month - 1 : avant leur ancre en arbre, Past en liste', async ({ page }) => {
        const [tSem, tMois] = ['case-sem', 'case-mois'].map(uniqueTitle);
        const conf = { levelMaxIncluded: null, mergeToday: true, around: false, families: ['weekDays', 'rollingDays'] };
        await preparer(page, [[tSem, 'this_week - 1'], [tMois, 'this_month - 1']], { ...conf, view: 'tree' });
        const paths = await page.locator('[data-slot-path]').evaluateAll(els => els.map(el => el.getAttribute('data-slot-path')));
        expect(paths.indexOf('this_month - 1')).toBeGreaterThanOrEqual(0);
        expect(paths.indexOf('this_month - 1')).toBeLessThan(paths.indexOf('this_month'));
        expect(paths.indexOf(`${W} - 1`)).toBeGreaterThanOrEqual(0);
        expect(paths.indexOf(`${W} - 1`)).toBeLessThan(paths.indexOf(W));
        await expect(slotWithTask(page, `${W} - 1`, tSem)).toBeVisible();

        await setViewConf({ ...conf, view: 'list' });
        await page.reload();
        await waitForAppReady(page);
        await expect(page.getByTestId('lcell-gen-2-past')).toContainText(tSem);
        await expect(page.getByTestId('lcell-gen-1-past')).toContainText(tMois);
    });

    // --- Dépôt d'une tâche de la période précédente ---

    test('dépôt d\'une tâche today - 1 sur next_week : next_week s\'ajoute, today - 1 est gardé', async ({ page }) => {
        const tVeille = uniqueTitle('depot-veille');
        // fenêtre haute : la case next_week, en bas du panneau, et la poignée de la table doivent être visibles ensemble
        await page.setViewportSize({ width: 1280, height: 1600 });
        await preparer(page, [[tVeille, 'today - 1']], { view: 'tree', levelMaxIncluded: null, mergeToday: false, around: false, families: ['weekDays', 'rollingDays'] });
        const row = taskRows(page).nth(await getTaskRowIndex(page, tVeille));
        const handle = await row.locator('td').first().locator('svg').boundingBox();
        expect(handle).not.toBeNull();
        await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2);
        await page.mouse.down();
        await page.mouse.move(handle!.x + 5, handle!.y + 5, { steps: 3 });
        // Cible sur toute la largeur (next_week) : le dépôt retient la case qui recouvre le plus la ligne glissée, large,
        // pas celle sous le pointeur ; une case jour serait ambiguë avec sa voisine. La mise en page bouge pendant le
        // glisser (bandeau « Déposer une tâche ici ! ») : la case est mesurée à nouveau, le pointeur recentré.
        const cible = page.locator('[data-slot-path="this_month next_week"]').first();
        for (let i = 0; i < 3; i++) {
            const target = await cible.boundingBox();
            expect(target).not.toBeNull();
            await page.mouse.move(target!.x + target!.width / 2, target!.y + target!.height / 2, { steps: 5 });
        }
        await page.mouse.up();
        await waitForApiIdle(page);

        await expect(slotWithTask(page, 'this_month next_week', tVeille)).toBeVisible();
        await expect(page.getByTestId('tcell-rolling-jour-mardi')).toContainText(tVeille);
    });

    // --- Sélecteur de créneau d'une tâche de la période précédente ---

    async function ouvrirSelecteur(page: Page, title: string) {
        await taskRows(page).nth(await getTaskRowIndex(page, title)).getByRole('button', { name: 'Choix créneau' }).click();
        const dialog = page.getByRole('dialog');
        await expect(dialog).toBeVisible();
        return dialog;
    }

    /** Clique la flèche « décaler vers l'avant » d'une carte du sélecteur (boutons visibles au survol). */
    async function decalerVersAvant(dialog: ReturnType<Page['getByRole']>, slotPath: string): Promise<void> {
        const card = dialog.locator(`[data-slot-path="${slotPath}"]`);
        await card.hover();
        // boutons de la carte : précédent, suivant, …
        await card.locator('xpath=./div[contains(@class, "invisible")]//button').nth(1).click();
    }

    test('sélecteur, tâche today - 1 : case cochée à gauche de today ; flèche avant → today', async ({ page }) => {
        const tVeille = uniqueTitle('selecteur-veille');
        await preparer(page, [[tVeille, 'today - 1']]);
        const dialog = await ouvrirSelecteur(page, tVeille);
        const veille = dialog.locator(`[data-slot-path="${W} today - 1"]`);
        await expect(veille).toHaveClass(/bg-blue-400/);
        const days = await dialog.locator('[data-slot-path]').evaluateAll(els => els.map(el => el.getAttribute('data-slot-path')));
        expect(days.indexOf(`${W} today - 1`)).toBeLessThan(days.indexOf(`${W} today`));

        await decalerVersAvant(dialog, `${W} today - 1`);
        await expect(dialog.locator(`[data-slot-path="${W} today"]`)).toHaveClass(/bg-blue-400/);
        await expect(veille).toHaveCount(0);
    });

    test('sélecteur, tâche this_week - 1 : case cochée avant this_week ; flèche avant → this_week', async ({ page }) => {
        const tSem = uniqueTitle('selecteur-sem');
        await preparer(page, [[tSem, 'this_week - 1']]);
        const dialog = await ouvrirSelecteur(page, tSem);
        const semaine = dialog.locator(`[data-slot-path="${W} - 1"]`);
        await expect(semaine).toHaveClass(/bg-blue-400/);
        const weeks = await dialog.locator('[data-slot-path]').evaluateAll(els => els.map(el => el.getAttribute('data-slot-path')));
        expect(weeks.indexOf(`${W} - 1`)).toBeLessThan(weeks.indexOf(W));

        await decalerVersAvant(dialog, `${W} - 1`);
        await expect(dialog.locator(`[data-slot-path="${W}"]`)).toHaveClass(/bg-blue-400/);
        await expect(semaine).toHaveCount(0);
    });
});
