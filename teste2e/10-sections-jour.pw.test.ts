import { test, expect, Page } from '@playwright/test';
import { uniqueTitle, creerTache, getTaskRowIndex, setInlineStatus, affecterCreneau, filtrerParStatut, filtrerParSlots } from './helpers/tasks';
import { mockSnapToday } from './helpers/snapdates';
import { setTaskSlotExpr, deleteE2ETasks, resetViewConf, resetFilterConf } from './helpers/tasks-api';
import { waitForAppReady } from './helpers/api';

// Sections jour rollingDays / weekDays des deux vues. Chaque test fixe le `today` STOCKÉ en
// mockant GET /SnapDates (RLS interdit l'écriture) AVANT le chargement de la page. Slots ciblés
// par data-slot-path ; cellules par data-testid lcell-<row>-<col> (liste) / tcell-<row>-<col>
// (arbre). Hypothèse : le compte E2E ne porte pas de tâche non-E2E sur les weekdays testés.
// Fusion today (cas nominal, activée par défaut) : today stocké un mercredi → today ≡ mercredi,
// tomorrow ≡ jeudi ; une seule case par jour, intitulée « today/mercredi ». La liste garde la case
// today, l'arbre la case mercredi. Un scénario dédié couvre la fusion désactivée.

const WD = (day: string) => `this_month this_week ${day}`;

async function ouvrirApp(page: Page, weekday: string): Promise<void> {
    await mockSnapToday(page, weekday);
    await page.goto('');
    await expect(page.getByRole('button', { name: 'login' })).not.toBeVisible();
    await waitForAppReady(page);
}

async function ouvrirVue(page: Page, mode: 'List' | 'Tree'): Promise<void> {
    await page.getByRole('combobox', { name: 'slot-view-select' }).click();
    await page.getByRole('option', { name: mode }).click();
}

async function setNiveauMax(page: Page, label: 'Month' | 'Week' | 'Day' | 'Hour'): Promise<void> {
    await page.getByRole('combobox', { name: 'slot-level-max-select' }).click();
    await page.getByRole('option', { name: label }).click();
}

