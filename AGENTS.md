# Synker.MudMotion

Le playbook local compare les mêmes contrôles MudBlazor avec et sans effets. Chaque exemple propose une interaction observable et utilise des données fictives.

## Avant de modifier le dépôt

- Commencer la session par le nom du dépôt et le sujet. Vérifier les skills applicables. Pour l’interface, utiliser `antislop` en mode `during`.
- Préserver les changements locaux.

## Ajouter ou modifier un composant

1. Vérifier les API de la version installée de MudBlazor. Utiliser les paramètres publics (`Class`, `PopoverClass`) et préserver le DOM accessible et les comportements natifs.
2. Décrire en anglais le besoin et le déclencheur avec `@attribute [MotionCatalog("need", "trigger", Section = "...")]`. Documenter chaque paramètre public avec `/// <summary>…</summary>`.
3. Ajouter ou actualiser l’exemple éditable dans Interactions, les paramètres dans `README.md` et les tests Playwright. Pour un nouveau composant, compléter le tableau ci-dessous dans le même changement.
4. Actualiser le catalogue et vérifier l’interaction.

## Générer et vérifier le catalogue

Le playbook génère `/llms.txt` et `/components.json` à partir des mêmes métadonnées. `ComponentCatalog.cs` définit le rendu de `llms.txt` dans `ToLlmsText`. Corriger les sources puis relancer le playbook. Aucun fichier `llms.txt` à versionner.

Après une modification du catalogue, recompiler et démarrer le playbook. Depuis la racine, dans un autre terminal PowerShell, régénérer le JSON livré avec le paquet NuGet puis vérifier les deux formats.

```powershell
$env:CATALOG_WRITE = '1'
try { node tests/playbook.cjs } finally { Remove-Item Env:CATALOG_WRITE }
node tests/playbook.cjs
```

Inclure `src/Synker.MudMotion/components.json` dans le changement. Sans `CATALOG_WRITE`, `tests/catalog.cjs` compare le JSON versionné au JSON servi. Dans les deux modes, il vérifie l’en-tête de `/llms.txt` et la présence de chaque composant.

## Effets et validation

- Déclencher le mouvement sur un geste ou un changement d’état réel. Privilégier CSS et Razor. Réserver JavaScript aux interactions qui le nécessitent. Justifier toute dépendance et conserver ses licences et attributions.
- Utiliser les variables du thème MudBlazor pour les couleurs, la typographie et les rayons. Prévoir une surface opaque si le flou est indisponible ou la transparence réduite.
- Respecter `prefers-reduced-motion` avec un retour statique ou un fondu court. Garder les messages d’état visibles et accessibles.
- Pour chaque changement d’interface, compiler le playbook et lancer `node tests/playbook.cjs`. Vérifier la copie, les thèmes clair et sombre, le mouvement réduit, le clavier, le toucher, la souris, les actions répétées et le retour du focus après fermeture.

