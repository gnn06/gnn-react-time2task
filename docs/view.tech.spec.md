a partir de la liste des taches complète,
le filtrage filtrage dans filter-engine.js.
ca utilise isSlotEqualOrInclude
ca prend un slotpath et retourne la liste des taches qui sont incluse dans ce slotpath

on construit l'ensemble des slots a afficher
pour un slot, on filtre les taches qui sont incluses dans ce slotpath
c'est findTaskBySlotExpr qui fait ca en utilisant isSlotEqualOrOnclude puis en retirant les taches qui vont s'afficher dans les sous slots.