test.describe('Sections jour rollingDays / weekDays', () => {

    // les filtres posés dans l'UI sont persistés : repartir sans filtre. Les tâches E2E laissées par
    // d'autres fichiers (ex. 07-gestion-creneaux, sur mardi) occuperaient les weekdays testés : on les
    // supprime aussi avant chaque test, pas seulement après.
    test.beforeEach(async () => {
        await resetFilterConf();
        await deleteE2ETasks();
    });

    // Isolation : les tâches créées polluent l'occupation des slots des tests suivants ;
    // le niveau max / la vue changés dans l'UI persistent → restaurer la conf par défaut.
    test.afterEach(async () => {
        await deleteE2ETasks();
        await resetViewConf();
    });

    // Crée une tâche (UI) et lui affecte un créneau via API (fiable pour les ancres
    // today/tomorrow et les créneaux mixtes que le picker ne compose pas sûrement).
    async function tacheAvecCreneau(page: Page, title: string, slotExpr: string): Promise<void> {
        await creerTache(page, title);
        await setTaskSlotExpr(title, slotExpr);
    }

    // --- Vue LISTE ---

    test('liste, today mercredi — une seule case par jour fusionné', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        await ouvrirVue(page, 'List');

        await expect(page.getByTestId('lcell-rolling-jour-present').locator('[data-slot-path="today"]')).toContainText('today/mercredi');
        await expect(page.getByTestId('lcell-rolling-jour-future').locator('[data-slot-path="tomorrow"]')).toContainText('tomorrow/jeudi');
        // mercredi/jeudi fusionnés avec today/tomorrow, aucun autre weekday porteur de tâche → pas de ligne weekDays
        await expect(page.getByTestId('row-weekdays-jour')).toHaveCount(0);
    });

    test('liste, weekDays — seuls les jours Past/Future porteurs de tâche s\'affichent', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const tLundi    = uniqueTitle('wd-lundi');
        const tVendredi = uniqueTitle('wd-vendredi');
        await creerTache(page, tLundi);
        await affecterCreneau(page, tLundi, WD('lundi'));
        await creerTache(page, tVendredi);
        await affecterCreneau(page, tVendredi, WD('vendredi'));
        await ouvrirVue(page, 'List');

        // lundi en Past, vendredi en Future
        await expect(page.getByTestId('lcell-weekdays-jour-past').locator(`[data-slot-path="${WD('lundi')}"]`)).toContainText(tLundi);
        await expect(page.getByTestId('lcell-weekdays-jour-future').locator(`[data-slot-path="${WD('vendredi')}"]`)).toContainText(tVendredi);
        // mardi (Past) fusionné avec la veille today - 1 → absent ; jeudi (Future) fusionné avec tomorrow → absent
        await expect(page.getByTestId('lcell-weekdays-jour-past').locator(`[data-slot-path="${WD('mardi')}"]`)).toHaveCount(0);
        await expect(page.getByTestId('lcell-weekdays-jour-future').locator(`[data-slot-path="${WD('jeudi')}"]`)).toHaveCount(0);
    });

    test('liste, week-end — la ligne weekDays est omise, rollingDays reste', async ({ page }) => {
        await ouvrirApp(page, 'samedi');
        await ouvrirVue(page, 'List');

        await expect(page.getByTestId('row-rolling-jour')).toBeVisible();
        await expect(page.getByTestId('row-weekdays-jour')).toHaveCount(0);
    });

    test('liste, ligne heure — une tâche sur today matin s\'affiche au niveau heure', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const tache = uniqueTitle('hour-today-matin');
        await tacheAvecCreneau(page, tache, 'today matin');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'List');

        // La ligne heure rollingDays est affichée et porte la tâche (dans l'une de ses cellules ;
        // la colonne exacte matin→Past/Present dépend de l'heure système, non asserté).
        await expect(page.getByTestId('row-rolling-heure')).toBeVisible();
        await expect(page.locator('[data-testid^="lcell-rolling-heure-"]').filter({ hasText: tache })).toHaveCount(1);
        // Placée au slot le plus précis : pas de doublon dans la case jour de today.
        await expect(page.getByTestId('lcell-rolling-jour-present')).not.toContainText(tache);
    });

    // --- Vue ARBRE ---

    test('arbre, today mercredi — today et tomorrow rejoignent la case de leur weekday', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const tToday    = uniqueTitle('rd-today');
        const tTomorrow = uniqueTitle('rd-tomorrow');
        await tacheAvecCreneau(page, tToday, 'today');
        await tacheAvecCreneau(page, tTomorrow, 'tomorrow');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'Tree');

        const mercredi = page.getByTestId('tcell-weekdays-jour-mercredi');
        const jeudi    = page.getByTestId('tcell-weekdays-jour-jeudi');
        await expect(mercredi).toContainText(tToday);
        await expect(mercredi).toContainText('today/mercredi');
        await expect(jeudi).toContainText(tTomorrow);
        await expect(jeudi).toContainText('tomorrow/jeudi');
        // today/tomorrow couverts par la fusion : pas de ligne rollingDays
        await expect(page.locator('[data-testid^="tcell-rolling-jour-"]')).toHaveCount(0);
    });

    test('arbre, tâche mixte (jours différents) — dans la case de chacun de ses jours', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const tMixte = uniqueTitle('mixte-jeudi');
        await tacheAvecCreneau(page, tMixte, 'today jeudi');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'Tree');

        // today ≡ mercredi : la tâche est dans les cases mercredi et jeudi de la ligne weekDays
        await expect(page.getByTestId('tcell-weekdays-jour-mercredi')).toContainText(tMixte);
        await expect(page.getByTestId('tcell-weekdays-jour-jeudi')).toContainText(tMixte);
    });

    test('arbre, tâche mixte sur le même jour réel — une seule occurrence', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const tMixte = uniqueTitle('mixte-mercredi');
        await tacheAvecCreneau(page, tMixte, 'today mercredi');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'Tree');

        // today ≡ mercredi : une seule case porte la tâche, celle de mercredi
        await expect(page.getByTestId('tcell-weekdays-jour-mercredi')).toContainText(tMixte);
        await expect(page.locator('[data-slot-path]').filter({ hasText: tMixte })).toHaveCount(1);
    });

    test('arbre, week-end — today et tomorrow empilés dans la colonne overflow (pas de fusion)', async ({ page }) => {
        await ouvrirApp(page, 'samedi');
        const tToday    = uniqueTitle('of-today');
        const tTomorrow = uniqueTitle('of-tomorrow');
        await tacheAvecCreneau(page, tToday, 'today');
        await tacheAvecCreneau(page, tTomorrow, 'tomorrow');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'Tree');

        // samedi/dimanche hors colonnes weekday → today et tomorrow dans la colonne overflow
        const overflow = page.getByTestId('tcell-rolling-jour-overflow');
        await expect(overflow).toContainText(tToday);
        await expect(overflow).toContainText(tTomorrow);
    });

    // --- Vérité unique : le filtre pilote AUSSI la vue (SlotPanel ≡ TaskPanel) ---

    for (const vue of ['List', 'Tree'] as const) {
        test(`${vue.toLowerCase()}, vérité unique — le filtre statut masque la tâche dans la vue`, async ({ page }) => {
            await ouvrirApp(page, 'mercredi');
            // lundi et non mardi, vendredi et non jeudi : avec la fusion today (today = mercredi), mardi rejoint la veille
            // (today - 1) et jeudi rejoint tomorrow en liste
            const tLundi = uniqueTitle('vu-lundi'); // passera "en cours"
            const tVendredi = uniqueTitle('vu-vendredi'); // reste "A faire"
            await creerTache(page, tLundi);
            await affecterCreneau(page, tLundi, WD('lundi'));
            await setInlineStatus(page, tLundi, 'en cours');
            await creerTache(page, tVendredi);
            await affecterCreneau(page, tVendredi, WD('vendredi'));
            await ouvrirVue(page, vue);

            // Avant filtre : les deux tâches sont visibles dans la vue
            await expect(page.locator(`[data-slot-path="${WD('lundi')}"]`)).toContainText(tLundi);
            await expect(page.locator(`[data-slot-path="${WD('vendredi')}"]`)).toContainText(tVendredi);

            await filtrerParStatut(page, 'en cours');

            // Après filtre : lundi reste (vue + liste des tâches), vendredi disparaît des deux
            await expect(page.locator(`[data-slot-path="${WD('lundi')}"]`)).toContainText(tLundi);
            await expect(page.getByText(tVendredi)).toHaveCount(0);
            expect(await getTaskRowIndex(page, tLundi)).toBeGreaterThanOrEqual(0);
            expect(await getTaskRowIndex(page, tVendredi)).toBe(-1);
        });
    }

    // --- Filtrage par slot : fusion today (today et son weekday comparés comme un même slot) ---

    // Trois tâches : today, mercredi (= today stocké) et jeudi (témoin hors filtre).
    async function tachesTodayMercrediJeudi(page: Page) {
        const t = { today: uniqueTitle('slotf-today'), mercredi: uniqueTitle('slotf-mercredi'), jeudi: uniqueTitle('slotf-jeudi') };
        await tacheAvecCreneau(page, t.today, 'today');
        await tacheAvecCreneau(page, t.mercredi, WD('mercredi'));
        await tacheAvecCreneau(page, t.jeudi, WD('jeudi'));
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'Tree');
        return t;
    }

    async function expectTodayEtMercrediSeuls(page: Page, t: { today: string, mercredi: string, jeudi: string }) {
        // today et mercredi visibles (vue + task-list), jeudi absent des deux
        await expect(page.getByText(t.today)).toBeVisible();
        await expect(page.getByText(t.mercredi)).toBeVisible();
        await expect(page.getByText(t.jeudi)).toHaveCount(0);
        expect(await getTaskRowIndex(page, t.today)).toBeGreaterThanOrEqual(0);
        expect(await getTaskRowIndex(page, t.mercredi)).toBeGreaterThanOrEqual(0);
        expect(await getTaskRowIndex(page, t.jeudi)).toBe(-1);
    }

    test('fusion today — filtrer today montre aussi les tâches de son weekday (mercredi)', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const t = await tachesTodayMercrediJeudi(page);

        await filtrerParSlots(page, ['today']);

        await expectTodayEtMercrediSeuls(page, t);
    });

    test('deux créneaux filtrés (Ctrl+clic) — today puis tomorrow montrent aujourd\'hui et demain (review de fin de journée)', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const t = await tachesTodayMercrediJeudi(page);

        await filtrerParSlots(page, ['today', 'tomorrow'], { multi: true });

        // deux puces de filtre ; today/mercredi et tomorrow/jeudi sont tous visibles (vue + task-list)
        const bouton = page.getByRole('button', { name: 'filtre-créneau' });
        await expect(bouton.locator('.MuiChip-root')).toHaveCount(2);
        for (const titre of [t.today, t.mercredi, t.jeudi]) {
            await expect(page.getByText(titre)).toBeVisible();
            expect(await getTaskRowIndex(page, titre)).toBeGreaterThanOrEqual(0);
        }
    });

    test('clic simple sans Ctrl — un seul créneau filtré, le dernier choisi remplace le précédent', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const t = await tachesTodayMercrediJeudi(page);

        await filtrerParSlots(page, ['today', 'tomorrow']);

        const bouton = page.getByRole('button', { name: 'filtre-créneau' });
        await expect(bouton.locator('.MuiChip-root')).toHaveCount(1);
        await expect(bouton).toContainText('tomorrow');
        await expect(page.getByText(t.jeudi)).toBeVisible();
        await expect(page.getByText(t.today)).toHaveCount(0);
    });

    test('troisième créneau filtré — le plus ancien est remplacé', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const t = await tachesTodayMercrediJeudi(page);

        // sous fusion, le sélecteur ne propose plus mercredi (fusionné avec today) : on part de vendredi
        await filtrerParSlots(page, [WD('vendredi'), 'tomorrow', 'today'], { multi: true });

        // deux puces : vendredi (le plus ancien) a été remplacé, today et tomorrow restent
        const bouton = page.getByRole('button', { name: 'filtre-créneau' });
        await expect(bouton.locator('.MuiChip-root')).toHaveCount(2);
        await expect(bouton).not.toContainText('vendredi');
        await expect(page.getByText(t.today)).toBeVisible();
        await expect(page.getByText(t.jeudi)).toBeVisible();
    });

    test('créneau rechoisi — il est retiré du filtre, l\'autre est conservé', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const t = await tachesTodayMercrediJeudi(page);

        await filtrerParSlots(page, ['today', 'tomorrow', 'today'], { multi: true });

        const bouton = page.getByRole('button', { name: 'filtre-créneau' });
        await expect(bouton.locator('.MuiChip-root')).toHaveCount(1);
        await expect(bouton).toContainText('tomorrow');
        await expect(page.getByText(t.jeudi)).toBeVisible();
        await expect(page.getByText(t.today)).toHaveCount(0);
    });

    test('sélecteur du filtre sous fusion — today/mercredi proposé une seule fois', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        await page.getByRole('button', { name: 'filtre-créneau' }).click();
        const popper = page.getByTestId('slot-picker-popper');
        await expect(popper).toBeVisible();

        await expect(popper.locator('[data-slot-path="today"]')).toContainText('today/mercredi');
        await expect(popper.locator('[data-slot-path="tomorrow"]')).toContainText('tomorrow/jeudi');
        await expect(popper.locator(`[data-slot-path="${WD('mercredi')}"]`)).toHaveCount(0);
        await expect(popper.locator(`[data-slot-path="${WD('jeudi')}"]`)).toHaveCount(0);
        await expect(popper.locator(`[data-slot-path="${WD('mardi')}"]`)).toHaveCount(1);
    });

    // --- Filtre créneau : une tâche multiple n'apparaît qu'au créneau filtré ---

    test('arbre, filtre créneau — une tâche multiple n\'apparaît plus qu\'une fois, au créneau filtré', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const titre = uniqueTitle('multi-filtre');
        await tacheAvecCreneau(page, titre, 'this_week mardi jeudi');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'Tree');

        // Sans filtre : la tâche apparaît à chacun de ses deux slots, sans icône « aussi sur »
        await expect(page.getByText(titre)).toHaveCount(2);
        await expect(page.getByTestId('other-slots-icon')).toHaveCount(0);

        await filtrerParSlots(page, [WD('mardi')]);

        // Avec le filtre mardi : une seule carte, sur mardi, qui signale son autre créneau
        await expect(page.getByText(titre)).toHaveCount(1);
        await expect(page.locator(`[data-slot-path="${WD('mardi')}"]`).getByText(titre)).toBeVisible();
        await expect(page.locator(`[data-slot-path="${WD('jeudi')}"]`).getByText(titre)).toHaveCount(0);
        await expect(page.getByTestId('other-slots-icon')).toHaveAccessibleName(`aussi sur : ${WD('jeudi')}`);

        // La tâche reste visible dans la liste des tâches (le filtre décide seul de sa présence)
        expect(await getTaskRowIndex(page, titre)).toBeGreaterThanOrEqual(0);
    });

    // --- Fusion today désactivée : retour aux familles séparées (scénario léger) ---

    test('fusion désactivée — today et mercredi retrouvent chacun leur case', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const tToday    = uniqueTitle('nf-today');
        const tMercredi = uniqueTitle('nf-mercredi');
        await tacheAvecCreneau(page, tToday, 'today');
        await tacheAvecCreneau(page, tMercredi, 'this_week mercredi');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'List');

        const interrupteur = page.getByLabel('merge-today-switch');
        await expect(interrupteur).toBeChecked();
        await interrupteur.click();
        await expect(interrupteur).not.toBeChecked();

        // Liste : mercredi revient au Present de weekDays ; today ne garde que sa tâche, sous son seul titre
        await expect(page.getByTestId('lcell-weekdays-jour-present').locator(`[data-slot-path="${WD('mercredi')}"]`)).toContainText(tMercredi);
        const today = page.getByTestId('lcell-rolling-jour-present').locator('[data-slot-path="today"]');
        await expect(today).toContainText(tToday);
        await expect(today).not.toContainText(tMercredi);
        await expect(today).not.toContainText('today/mercredi');

        // Arbre : la ligne rollingDays réapparaît, today sous la colonne mercredi
        await ouvrirVue(page, 'Tree');
        await expect(page.getByTestId('tcell-rolling-jour-mercredi')).toContainText(tToday);

        // Le réglage est persisté
        await page.reload();
        await waitForAppReady(page);
        await expect(page.getByLabel('merge-today-switch')).not.toBeChecked();
    });

    // --- Repli : une semaine repliée garde ses tâches, sans case jour (le repli l'emporte sur l'injection) ---

    test('arbre, repli — une semaine repliée garde ses tâches ; la déplier les répartit dans ses jours', async ({ page }) => {
        await ouvrirApp(page, 'mercredi');
        const t1 = uniqueTitle('repli-mardi');
        const t2 = uniqueTitle('repli-jeudi');
        await tacheAvecCreneau(page, t1, 'next_week mardi');
        await tacheAvecCreneau(page, t2, 'next_week jeudi');
        await page.reload();
        await waitForAppReady(page);
        await ouvrirVue(page, 'Tree');

        // next_week est repliée par défaut : les deux tâches sont dans sa case, aucune case jour en dessous
        const nextWeek = page.locator('[data-slot-path="this_month next_week"]');
        await expect(nextWeek).toContainText(t1);
        await expect(nextWeek).toContainText(t2);
        await expect(page.locator('[data-slot-path="this_month next_week mardi"]')).toHaveCount(0);

        // Déplier : chaque tâche rejoint son jour
        await nextWeek.getByRole('button', { name: 'expand' }).click();
        await expect(page.locator('[data-slot-path="this_month next_week mardi"]')).toContainText(t1);
        await expect(page.locator('[data-slot-path="this_month next_week jeudi"]')).toContainText(t2);
        await expect(nextWeek).not.toContainText(t1);

        // Replier : les jours disparaissent, les tâches reviennent dans la semaine
        await nextWeek.getByRole('button', { name: 'collapse' }).click();
        await expect(page.locator('[data-slot-path="this_month next_week mardi"]')).toHaveCount(0);
        await expect(nextWeek).toContainText(t1);
        await expect(nextWeek).toContainText(t2);
    });

    // --- Bubbling : réduire le niveau max fait remonter la tâche (elle reste visible) ---

    for (const vue of ['List', 'Tree'] as const) {
        test(`${vue.toLowerCase()}, bubbling — réduire le niveau max fait remonter la tâche`, async ({ page }) => {
            await ouvrirApp(page, 'mercredi');
            // lundi et non mardi : avec la fusion today (today = mercredi), mardi rejoint la veille (today - 1) en liste
            const tache = uniqueTitle('bubble-lundi');
            await creerTache(page, tache);
            await affecterCreneau(page, tache, WD('lundi'));
            await ouvrirVue(page, vue);

            // Niveau jour : la tâche est dans la cellule lundi, pas encore sous this_week
            await expect(page.locator(`[data-slot-path="${WD('lundi')}"]`)).toContainText(tache);
            await expect(page.locator('[data-slot-path="this_month this_week"]')).not.toContainText(tache);

            // Niveau semaine : la ligne jour disparaît, la tâche remonte sous this_week (reste visible)
            await setNiveauMax(page, 'Week');

            await expect(page.locator(`[data-slot-path="${WD('lundi')}"]`)).toHaveCount(0);
            await expect(page.locator('[data-slot-path="this_month this_week"]')).toContainText(tache);
        });
    }
});