| Composant | Geste ou état à vérifier | Résultat attendu |
| --- | --- | --- |
| `MotionMascot` | Passer de `Working` à `Error`, relancer puis choisir `Success`. Modifier `Shape`, `Texture`, `Color` et `Size`. | Rendu peluche sur Canvas, yeux souriants en cas de succès, état lisible sans mouvement et code copié conforme à l’aperçu unique. |
| `MotionScope` | Basculer sur « Contrôles natifs » (`Effects="false"`). | `data-motion-effects="off"`, durées `--mt-*` à `0s` et case sans rebond. |
| `motion-surfaces` | Cocher `MudCheckBox` avec Espace, changer `MudRadio`, noter avec `MudRating`, presser `MudSlider`, vider puis quitter un `MudTextField` requis. | Retour visuel sur la sélection, la pression ou l’erreur de validation. |
| `MotionTagInput` | Dans « Saisie de tags », ajouter un tag avec Entrée, la virgule, une suggestion ou le bouton +. Tester un doublon et la limite, puis retirer une puce au clavier et au toucher. | Une puce par tag. Les suggestions excluent les tags choisis. Le retrait rend le focus au champ et rétablit la suggestion. |
| `MotionCombobox` | Ouvrir « Projet Azure DevOps », taper `celeste` puis `bor`, choisir au clavier (flèches, Début, Fin, Entrée) et passer à « Dépôt » avec Tab pendant le chargement. Taper `zzz`, Échap deux fois, puis un nom libre. | Liste filtrée sans tenir compte des accents, partie trouvée surlignée, nombre de résultats annoncé. Le focus reste dans « Dépôt » quand ses `Items` arrivent. Échap ferme puis vide. Saisie libre conservée. Ni décalage ni translation avec le mouvement réduit ou `Effects="false"`. |
| `MotionMagneticSlider` | « Curseur magnétique » : glisser puis relâcher entre deux crans, cliquer sur la piste, puis flèches, Début et Fin. | Le curseur rejoint le cran le plus proche avec un léger rebond, sans sortir de la piste. La piste s’assombrit vers le dernier cran. Avec le mouvement réduit, il passe d’un cran à l’autre sans glisser. |
| `MotionReveal` | Quitter la zone puis revenir avec `Once="false"`. Tester `StaggerMs` et le mouvement réduit. | Entrée décalée des enfants, contenu immédiatement lisible sans mouvement. |
| `MotionLineChart`, `MotionAreaChart`, `MotionBarChart` | Passer de la courbe aux barres, changer de semaine et survoler une valeur. Tester aussi les flèches et Échap. | Valeur, repère et légende concordent. Les données restent lisibles sans animation. |
| `MotionDonutChart`, `MotionRankingChart` | Changer de semaine, survoler les parts et les lignes du classement. | Le total correspond aux trajets. Marais passe du troisième au premier rang en semaine 2. |
| `MotionRangePreview` | Rapprocher les deux poignées sur le même jour au clavier puis élargir la plage au toucher. | La période reste inclusive. La miniature garde toutes les données et le tableau de bord suit la sélection. |
| `MotionPresence` | Passer `Visible` à `false`, puis à `true` pendant ou après la sortie. | Contenu `inert` pendant `ExitDurationMs`, puis retiré du DOM. Retour sans saut si la sortie est interrompue. |
| `MotionList` | « Liste d’invités » : retirer le deuxième invité, puis « Annuler » pendant et après la sortie. | La ligne reste à sa place et `inert` pendant sa sortie, les autres se resserrent, puis elle quitte le DOM. Elle revient à la même position. Les lignes présentes au chargement n’ont pas d’entrée. |
| `MotionCopyButton` | « Bouton Copier » : copier au clavier et à la souris, puis avec le presse-papiers refusé. | Coche et « Copié » annoncé, retour à l’icône de départ après 2 s. Icône d’erreur et « Copie refusée » en cas de refus. |
| `MorphIcon` | « Bouton du panneau latéral » : replier, puis rouvrir avant la fin. | Le bord du panneau devient une flèche et revient sans saut. Changement immédiat avec le mouvement réduit ou `Effects="false"`. |
| `MorphButton` | « Bouton qui se transforme » : réserver au clavier, presser pendant l’attente, puis simuler un échec avec la variante compacte. | Le bouton se resserre en rond d’attente et garde le focus, la seconde pression est ignorée. Le résultat est écrit, dessiné et annoncé, puis le bouton revient. `IconOnly` ne change jamais de taille. |
| `MotionMorph`, `MotionDrill`, `MotionHighlight` | « Menu à niveaux » : ouvrir, survoler les lignes, entrer dans une ligne au clavier, puis Échap deux fois. Sur téléphone, tirer le panneau vers le bas. | Une seule surbrillance glisse entre les lignes. Le premier Échap remonte et rend le focus à la ligne, le second ferme et le rend au bouton. Un retour pendant le passage l’inverse. |
| `MotionToaster` | Empiler les messages, survoler, parcourir au clavier puis fermer avec Échap. Résoudre un chargement et répéter un message. | La pile déployée suspend les délais. La même capsule affiche le résultat ou le compteur. Vérifier aussi le glissement tactile et le mouvement réduit. |
| `MotionResizer` | Modifier la largeur avec les flèches et rétablir avec Entrée. Glisser le séparateur au toucher et revenir à la largeur de départ. | La taille et la valeur accessible concordent. Un geste annulé rend la largeur précédente. |
| `MotionBoard` | Déplacer une carte de « À faire » vers « Terminé » avec Alt + Flèche, puis par appui long et glissement tactile. | La même carte change de colonne, le compteur suit et le focus reste sur la carte au clavier. |
| `MotionTree` | Déplier un dossier et déplacer un élément au clavier, puis par appui long et glissement tactile. | Le placement, les branches ouvertes et l’annonce du déplacement concordent. Le focus revient à l’élément déplacé au clavier. |
| `MotionInlineComposer` | Dans « Activité des agents », ouvrir « Nouvelle tâche », saisir du texte, replier puis rouvrir le groupe et valider avec Entrée ou la flèche. Tester Échap et une saisie vide. | Le brouillon survit au repli. La tâche est ajoutée une seule fois. Échap annule, le bouton reprend le focus après annulation ou envoi. |
| `ThinkingStates` en mode `Inline`, `MotionStatusText` | Observer les deux tâches, suspendre puis reprendre les agents. Tester le mouvement réduit et les effets désactivés. | Seule la ligne d’activité change, sans modifier la hauteur de la carte. Le texte reste lisible sans mouvement. |
| `MotionSwap` | Basculer entre résumé et détails avec Espace, puis au toucher. | Le contenu se remplace et le déclencheur conserve le focus. Le changement est immédiat avec le mouvement réduit. |
| `MotionAvatarGroup` | « Équipe de livraison » : survoler le troisième portrait, parcourir avec Tab, fermer avec Échap et toucher « +2 ». | Le portrait se lève et ses voisins suivent de moins en moins. Le nom reste lisible sans mouvement et le compteur révèle les deux derniers noms. |
| `MotionStack`, `MotionPart` | « Groupe qui se déplie » : ouvrir, fermer pendant l’ouverture, puis rouvrir. | Trois portraits puis « +2 ». Chaque portrait rejoint sa ligne et revient, sans saut. |
| `MatrixDotLoader` | Combiner `Loading="true" Failed="true" ShowControls="false"`. Sans circuit, basculer `data-loading` et `data-failed`. | Aucun bouton, pulsation ou minimum de hauteur. Erreur en `--matrix-error-color`. La variable `--matrix-color` de l’hôte prime sur `Color`. |
| `SpinnerToCheck`, `ThinkingStates` | Piloter `Busy`, `Step` et `Succeeded` selon l’opération. | `Succeeded="false"` affiche la croix et `ErrorLabel`. `Busy="true"` sans `OnCancel` désactive le bouton. |

## Generative UI

Les composants du paquet compagnon ont leur propre schéma explicite. Le catalogue des animations reste celui du paquet principal.

| Composant | Geste ou état à vérifier | Résultat attendu |
| --- | --- | --- |
| `GenerativeView` | Appliquer une modification JSON, puis comparer deux périodes. | Les identifiants stables conservent les composants. La comparaison apparaît et disparaît. Un document invalide conserve le dernier rendu valide. |
| `TextBlock` | Afficher du Markdown, une balise littérale et une action. | Le gras est rendu, la balise reste du texte et seule une action autorisée répond au clic. |
| `SummaryMetrics` | Passer de l’API aux ventes puis aux pipelines. | Les trois indicateurs suivent le scénario choisi et proviennent des données de l’hôte. |
| `BlockList` | Imbriquer une grille et deux colonnes puis inverser leur ordre. | Les identifiants conservent les champs dans leur conteneur. |
| `BoundControl` | Changer la plage, saisir un champ obligatoire et lancer une action. | Le tableau suit la sélection. Le premier champ invalide reçoit le focus et bloque l’action. |
