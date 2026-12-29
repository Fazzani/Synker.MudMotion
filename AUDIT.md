# Audit de Synker.MudMotion

Audit du 29 décembre 2026, commit `ae6c403`, Playground publié en Release et utilisé dans Chrome 159. Aucun code applicatif n’a été modifié pendant l’audit. Depuis, [BUG-01](#bug-01), [BUG-04](#bug-04), [BUG-05](#bug-05), [BUG-06](#bug-06), [BUG-07](#bug-07), [BUG-08](#bug-08), [BUG-09](#bug-09), [BUG-10](#bug-10), [BUG-11](#bug-11), [BUG-12](#bug-12), [BUG-13](#bug-13), [BUG-02](#bug-02), [BUG-03](#bug-03), [BUG-15](#bug-15), [BUG-16](#bug-16), [BUG-17](#bug-17), [BUG-19](#bug-19), [BUG-25](#bug-25), [BUG-26](#bug-26), [BUG-27](#bug-27), [BUG-28](#bug-28), [BUG-29](#bug-29) et [BUG-30](#bug-30), puis les sept derniers bugs de sévérité moyenne ([BUG-14](#bug-14), [BUG-18](#bug-18), [BUG-20](#bug-20), [BUG-21](#bug-21), [BUG-22](#bug-22), [BUG-23](#bug-23) et [BUG-24](#bug-24)) et tous ceux de sévérité faible ([BUG-31](#bug-31) à [BUG-48](#bug-48)), ont été corrigés : leurs fiches décrivent l’état d’origine.

## Synthèse

**48 bugs confirmés** (25 moyens, 23 faibles), **17 améliorations proposées**, **4 ambiguïtés** à trancher. Aucun problème critique ou élevé après contre-vérification.

L’application résiste bien : aucune injection n’a abouti, 831 extraits à valeurs extrêmes n’ont coupé aucune session, et aucune des trois pages ne défile horizontalement de 320 à 1920 px. Les faiblesses se concentrent sur quatre points :

1. **Accessibilité au clavier et en mouvement réduit.** Valeurs affichées en double ([BUG-01](#bug-01)), focus peu visible ([BUG-02](#bug-02)) ou perdu après une action ([BUG-15](#bug-15), [BUG-16](#bug-16), [BUG-17](#bug-17)).
2. **Cohérence de `/generative`.** Demande préremplie refusée ([BUG-04](#bug-04)), brouillon effacé ([BUG-11](#bug-11)), comparaison d’un autre type ([BUG-12](#bug-12)).
3. **Intégration du paquet hors du Playground.** Le Playground désactive le prérendu et masque deux défauts qui touchent vos utilisateurs ([BUG-06](#bug-06), [BUG-07](#bug-07)).
4. **Limites non appliquées.** Entiers sans borne ([BUG-09](#bug-09)), 24 000 octets annoncés mais inatteignables ([BUG-10](#bug-10)), Markdown trop profond ([BUG-25](#bug-25)).

### Par où commencer

| Ordre | Action | Pourquoi |
| --- | --- | --- |
| 1 | [BUG-01](#bug-01), [BUG-04](#bug-04), [BUG-05](#bug-05) | Très visibles, corrections de quelques lignes |
| 2 | [BUG-06](#bug-06), [BUG-07](#bug-07), [BUG-08](#bug-08) | Touchent les applications qui installent le paquet |
| 3 | [BUG-09](#bug-09), [BUG-10](#bug-10), [BUG-25](#bug-25) | Robustesse du site public et du paquet Generative |
| 4 | [BUG-02](#bug-02), [BUG-03](#bug-03), [BUG-19](#bug-19) et les pertes de focus | À traiter ensemble, avec un test au clavier |

### Bugs confirmés

| ID | Sévérité | Problème |
| --- | --- | --- |
| [BUG-01](#bug-01) | Moyenne | Chaque valeur de graphique s’affiche deux fois sans effets ou en mouvement réduit |
| [BUG-02](#bug-02) | Moyenne | Le focus clavier est absent ou presque invisible sur beaucoup de contrôles |
| [BUG-03](#bug-03) | Moyenne | En contraste forcé, des contrôles et leur état disparaissent |
| [BUG-04](#bug-04) | Moyenne | La demande préremplie est refusée au deuxième clic sur « Générer » |
| [BUG-05](#bug-05) | Moyenne | Liste d’invités : un double-clic sur « Retirer » puis « Annuler » fait planter l’exemple |
| [BUG-06](#bug-06) | Moyenne | `MotionMagneticSlider` lève une exception à chaque prérendu et bloque la libération de services |
| [BUG-07](#bug-07) | Moyenne | `MotionTagInput` en SSR : les tags disparaissent après une navigation améliorée |
| [BUG-08](#bug-08) | Moyenne | L’exemple `MotionCombobox` de la documentation ne compile pas |
| [BUG-09](#bug-09) | Moyenne | L’éditeur de code accepte un `MudRating MaxValue` sans limite |
| [BUG-10](#bug-10) | Moyenne | Au-delà d’environ 16 Ko, « Appliquer le JSON » n’applique rien et ne dit rien |
| [BUG-11](#bug-11) | Moyenne | Un brouillon JSON non appliqué est effacé sans avertissement |
| [BUG-12](#bug-12) | Moyenne | « comparer » affiche un autre type de graphique que celui à l’écran |
| [BUG-13](#bug-13) | Moyenne | Une fin antérieure au début reste affichée alors qu’une autre plage est appliquée |
| [BUG-14](#bug-14) | Moyenne | Coller plusieurs tags coupe la liste à 30 caractères et crée un tag faux |
| [BUG-15](#bug-15) | Moyenne | Le focus est perdu quand la limite de tags est atteinte |
| [BUG-16](#bug-16) | Moyenne | `BeamCard` perd le focus à chaque vérification |
| [BUG-17](#bug-17) | Moyenne | Fermer une notification au clavier perd le focus |
| [BUG-18](#bug-18) | Moyenne | Arbre : avec de la latence, un second Alt+← n’est plus intercepté |
| [BUG-19](#bug-19) | Moyenne | Les liens du sommaire font défiler la page sans déplacer le focus |
| [BUG-20](#bug-20) | Moyenne | Étiquettes de graphique coupées au milieu des nombres sur petit écran |
| [BUG-21](#bug-21) | Moyenne | Le total de l’anneau passe en notation scientifique dès le million |
| [BUG-22](#bug-22) | Moyenne | Des textes d’état n’atteignent pas le contraste 4,5:1 |
| [BUG-23](#bug-23) | Moyenne | `GetProButton` désactivé : libellé illisible |
| [BUG-24](#bug-24) | Moyenne | Un réglage de la mascotte efface le code modifié |
| [BUG-25](#bug-25) | Moyenne | Markdown très imbriqué : accepté à la validation, il tue la session au rendu |
| [BUG-26](#bug-26) | Faible | Un caractère Unicode incomplet (`\ud800`) tue la session et donne une erreur 500 |
| [BUG-27](#bug-27) | Faible | Le simulateur exécute autre chose que la demande sans le dire |
| [BUG-28](#bug-28) | Faible | « Masquer la comparaison » reste affiché après suppression de la comparaison |
| [BUG-29](#bug-29) | Faible | Le focus tombe sur `body` à chaque génération |
| [BUG-30](#bug-30) | Faible | Les erreurs JSON sont en anglais dans l’interface française et restent vagues |
| [BUG-31](#bug-31) | Faible | Après un reclassement, l’ordre de lecture ne suit plus le classement |
| [BUG-32](#bug-32) | Faible | Un glissement tactile annulé affiche une plage non appliquée |
| [BUG-33](#bug-33) | Faible | L’interrupteur global réécrit le code et réinitialise des contrôles |
| [BUG-34](#bug-34) | Faible | Panneau replié : Début et Fin n’atteignent pas les limites |
| [BUG-35](#bug-35) | Faible | Menu à niveaux : une case décochée se recoche après un retour |
| [BUG-36](#bug-36) | Faible | Composer : coller puis valider aussitôt est ignoré sur un réseau lent |
| [BUG-37](#bug-37) | Faible | Glisser une carte échoue quand toute la page est sélectionnée |
| [BUG-38](#bug-38) | Faible | Échap vide la liste dès la première pression quand la saisie libre est refusée |
| [BUG-39](#bug-39) | Faible | La barre de chargement glisse malgré le mouvement réduit |
| [BUG-40](#bug-40) | Faible | À 320 px, « Replier » s’affiche sur plusieurs lignes, jusqu’à une lettre par ligne |
| [BUG-41](#bug-41) | Faible | Initiales coupées dans « Équipe de livraison » |
| [BUG-42](#bug-42) | Faible | Textes et tailles hors norme : débordements de trois composants |
| [BUG-43](#bug-43) | Faible | `/generative/` ou `/Generative` : mauvais onglet et onglet « Interactions » inopérant |
| [BUG-44](#bug-44) | Faible | Le thème sombre apparaît avant le thème clair au chargement |
| [BUG-45](#bug-45) | Faible | Boîte de reconnexion en anglais dans l’interface française |
| [BUG-46](#bug-46) | Faible | Noms accessibles manquants dans « Liste avec recherche » et le choix de ville |
| [BUG-47](#bug-47) | Faible | Ponctuation, pluriels, nombres et version incohérents |
| [BUG-48](#bug-48) | Faible | `/llms.txt` omet 89 paramètres sur 488, dont 6 obligatoires |

### Améliorations proposées

| ID | Priorité | Amélioration |
| --- | --- | --- |
| [AME-01](#ame-01) | Moyenne | Comparaison trompeuse : échelle, période et couleurs différentes |
| [AME-02](#ame-02) | Moyenne | Aucun message quand la session serveur meurt |
| [AME-03](#ame-03) | Moyenne | Page blanche jusqu’à la connexion, et sans JavaScript |
| [AME-04](#ame-04) | Faible | Durcissement HTTP |
| [AME-05](#ame-05) | Faible | Quota de `/generative/ag-ui` commun à tous |
| [AME-06](#ame-06) | Faible | Versions flottantes à la construction |
| [AME-07](#ame-07) | Faible | La première demande efface les modifications JSON appliquées |
| [AME-08](#ame-08) | Faible | Champs Début et Fin vides alors que la plage couvre la semaine |
| [AME-09](#ame-09) | Faible | États vides et retours manquants |
| [AME-10](#ame-10) | Faible | Page `/interactions` très longue sans repère |
| [AME-11](#ame-11) | Faible | Navigation principale codée comme des onglets |
| [AME-12](#ame-12) | Faible | Page 404 vide, note en anglais, impression pâle |
| [AME-13](#ame-13) | Faible | Deux gestes à affiner |
| [AME-14](#ame-14) | Faible | Barres invisibles animées en permanence |
| [AME-15](#ame-15) | Faible | Animation hors écran coûteuse au repos |
| [AME-16](#ame-16) | Faible | Chargement des feuilles et des scripts |
| [AME-17](#ame-17) | Faible | Détails d’intégration |

## Méthode

- **Six auditeurs indépendants**, chacun sur sa propre instance locale : actions et gestes, formulaires et organisation, graphiques et Generative UI, accessibilité et affichage, sécurité, performance et adoption du paquet dans une application neuve.
- **Cinq vérificateurs neufs** ont essayé de réfuter chaque constat avec leurs propres scripts et un cas témoin. J’ai ensuite fusionné les doublons, arbitré les désaccords et relu dans le code la plupart des lignes citées comme causes.
- **86 constats bruts, plus 2 ajoutés en contre-vérification.** Un seul réfuté. Les baisses de sévérité sont intégrées ci-dessous.
- **Sévérité.** Critique : perte de données ou arrêt du service pour tous. Élevée : parcours principal bloqué. Moyenne : fonction en partie fausse, avec contournement. Faible : cosmétique ou rare.
- Les « constats sources » (A1-01, V2-N1…) renvoient aux rapports de travail des agents, non conservés dans le dépôt.

## Bugs confirmés, en détail

Chemins relatifs à `src/`. Sauf mention contraire : 1280 px, souris et clavier, thème sombre.

<a id="bug-01"></a>

### BUG-01 · Chaque valeur de graphique s’affiche deux fois sans effets ou en mouvement réduit

**Sévérité :** Moyenne · **Constats sources :** A4-02

- **Impact :** Les graphiques semblent cassés pour toute personne en mouvement réduit et pour quiconque coupe les effets.
- **Contexte :** `/interactions#charts` et `/generative`, toutes tailles, langues et thèmes
- **Reproduction :**
  1. Ouvrir `/interactions`.
  2. Couper « Effets activés » (ou activer le mouvement réduit du système).
  3. Lire les étiquettes sous la courbe et la légende de l’anneau.
- **Attendu :** Une valeur par point. `AGENTS.md` demande des données lisibles sans animation.
- **Observé :** « 179 / 179 », « 618 / 618 ». 31 nombres doublés sur 41 sur `/interactions`, 7 sur 7 sur `/generative` en mouvement réduit. Témoin avec effets : 0.
- **Cause racine :** `charts.css:26` (`.motion-chart-labels span { display: block }`) est plus spécifique que `chart-controls.css:60` (`.motion-chart-number__animated { display: none }`).
- **Correction proposée :** Limiter la première règle à `.motion-chart-labels > div > span`. La règle corrigée, injectée dans la page, ramène à 0 doublon. Ajouter une assertion sur le nombre de valeurs visibles.

![BUG-01, valeurs doublees](audit/bug-01-valeurs-doublees.webp)

<a id="bug-02"></a>

### BUG-02 · Le focus clavier est absent ou presque invisible sur beaucoup de contrôles

**Sévérité :** Moyenne · **Constats sources :** A4-01

- **Impact :** Au clavier, on perd sa position sur une page de 208 arrêts de tabulation.
- **Contexte :** `/` et `/interactions`, thèmes clair et sombre
- **Reproduction :**
  1. Ouvrir `/interactions`.
  2. Appuyer sur Tab jusqu’aux boutons « Code », « Copier », puis « Semaine 1 ».
  3. Répéter en mouvement réduit sur les liens du sommaire.
- **Attendu :** Indicateur visible (WCAG 2.4.7) et perceptible (WCAG 1.4.11, 3:1).
- **Observé :** Aucun pixel ne change sur « Semaine 1 », « Aire » et « Fermer » de la carte en verre, ni, en mouvement réduit, sur les 7 liens du sommaire, « Explorer les interactions » et « NuGet.org ». 131 arrêts sur 208 n’ont qu’une teinte de fond (1,09 à 1,18:1). Témoins corrects : « J’aime », cartes du tableau, onglets.
- **Cause racine :** MudBlazor retire les contours. `playbook.css:158` et `motion-gallery.css:443` écrasent en plus sa teinte de focus. L’indice des liens (`playbook.css:100`) est réservé au mouvement activé.
- **Correction proposée :** Contour `:focus-visible` de 2 px sur liens, boutons et interrupteurs, hors de la media query de mouvement. Exclure les portraits de « Équipe de livraison », qui auraient sinon un double contour.
- **Note de vérification :** Classé élevé par l’auditeur, ramené à moyen : seul le premier groupe échoue sans discussion à 2.4.7 et le parcours reste possible.

![BUG-02, focus clavier](audit/bug-02-focus-clavier.webp)

<a id="bug-03"></a>

### BUG-03 · En contraste forcé, des contrôles et leur état disparaissent

**Sévérité :** Moyenne · **Constats sources :** A4-03

- **Impact :** Avec un thème de contraste Windows, le bouton « + » et l’état des interrupteurs sont introuvables.
- **Contexte :** `/interactions`, `forced-colors: active` émulé dans Chrome
- **Reproduction :**
  1. Activer un thème de contraste (ou émuler `forced-colors`).
  2. Ouvrir `/interactions` et chercher le menu « + », « Effets activés » et le curseur « Rayon de livraison ».
- **Attendu :** Contrôles et états visibles (WCAG 1.4.11). Le dépôt gère déjà `forced-colors` ailleurs.
- **Observé :** Bouton « + », interrupteurs et curseur MudBlazor invisibles. Onglet et langue actifs non distingués. Pastilles de légende des anneaux absentes. Les boutons pleins perdent leur forme mais gardent leur libellé.
- **Cause racine :** Ces éléments ne sont dessinés que par `background-color`, que le navigateur remplace. Les blocs existants (`gooey-plus.css:150`, `motion-gallery.css:625`) ne les couvrent pas.
- **Correction proposée :** Bordures et couleurs système (`ButtonText`, `Highlight`), `forced-color-adjust: none` sur les pastilles.

![BUG-03, contraste force](audit/bug-03-contraste-force.webp)

<a id="bug-04"></a>

### BUG-04 · La demande préremplie est refusée au deuxième clic sur « Générer »

**Sévérité :** Moyenne · **Constats sources :** A3-06, V2-N1

- **Impact :** L’application rejette son propre texte sur le parcours par défaut.
- **Contexte :** `/generative`, API Monitoring (EN) et Business Analytics (FR) ; DevOps Assistant déduit du code
- **Reproduction :**
  1. Ouvrir `/generative`.
  2. Cliquer « Générer » sans toucher au texte : le tableau de bord se crée.
  3. Cliquer de nouveau.
- **Attendu :** Une demande fournie par l’application est acceptée à chaque tour.
- **Observé :** « Essayez une courbe, une comparaison ou un tableau. » Témoin : « bar chart » est accepté à chaque tour. À l’inverse, « make me a pizza recipe » réussit au premier tour et échoue au second.
- **Cause racine :** `DemoConversation.cs:118` exige un mot-clé dès le deuxième tour ; les demandes de `DemoScenario.cs:19,27,35` n’en contiennent pas.
- **Correction proposée :** Accepter `example.Prompt` à tout tour. Au premier tour, signaler qu’une demande inconnue affiche le scénario par défaut.

![BUG-04, demande refusee](audit/bug-04-demande-refusee.webp)

<a id="bug-05"></a>

### BUG-05 · Liste d’invités : un double-clic sur « Retirer » puis « Annuler » fait planter l’exemple

**Sévérité :** Moyenne · **Constats sources :** A1-01

- **Impact :** La liste est remplacée par un message d’erreur. « Réinitialiser le code » la rétablit.
- **Contexte :** `/interactions#gestes`, souris et tactile
- **Reproduction :**
  1. Double-cliquer la croix de « Noa Petit ».
  2. Cliquer « Undo ».
- **Attendu :** L’invité revient à sa place (`AGENTS.md`, ligne `MotionList`).
- **Observé :** `ArgumentOutOfRangeException` côté serveur, « Check the example parameters. ». En local il faut environ 10 ms entre les clics (4/4) ; avec 40 ms de latence par sens, 100 ms suffisent (2/2), donc un double-clic ordinaire sur un serveur distant. Témoin à un clic : correct.
- **Cause racine :** `GuestList.razor`, `RemoveAsync` : le second clic empile l’indice -1, puis `Undo` appelle `Insert(-1, …)`.
- **Correction proposée :** Ne rien faire si `IndexOf` renvoie une valeur négative.

![BUG-05, liste invites erreur](audit/bug-05-liste-invites-erreur.webp)

<a id="bug-06"></a>

### BUG-06 · `MotionMagneticSlider` lève une exception à chaque prérendu et bloque la libération de services

**Sévérité :** Moyenne · **Constats sources :** A6-02

- **Impact :** Une erreur par requête dans les journaux de l’hôte, et des services scoped résolus par un middleware jamais libérés. La page s’affiche.
- **Contexte :** Application neuve `dotnet new blazor` .NET 10, prérendu (mode par défaut) ou SSR statique
- **Reproduction :**
  1. Placer l’exemple de la documentation dans une page prérendue.
  2. Demander la page plusieurs fois, lire les journaux et compter les services créés et libérés.
- **Attendu :** Aucun appel JavaScript pendant le prérendu.
- **Observé :** `InvalidOperationException` à chaque requête après une réponse 200 complète. Sur 10 requêtes, un service scoped résolu par un middleware est créé 10 fois et libéré 0 fois, contre 10 sur 10 sans ce composant.
- **Cause racine :** `MotionMagneticSlider.razor.cs`, `DisposeAsync` appelle `dispose` sans avoir chargé le module ; `MotionModule.cs` n’intercepte pas cette exception. Le Playground désactive le prérendu, ce qui masque le défaut.
- **Correction proposée :** Dans `MotionModule`, ne rien appeler si le module n’a jamais été chargé. Ajouter un hôte prérendu à la CI.

<a id="bug-07"></a>

### BUG-07 · `MotionTagInput` en SSR : les tags disparaissent après une navigation améliorée

**Sévérité :** Moyenne · **Constats sources :** A6-01

- **Impact :** L’utilisateur croit avoir perdu ses tags ; ils restent dans le champ caché, sans pouvoir être retirés.
- **Contexte :** Application neuve .NET 10, page en SSR statique
- **Reproduction :**
  1. Ajouter un tag, puis suivre un lien vers la même page avec un autre paramètre d’URL, ou envoyer un formulaire `data-enhance`.
  2. Observer le champ.
- **Attendu :** Tags visibles. Le README annonce la prise en charge du SSR statique sans réserve.
- **Observé :** 0 puce affichée, alors que la valeur vaut `Blazor,foo`. Retaper `foo` ne montre rien. Témoin sans navigation améliorée : correct.
- **Cause racine :** `tag-input.js:59-62` : la fusion du DOM retire les puces créées en JavaScript et l’attribut inchangé ne déclenche pas de rendu.
- **Correction proposée :** Redessiner sur `enhancedload`, ou `data-permanent` sur la liste et la `datalist` seulement (deux essais concluants). Pas sur tout le composant : `data-value` resterait périmé.

![BUG-07, tags ssr vides](audit/bug-07-tags-ssr-vides.webp)

<a id="bug-08"></a>

### BUG-08 · L’exemple `MotionCombobox` de la documentation ne compile pas

**Sévérité :** Moyenne · **Constats sources :** A6-03

- **Impact :** Un nouveau venu obtient CS1503 sans indice sur la cause.
- **Contexte :** Application neuve .NET 10
- **Reproduction :**
  1. Coller l’exemple de `docs/README.md:199-200`.
  2. `dotnet build`.
- **Attendu :** Compilation.
- **Observé :** `CS1503` sur `ValueChanged="SelectProject"`. Avec `TItem="string"`, la page compile et fonctionne.
- **Cause racine :** Le paramètre de type s’appelle `TItem`. `T="string"` est accepté en silence comme attribut libre, et l’inférence échoue.
- **Correction proposée :** Écrire `TItem="string"` et compiler les exemples de la documentation en CI.

<a id="bug-09"></a>

### BUG-09 · L’éditeur de code accepte un `MudRating MaxValue` sans limite

**Sévérité :** Moyenne · **Constats sources :** A2-01, A5-01

- **Impact :** Un visiteur anonyme consomme mémoire et processeur du serveur. Il perd sa propre session ; les autres la gardent.
- **Contexte :** `/interactions`, bouton Code, un seul visiteur
- **Reproduction :**
  1. Ouvrir « Code » sur un exemple.
  2. Saisir `<MudRating MaxValue="20000" />`.
  3. Suivre la mémoire du processus.
- **Attendu :** Valeur bornée, comme les 8 000 caractères, 64 éléments, 8 niveaux et 128 valeurs déjà limités.
- **Observé :** Environ 15 à 20 Ko de mémoire et 1,5 Ko de trafic par étoile : +562 Mo et 58 Mo envoyés pour 40 000. Sur une instance limitée à 384 Mo de tas, le circuit du visiteur tombe dès 15 000 à 22 000 étoiles (12 fois sur 12), le processus survit et le second visiteur répond à 229 contrôles sur 229.
- **Cause racine :** `SnippetRenderer.cs:243` : tout `int` valide est transmis. `MudSlider TickMarks` a le même défaut, environ dix fois plus faible.
- **Correction proposée :** Borner `MaxValue` à 20 et `(Max - Min) / Step` à 100. Ne pas monter plus haut : 64 `MudRating` à 80 coûtent autant qu’un seul à 5 000.
- **Note de vérification :** Classé critique par deux auditeurs, sur une panne extrapolée. Le test sous mémoire plafonnée ne l’a pas reproduite. Réserve : test sous Windows. Un arrêt par le noyau Linux reste possible dans un conteneur de 512 Mo (pic mesuré : 451 Mo privés).

<a id="bug-10"></a>

### BUG-10 · Au-delà d’environ 16 Ko, « Appliquer le JSON » n’applique rien et ne dit rien

**Sévérité :** Moyenne · **Constats sources :** A3-01, A5-04

- **Impact :** La limite annoncée de 24 000 octets est inatteignable.
- **Contexte :** `/generative` ; même défaut sur `/interactions` avec 6 000 idéogrammes
- **Reproduction :**
  1. Compléter le document valide avec des composants `Text` jusqu’à 17 000 caractères.
  2. Cliquer « Appliquer le JSON ».
- **Attendu :** Document appliqué (`docs/generative.md` : 24 000 octets par document) ou message d’erreur.
- **Observé :** 15 500 caractères passent, 17 000 coupent la connexion. Elle se rétablit seule, l’ancien aperçu reste, aucun message n’explique le refus.
- **Cause racine :** La valeur du champ est envoyée deux fois par événement : 17 000 caractères donnent une trame de 34 215 octets, au-dessus des 32 768 par défaut de SignalR. `Program.cs` ne règle pas `MaximumReceiveMessageSize`.
- **Correction proposée :** Porter la limite à environ 256 Ko (24 000 idéogrammes donnent environ 144 Ko) pour que le contrôle de taille existant puisse répondre.
- **Note de vérification :** Les deux vérificateurs divergent : faible (cas rare) ou moyen (contrat documenté faux et échec muet). J’ai retenu moyen.

![BUG-10, json trop long](audit/bug-10-json-trop-long.webp)

<a id="bug-11"></a>

### BUG-11 · Un brouillon JSON non appliqué est effacé sans avertissement

**Sévérité :** Moyenne · **Constats sources :** A3-12

- **Impact :** Perte de saisie, même quand la demande échoue.
- **Contexte :** `/generative`, FR et EN
- **Reproduction :**
  1. Modifier le JSON sans l’appliquer.
  2. Envoyer « pizza » après un premier tour (demande refusée), ou cliquer « Comparer ».
- **Attendu :** Brouillon conservé, ou confirmation.
- **Observé :** Brouillon remplacé dans tous les cas ; après « Comparer », Ctrl+Z ne le rend pas. Témoin : un JSON invalide appliqué conserve le brouillon.
- **Cause racine :** `GenerativePage.razor`, `Show` réécrit toujours `_source`, y compris dans le `catch` de `Generate`.
- **Correction proposée :** Suivre un état « modifié » et ne pas réécrire `_source` si le document n’a pas changé.

<a id="bug-12"></a>

### BUG-12 · « comparer » affiche un autre type de graphique que celui à l’écran

**Sévérité :** Moyenne · **Constats sources :** A3-07

- **Impact :** Des barres sont comparées à une courbe. Le bouton et la demande donnent des résultats différents.
- **Contexte :** `/generative`, API Monitoring (EN), Business Analytics (FR)
- **Reproduction :**
  1. Suivre l’exemple de la documentation : « bar chart », « table », puis « compare ».
- **Attendu :** Même type pour les deux semaines, comme avec le bouton « Comparer ».
- **Observé :** Barres au-dessus, courbe en dessous. Avec le bouton : barres et barres.
- **Cause racine :** `DemoConversation.cs`, bloc `compar` : `type = example.Chart`, alors que `GenerativePage.razor` (`HandleAction`) lit le type réel.
- **Correction proposée :** Une seule fabrique pour `prior`, mise à jour aussi quand le type du graphique change.

![BUG-12, comparaison types](audit/bug-12-comparaison-types.webp)

<a id="bug-13"></a>

### BUG-13 · Une fin antérieure au début reste affichée alors qu’une autre plage est appliquée

**Sévérité :** Moyenne · **Constats sources :** A3-09

- **Impact :** Le formulaire contredit le tableau et le graphique.
- **Contexte :** `/generative` après « table », EN et FR
- **Reproduction :**
  1. Saisir « table ».
  2. Début = Fri, puis Fin = Tue.
- **Attendu :** Refus, inversion ou champ Fin ramené à Fri.
- **Observé :** Champ Fin « Tue », plage appliquée « Fri – Fri », une seule ligne.
- **Cause racine :** `GenerativePage.razor:127` corrige `range` par `Math.Max(start, end)` sans réécrire `search`.
- **Correction proposée :** Réécrire le champ corrigé, ou permuter les bornes.

![BUG-13, plage inversee](audit/bug-13-plage-inversee.webp)

<a id="bug-14"></a>

### BUG-14 · Coller plusieurs tags coupe la liste à 30 caractères et crée un tag faux

**Sévérité :** Moyenne · **Constats sources :** A2-02

- **Impact :** Donnée altérée sans avertissement.
- **Contexte :** « Saisie de tags »
- **Reproduction :**
  1. Dans un champ vide, coller `Kubernetes,Observability,Terraform`.
  2. Presser Entrée.
- **Attendu :** Trois tags. `MaxLength` est documenté comme la longueur d’un seul tag.
- **Observé :** Le champ reçoit `Kubernetes,Observability,Terra` : le dernier tag devient « Terra ». Au clavier, la virgule valide chaque tag et le défaut n’apparaît pas. Sur la capture, `Accessibility,Design system,Research` donne « Re ».
- **Cause racine :** `MotionTagInput.razor:11` : `maxlength` natif sur tout le champ.
- **Correction proposée :** Transmettre la limite par `data-max-length` et adapter `tag-input.js:88`. Ne pas simplement retirer `maxlength` : la ligne 88 le lit, et tout nouveau tag serait refusé (vérifié).

![BUG-14, tags coupes](audit/bug-14-tags-coupes.webp)

<a id="bug-15"></a>

### BUG-15 · Le focus est perdu quand la limite de tags est atteinte

**Sévérité :** Moyenne · **Constats sources :** A2-03

- **Impact :** Au clavier, on sort du composant et Retour arrière ne retire plus le dernier tag.
- **Contexte :** « Saisie de tags », exemple livré
- **Reproduction :**
  1. Ajouter des tags avec Entrée jusqu’à la limite.
  2. Presser Retour arrière.
- **Attendu :** Focus conservé et limite annoncée (WCAG 2.4.3, 4.1.3).
- **Observé :** `document.activeElement` vaut `BODY`, Retour arrière sans effet (7 fois sur 7 au total). Aucun message de limite.
- **Cause racine :** `tag-input.js:120` désactive le champ actif.
- **Correction proposée :** `readonly` avec `aria-disabled="true"` et message `role="status"`. `tests/tag-input.cjs:31` exige `isDisabled()` : `readonly` seul ferait échouer ce test.

![BUG-15, tags limite](audit/bug-15-tags-limite.webp)

<a id="bug-16"></a>

### BUG-16 · `BeamCard` perd le focus à chaque vérification

**Sévérité :** Moyenne · **Constats sources :** A2-04

- **Impact :** Une seconde pression sur Entrée ne fait rien.
- **Contexte :** « Faisceau sur le contour »
- **Reproduction :**
  1. Focus sur « Check the address », Entrée.
  2. Attendre la fin, presser de nouveau Entrée.
- **Attendu :** Focus conservé (WCAG 2.4.3), comme `MorphButton`.
- **Observé :** `BODY` 8 fois sur 8, puis 6 sur 6 en contre-vérification.
- **Cause racine :** `BeamCard.razor:44` : `Disabled="_verifying"`.
- **Correction proposée :** `aria-disabled` pendant l’attente ; `Verify` ignore déjà les appels répétés.

<a id="bug-17"></a>

### BUG-17 · Fermer une notification au clavier perd le focus

**Sévérité :** Moyenne · **Constats sources :** A1-02

- **Impact :** Il faut revenir dans la pile pour chaque message.
- **Contexte :** « Notifications », avec ou sans mouvement réduit
- **Reproduction :**
  1. Au clavier, déclencher trois messages.
  2. Tab jusqu’à une croix, puis Entrée ou Échap.
- **Attendu :** Focus sur le message voisin, ou sur l’élément d’origine. `AGENTS.md` demande de vérifier le retour du focus après fermeture.
- **Observé :** `BODY`, qu’il reste 0, 2 ou 8 messages.
- **Cause racine :** `toaster.js` : aucun déplacement du focus quand le nœud qui le porte est retiré.
- **Correction proposée :** Viser le bouton voisin avant le retrait ; pour le dernier message, rendre le focus à l’élément d’entrée.

<a id="bug-18"></a>

### BUG-18 · Arbre : avec de la latence, un second Alt+← n’est plus intercepté

**Sévérité :** Moyenne · **Constats sources :** A2-05

- **Impact :** Alt+← est le raccourci « page précédente » de Chrome sous Windows : on risque de quitter la page et de perdre ses modifications.
- **Contexte :** « Arbre réorganisable », WebSocket retardé de 75 ms par sens
- **Reproduction :**
  1. Focus sur « Brief ».
  2. Presser Alt+← plusieurs fois à 90 ms d’intervalle, en relevant `defaultPrevented`.
- **Attendu :** Raccourci toujours intercepté, comme dans le tableau de tâches.
- **Observé :** Le deuxième appui n’est pas intercepté. À 0 ms, tous le sont. Le retour de page lui-même n’a pas été observé : Chrome headless n’applique pas ce raccourci.
- **Cause racine :** `motiontree.js:89` sort avant `preventDefault` si `drag || pending`.
- **Correction proposée :** Appeler `preventDefault` pour Alt + flèche avant de tester `pending`.

<a id="bug-19"></a>

### BUG-19 · Les liens du sommaire font défiler la page sans déplacer le focus

**Sévérité :** Moyenne · **Constats sources :** A4-05

- **Impact :** Au clavier, le sommaire ne sert à rien : il faut 180 Tab pour atteindre les graphiques. Aucun lien d’évitement.
- **Contexte :** `/interactions`, et accès direct à `/interactions#charts`
- **Reproduction :**
  1. Focus sur « Graphiques », Entrée : la page défile.
  2. Presser Tab.
- **Attendu :** La tabulation repart de la cible, comme avec une ancre native (WCAG 2.4.1, 2.4.3).
- **Observé :** Le focus va sur « Get Pro » et la page remonte en haut.
- **Cause racine :** Blazor intercepte la navigation. Pour l’accès direct, `FocusOnNavigate` place le focus sur le `h1`.
- **Correction proposée :** `tabindex="-1"` sur les sections et focus après navigation par ancre (essai concluant dans la page), plus un lien d’évitement.

<a id="bug-20"></a>

### BUG-20 · Étiquettes de graphique coupées au milieu des nombres sur petit écran

**Sévérité :** Moyenne · **Constats sources :** A3-15

- **Impact :** Dates et valeurs illisibles.
- **Contexte :** `/interactions#charts`, 320 et 375 px
- **Reproduction :**
  1. À 320 px, choisir « Semaine 1 ».
  2. Sur la poignée de fin, presser Fin pour couvrir 14 jours.
- **Attendu :** Étiquettes espacées ou masquées, jamais coupées.
- **Observé :** « 179 » s’affiche « 17 / 9 ». À 375 px, les valeurs se touchent. L’info-bulle reste lisible. Avec 120 points saisis dans l’éditeur, les étiquettes se superposent aussi à 1280 px (non rejoué en contre-vérification).
- **Cause racine :** `charts.css:16-24` : une colonne par point avec `overflow-wrap: anywhere`.
- **Correction proposée :** N’afficher qu’une étiquette sur n selon la largeur.

![BUG-20, etiquettes 320](audit/bug-20-etiquettes-320.webp)

<a id="bug-21"></a>

### BUG-21 · Le total de l’anneau passe en notation scientifique dès le million

**Sévérité :** Moyenne · **Constats sources :** A3-16

- **Impact :** Montant courant illisible et arrondi. Touche la bibliothèque ; invisible avec les données livrées.
- **Contexte :** « Types de forfaits », code modifié
- **Reproduction :**
  1. Saisir `Values="@([1234567, 2345678])"`.
- **Attendu :** 3580245, comme les valeurs de la légende.
- **Observé :** « 3,58024E+06 » sur deux lignes. 999 999 reste correct.
- **Cause racine :** `MotionChartBase.razor:45` : `ToString("G6")`.
- **Correction proposée :** Format groupé selon la culture, scientifique réservé aux très grandes valeurs.

![BUG-21, total scientifique](audit/bug-21-total-scientifique.webp)

<a id="bug-22"></a>

### BUG-22 · Des textes d’état n’atteignent pas le contraste 4,5:1

**Sévérité :** Moyenne · **Constats sources :** A1-06, A4-10

- **Impact :** Échecs, alertes et indications difficiles à lire.
- **Contexte :** `/interactions`, 1280 px, mesures sur le fond réel
- **Reproduction :**
  1. Activer « Simuler un échec » puis réserver.
  2. Mesurer aussi l’alerte « Les livraisons sont suspendues… », le badge et les textes indicatifs de recherche.
- **Attendu :** 4,5:1 (WCAG 1.4.3).
- **Observé :** Clair / sombre : résultat d’erreur de `MorphButton` 3,68 / 3,40 ; alerte 3,69 / 3,23 ; badge 3,65 / 3,36 ; textes indicatifs 2,56 / 3,5. En clair seulement : « 8 de plus qu’hier » 4,08, « Courbe » et « Barres » 4,3.
- **Cause racine :** Couleurs `Error` et `Info` par défaut de MudBlazor, non redéfinies dans `Preview.razor.cs`. Palette locale de `#charts` dans `playbook.css`.
- **Correction proposée :** Redéfinir `Error` et `Info` dans les deux palettes, foncer les textes secondaires de `#charts` et les textes indicatifs.

![BUG-22, contraste erreur](audit/bug-22-contraste-erreur.webp)

<a id="bug-23"></a>

### BUG-23 · `GetProButton` désactivé : libellé illisible

**Sévérité :** Moyenne · **Constats sources :** A1-03

- **Impact :** En thème clair, le bouton est une pastille noire sans texte.
- **Contexte :** « Bouton Passer à Pro », code modifié
- **Reproduction :**
  1. Ouvrir Code, mettre `Disabled="true"`, passer en thème clair.
- **Attendu :** Libellé atténué mais lisible. WCAG exempte les contrôles désactivés : c’est un défaut de rendu.
- **Observé :** Contraste mesuré : 1,00:1 en clair, 2,10:1 en sombre.
- **Cause racine :** `get-pro.css` garde un fond sombre fixe sous la couleur désactivée du thème.
- **Correction proposée :** Couleur de `.motion-pro:disabled` dérivée du blanc.

![BUG-23, get pro desactive](audit/bug-23-get-pro-desactive.webp)

<a id="bug-24"></a>

### BUG-24 · Un réglage de la mascotte efface le code modifié

**Sévérité :** Moyenne · **Constats sources :** A1-04

- **Impact :** Perte silencieuse de la saisie.
- **Contexte :** « États de la mascotte »
- **Reproduction :**
  1. Ouvrir Code, ajouter `<LikeButton>My edit</LikeButton>`.
  2. Changer la taille ou l’état.
- **Attendu :** `docs/README.md:85` : les modifications durent jusqu’au départ ou au rechargement de la page.
- **Observé :** Tout le code est régénéré, l’ajout disparaît.
- **Cause racine :** `InteractionExample.razor`, `OnParametersSet` : un changement de `Source` appelle `Reset()`.
- **Correction proposée :** Si le code diffère du dernier code généré, ne remplacer que les attributs pilotés, ou prévenir.

<a id="bug-25"></a>

### BUG-25 · Markdown très imbriqué : accepté à la validation, il tue la session au rendu

**Sévérité :** Moyenne · **Constats sources :** A5-02

- **Impact :** Dans une application qui utilise le paquet, une sortie de modèle peut figer la page. Dans le Playground, il faut coller un tel JSON (faible).
- **Contexte :** `/generative` et paquet `Synker.MudMotion.Generative`
- **Reproduction :**
  1. Composant `Markdown` dont `text` vaut 128 fois `>` puis `x`.
  2. Appliquer le JSON.
- **Attendu :** `FormatException` et dernier rendu valide conservé (`docs/generative.md:85`).
- **Observé :** 100 niveaux passent, 128 terminent le circuit. Même effet avec 500 puces imbriquées. Témoin : le même contenu en `Text` passe.
- **Cause racine :** `TextBlock.razor:14` convertit pendant le rendu ; `Document.cs` ne valide que la longueur.
- **Correction proposée :** Convertir pendant la validation et traduire `ArgumentException` en `FormatException`.

![BUG-25, circuit mort](audit/bug-25-circuit-mort.webp)

<a id="bug-26"></a>

### BUG-26 · Un caractère Unicode incomplet (`\ud800`) tue la session et donne une erreur 500

**Sévérité :** Faible · **Constats sources :** A5-03

- **Impact :** Session perdue, ou 500 au lieu de 400 sur l’API. Aucune fuite de détail.
- **Contexte :** `/generative` et `POST /generative/ag-ui`
- **Reproduction :**
  1. Appliquer un composant `Text` avec `"text":"\ud800"`.
  2. Envoyer le même contenu dans `messages[0].content` à `/generative/ag-ui?scenario=api`.
- **Attendu :** Erreur de validation, réponse 400.
- **Observé :** Circuit terminé et réponse 500. Témoins `\u00e9` et paire complète : acceptés.
- **Cause racine :** `Document.cs:122` et `DemoStream.cs:19` : `GetString()` lève `InvalidOperationException`, non interceptée.
- **Correction proposée :** Intercepter cette exception aux deux endroits.

<a id="bug-27"></a>

### BUG-27 · Le simulateur exécute autre chose que la demande sans le dire

**Sévérité :** Faible · **Constats sources :** A3-03, A3-04, A3-05

- **Impact :** Résultat inverse ou sans rapport. Limite documentée d’un simulateur à mots-clés : le défaut est l’absence de message.
- **Contexte :** `/generative`, EN et FR, dès le deuxième tour
- **Reproduction :**
  1. « masquer la comparaison » sans comparaison visible.
  2. « Montre les ventes par partenaire ».
  3. « pie chart ».
- **Attendu :** Action correcte, ou refus comme pour « pizza ».
- **Observé :** 1 : la comparaison s’ouvre. 2 : graphique en aire, à cause de « aire » dans « partenaire » (« performance » ajoute le formulaire à cause de « form »). 3 : graphique par défaut, sans erreur. « bâtons » est connu de `DemoScenario` mais refusé au deuxième tour.
- **Cause racine :** Recherche de sous-chaînes dans `DemoConversation.cs` et `DemoScenario.cs`, deux listes de mots distinctes.
- **Correction proposée :** Mots entiers, une seule liste, cas « masquer », refus de « chart » sans type reconnu.

<a id="bug-28"></a>

### BUG-28 · « Masquer la comparaison » reste affiché après suppression de la comparaison

**Sévérité :** Faible · **Constats sources :** A3-11

- **Impact :** Le bouton ouvre alors ce qu’il annonce masquer.
- **Contexte :** `/generative`
- **Reproduction :**
  1. Ouvrir la comparaison.
  2. Supprimer `prior` dans le JSON et appliquer.
- **Attendu :** Libellé « Comparer… ».
- **Observé :** Libellé « Masquer la comparaison » sans comparaison ; le clic l’ouvre.
- **Cause racine :** Le libellé est une donnée du document, réécrite seulement par `HandleAction`.
- **Correction proposée :** Dériver le libellé de la présence de `prior` dans `Apply`.

![BUG-28, libelle comparaison](audit/bug-28-libelle-comparaison.webp)

<a id="bug-29"></a>

### BUG-29 · Le focus tombe sur `body` à chaque génération

**Sévérité :** Faible · **Constats sources :** A3-14

- **Impact :** Position perdue, mais Tab mène à « Arrêter » puis à « Générer » dans Chrome.
- **Contexte :** `/generative`
- **Reproduction :**
  1. Focus dans la demande, Entrée.
  2. Lire `document.activeElement` pendant puis après.
- **Attendu :** Focus conservé (WCAG 2.4.3).
- **Observé :** `BODY` pendant et après, ainsi qu’après « Arrêter » et « Nouvelle conversation ».
- **Cause racine :** Champ `disabled` et bouton remplacé pendant la génération.
- **Correction proposée :** `readonly` et un seul bouton qui change de rôle.

<a id="bug-30"></a>

### BUG-30 · Les erreurs JSON sont en anglais dans l’interface française et restent vagues

**Sévérité :** Faible · **Constats sources :** A3-13, A4-12

- **Impact :** Correction difficile dans un document long.
- **Contexte :** `/generative`, FR
- **Reproduction :**
  1. Retirer la première virgule, ou dupliquer un identifiant.
  2. Appliquer.
- **Attendu :** Message traduit, avec ligne ou identifiant (WCAG 3.3.1).
- **Observé :** « Invalid JSON at $. », « Missing or repeated component. ». Le chemin est donné pour certaines erreurs de syntaxe, jamais l’identifiant.
- **Cause racine :** `Document.cs:46-74` ; `Apply` affiche `ex.Message`.
- **Correction proposée :** Exposer un code, l’identifiant et la ligne, puis traduire dans le Playground.

![BUG-30, erreur json anglais](audit/bug-30-erreur-json-anglais.webp)

<a id="bug-31"></a>

### BUG-31 · Après un reclassement, l’ordre de lecture ne suit plus le classement

**Sévérité :** Faible · **Constats sources :** A3-17

- **Impact :** Lecture désordonnée par une aide technique ; le rang annoncé reste juste.
- **Contexte :** Tableau de bord vélos
- **Reproduction :**
  1. Cliquer « Semaine 2 ».
  2. Lire l’arbre d’accessibilité.
- **Attendu :** Marais, Nation, Bastille, Canal (WCAG 1.3.2).
- **Observé :** Bastille (3), Canal (4), Marais (1), Nation (2).
- **Cause racine :** `MotionRankingChart.razor.cs:61-63` garde volontairement l’ordre précédent pour la transition.
- **Correction proposée :** Réordonner le DOM après la fin de la transition, pas avant.

<a id="bug-32"></a>

### BUG-32 · Un glissement tactile annulé affiche une plage non appliquée

**Sévérité :** Faible · **Constats sources :** A3-18

- **Impact :** Miniature et tableau de bord se contredisent.
- **Contexte :** 375 px tactile, `touchCancel` simulé par CDP, jamais vu sur un appareil réel
- **Reproduction :**
  1. Tirer une poignée de la plage.
  2. Annuler le geste.
- **Attendu :** Retour à la valeur précédente.
- **Observé :** Affiché « 01/06 – 03/06 », appliqué « 01/06 – 07/06 ». Cliquer « Semaine 1 » ne corrige pas.
- **Cause racine :** `range-controls.js:18` : `pointercancel` arrondit sans émettre `change`.
- **Correction proposée :** Restaurer la valeur initiale, comme `MotionResizer`.

<a id="bug-33"></a>

### BUG-33 · L’interrupteur global réécrit le code et réinitialise des contrôles

**Sévérité :** Faible · **Constats sources :** A1-05, A2-07

- **Impact :** Un réglage visuel change des valeurs saisies.
- **Contexte :** `/interactions`
- **Reproduction :**
  1. Saisir deux `LikeButton`, l’un avec `Effects="false"`, l’autre `true`.
  2. Mettre le curseur magnétique au dernier cran et choisir « Lille ».
  3. Couper puis rétablir « Effets activés ».
- **Attendu :** Code et valeurs conservés.
- **Observé :** Les deux `Effects` valent `true`. Curseur revenu au cran initial, « Lille » revenu à « Lyon ». Sans attribut `Effects`, l’exemple reste animé.
- **Cause racine :** `InteractionExample.razor` : `_code.Replace(...)` sur tout le texte. `MotionMagneticSlider.razor.cs:37` reprend `Value` à chaque rendu. Cause non identifiée pour la ville.
- **Correction proposée :** Curseur : ne reprendre `Value` que si `ValueChanged` est branché. Code : voir la décision AMB-03.

![BUG-33, curseur reinitialise](audit/bug-33-curseur-reinitialise.webp)

<a id="bug-34"></a>

### BUG-34 · Panneau replié : Début et Fin n’atteignent pas les limites

**Sévérité :** Faible · **Constats sources :** A2-08

- **Impact :** Toute touche rouvre à la largeur précédente.
- **Contexte :** « Panneau redimensionnable »
- **Reproduction :**
  1. Replier le panneau.
  2. Presser Début, ou Fin.
- **Attendu :** 88 px et 192 px (`README.md:86`).
- **Observé :** 136 px dans les deux cas (largeur précédente).
- **Cause racine :** `MotionResizer.razor.cs:50` : `SetAsync` déplie sans appliquer la valeur.
- **Correction proposée :** Appliquer la limite en dépliant.

<a id="bug-35"></a>

### BUG-35 · Menu à niveaux : une case décochée se recoche après un retour

**Sévérité :** Faible · **Constats sources :** A2-09

- **Impact :** L’exemple semble perdre un réglage.
- **Contexte :** « Menu à niveaux »
- **Reproduction :**
  1. Ouvrir « Deliveries », décocher une case.
  2. Revenir, puis rouvrir.
- **Attendu :** Choix conservé.
- **Observé :** Case de nouveau cochée (2/2).
- **Cause racine :** `StoreMenu.razor:24` : `Value="true"` sans liaison.
- **Correction proposée :** Garder les valeurs dans l’exemple.

<a id="bug-36"></a>

### BUG-36 · Composer : coller puis valider aussitôt est ignoré sur un réseau lent

**Sévérité :** Faible · **Constats sources :** A2-06

- **Impact :** Une seconde pression envoie le texte.
- **Contexte :** « Activité des agents », dès 40 ms de latence par sens
- **Reproduction :**
  1. Ouvrir « Nouvelle tâche », coller un texte.
  2. Presser Entrée dans les 60 ms.
- **Attendu :** Tâche ajoutée.
- **Observé :** Rien, champ encore ouvert. Témoin à 0 ms : tâche créée.
- **Cause racine :** `MotionInlineComposer.razor:13` : bouton d’envoi `disabled` jusqu’à la réponse du serveur.
- **Correction proposée :** `aria-disabled` plutôt que retirer l’état : `tests/agent-activity.cjs:45` l’exige pour un texte vide.

<a id="bug-37"></a>

### BUG-37 · Glisser une carte échoue quand toute la page est sélectionnée

**Sévérité :** Faible · **Constats sources :** A2-10

- **Impact :** Cas rare, avec erreur JavaScript.
- **Contexte :** « Tableau de tâches »
- **Reproduction :**
  1. Ctrl+A.
  2. Glisser une carte vers « Terminé ».
- **Attendu :** Carte déplacée.
- **Observé :** `target.closest is not a function`, carte inchangée (2/2).
- **Cause racine :** `motionboard.js:44-46` : la cible peut être un nœud de texte.
- **Correction proposée :** Remonter à `parentElement`.

<a id="bug-38"></a>

### BUG-38 · Échap vide la liste dès la première pression quand la saisie libre est refusée

**Sévérité :** Faible · **Constats sources :** A2-15

- **Impact :** Texte saisi perdu.
- **Contexte :** « Liste avec recherche », champ Projet
- **Reproduction :**
  1. Taper `bor`, presser Échap.
- **Attendu :** `docs/README.md:194` : le premier Échap ferme, le second vide.
- **Observé :** Texte effacé, ou choix précédent rétabli, dès le premier Échap. Le champ Dépôt suit la documentation.
- **Cause racine :** `MotionCombobox.razor:16` : `CoerceText="!AllowFreeText"`.
- **Correction proposée :** Le comportement se défend : corriger la documentation suffit.

<a id="bug-39"></a>

### BUG-39 · La barre de chargement glisse malgré le mouvement réduit

**Sévérité :** Faible · **Constats sources :** V3-01

- **Impact :** Contredit la préférence du système.
- **Contexte :** « Liste avec recherche », mouvement réduit ou effets coupés
- **Reproduction :**
  1. Activer le mouvement réduit.
  2. Choisir un projet et regarder la barre sous « Dépôt ».
- **Attendu :** « Ni décalage ni translation » (`AGENTS.md`, ligne `MotionCombobox`).
- **Observé :** La barre passe de 780 à 895 px pendant le chargement. Même défaut sous l’aperçu de `/generative`.
- **Cause racine :** `combobox.css` ne neutralise pas l’animation de `MudProgressLinear`.
- **Correction proposée :** Barre fixe ou fondu dans ces deux modes.

![BUG-39, barre mouvement reduit](audit/bug-39-barre-mouvement-reduit.webp)

<a id="bug-40"></a>

### BUG-40 · À 320 px, « Replier » s’affiche sur plusieurs lignes, jusqu’à une lettre par ligne

**Sévérité :** Faible · **Constats sources :** A2-11, A4-14b

- **Impact :** Bouton difficile à lire.
- **Contexte :** « Panneau redimensionnable », 320 et 360 px tactile, EN et FR
- **Reproduction :**
  1. Ouvrir à 320 px : « REPLIE / R ».
  2. Élargir le panneau à 186 px.
- **Attendu :** Libellé entier.
- **Observé :** Une lettre par ligne à 186 px. Rien à 390 px.
- **Cause racine :** `playbook.css:218` (`overflow-wrap: anywhere`, hérité) avec `playbook.css:317` (`min-width: 0`).
- **Correction proposée :** Icône avec infobulle et nom accessible, conforme à votre règle sur les boutons.

![BUG-40, replier 320](audit/bug-40-replier-320.webp)

<a id="bug-41"></a>

### BUG-41 · Initiales coupées dans « Équipe de livraison »

**Sévérité :** Faible · **Constats sources :** A1-09, A4-14a

- **Impact :** « MC » se lit « M( ». Visible sans rien modifier.
- **Contexte :** Souris, toutes largeurs
- **Reproduction :**
  1. Regarder le troisième portrait.
- **Attendu :** Initiales entières (`README.md:109`).
- **Observé :** Recouvrement de 3,3 px sur MC, 2,3 px sur SR. Correct au toucher.
- **Cause racine :** `avatar-group.css:14` : pas de 24 px pour des portraits de 32 px.
- **Correction proposée :** Pas de 28 px, ou police de .625rem.

![BUG-41, initiales coupees](audit/bug-41-initiales-coupees.webp)

<a id="bug-42"></a>

### BUG-42 · Textes et tailles hors norme : débordements de trois composants

**Sévérité :** Faible · **Constats sources :** A1-07, A1-08, A1-10

- **Impact :** Nécessite un code modifié.
- **Contexte :** `/interactions`
- **Reproduction :**
  1. À 320 px, `<ThinkingStates Inline="true" Step="0" FirstState="…66 caractères…" />`.
  2. À 390 px, `<MotionMascot Size="600" />`.
  3. À 1280 px, `<TableBooking Label="Réserver une table en terrasse" />`.
- **Attendu :** Ellipse ou retour à la ligne, page sans défilement horizontal (WCAG 1.4.10).
- **Observé :** Page de 360 px pour 320 ; page de 645 px pour 390 ; libellé de `MorphButton` coupé au milieu d’une lettre.
- **Cause racine :** `MotionStatusText.razor.css:1` sans largeur maximale ; `mascot.css` en largeur fixe ; `morph-button.css:108` sans `text-overflow`.
- **Correction proposée :** `max-inline-size: 100%` (prouvé en direct), `Size` borné, `text-overflow: ellipsis` (prouvé) avec `title`.

![BUG-42, statut deborde](audit/bug-42-statut-deborde.webp)

<a id="bug-43"></a>

### BUG-43 · `/generative/` ou `/Generative` : mauvais onglet et onglet « Interactions » inopérant

**Sévérité :** Faible · **Constats sources :** A4-04

- **Impact :** Aucun lien de l’application n’y mène ; passer par Accueil débloque.
- **Contexte :** Toutes langues
- **Reproduction :**
  1. Ouvrir `/generative/`.
  2. Cliquer « Interactions ».
- **Attendu :** Onglet « Generative UI » actif, navigation possible.
- **Observé :** « Interactions » est sélectionné et le clic ne fait rien.
- **Cause racine :** `Preview.razor`, `PageIndex` compare le chemin exact ; le routeur ignore casse et barre finale.
- **Correction proposée :** Normaliser le chemin avant comparaison.

![BUG-43, barre finale](audit/bug-43-barre-finale.webp)

<a id="bug-44"></a>

### BUG-44 · Le thème sombre apparaît avant le thème clair au chargement

**Sévérité :** Faible · **Constats sources :** A4-06

- **Impact :** Éclair d’environ 150 ms à distance ; souvent invisible en local.
- **Contexte :** Cookie de thème clair
- **Reproduction :**
  1. Choisir le thème clair.
  2. Recharger avec 150 ms de latence.
- **Attendu :** Thème mémorisé dès le premier affichage.
- **Observé :** Départ systématique en sombre : 0 à 1 image en local, 10 à 11 avec latence.
- **Cause racine :** `Preview.razor.cs` : `_dark = true`, corrigé seulement après un appel JavaScript.
- **Correction proposée :** Lire le cookie dans `App.razor`, le passer en paramètre.

<a id="bug-45"></a>

### BUG-45 · Boîte de reconnexion en anglais dans l’interface française

**Sévérité :** Faible · **Constats sources :** A4-07

- **Impact :** Message incompris au moment d’une coupure.
- **Contexte :** `/generative`, FR
- **Reproduction :**
  1. Couper le WebSocket et bloquer `/_blazor`.
- **Attendu :** Texte français.
- **Observé :** « Rejoin failed... trying again in N seconds ». La reconnexion fonctionne et la saisie est conservée.
- **Cause racine :** Boîte par défaut de Blazor.
- **Correction proposée :** Fournir une boîte traduite aux couleurs du thème.

![BUG-45, reconnexion anglais](audit/bug-45-reconnexion-anglais.webp)

<a id="bug-46"></a>

### BUG-46 · Noms accessibles manquants dans « Liste avec recherche » et le choix de ville

**Sévérité :** Faible · **Constats sources :** A4-11

- **Impact :** Contrôles annoncés sans nom.
- **Contexte :** `/interactions`, EN et FR
- **Reproduction :**
  1. Lire l’arbre d’accessibilité, ou lancer axe-core (`button-name`).
- **Attendu :** Nom pour chaque contrôle (WCAG 4.1.2).
- **Observé :** Deux boutons flèche et le groupe Lyon / Lille sans nom. Les flèches sont hors tabulation et le champ voisin est nommé.
- **Cause racine :** `MotionCombobox.razor` sans `AdornmentAriaLabel` ; `CatalogSamples.razor:97`.
- **Correction proposée :** Ajouter ces deux noms.

<a id="bug-47"></a>

### BUG-47 · Ponctuation, pluriels, nombres et version incohérents

**Sévérité :** Faible · **Constats sources :** A2-12, A3-19, A4-13, A4-18, A6-09

- **Impact :** Finition.
- **Contexte :** EN et FR
- **Reproduction :**
  1. Lire l’aide de `/generative`, la carte « Progress » en anglais, l’en-tête des graphiques et l’accueil.
- **Attendu :** Textes corrects et cohérents.
- **Observé :** Virgule absente entre « donut » et « ranking » ; « Preview progress : 0 % » en anglais ; « 1 composants » ; « 1,867 » et « 1867 » dans le même bloc ; « 12 000 € » en anglais ; quota atteint annoncé par « Vérifiez la demande ou attendez une minute » ; accueil à MudBlazor 9.15 au lieu de 9.16.0.
- **Cause racine :** `GenerativePage.razor:43`, `MotionProgress.razor:22`, `MotionChartBase.razor:45`, `DemoScenario.cs`, `DemoConversation.cs`, `Home.razor:7`.
- **Correction proposée :** Corriger les textes, un format de nombre par culture, message de quota distinct, version lue dans l’assembly.

![BUG-47, virgule manquante](audit/bug-47-virgule-manquante.webp)

<a id="bug-48"></a>

### BUG-48 · `/llms.txt` omet 89 paramètres sur 488, dont 6 obligatoires

**Sévérité :** Faible · **Constats sources :** A6-04

- **Impact :** Un agent qui ne lit que ce fichier ignore `MorphButton.Label` ou `MotionCopyButton.Text`. Le fichier renvoie toutefois à `components.json`, complet.
- **Contexte :** `/llms.txt`
- **Reproduction :**
  1. Comparer `/llms.txt` et `/components.json`.
- **Attendu :** `docs/README.md` : le fichier liste les paramètres de chaque composant.
- **Observé :** Tous ceux terminés par `Label` ou `Text` manquent, sans mention.
- **Cause racine :** `ComponentCatalog.cs:231-234`.
- **Correction proposée :** Garder les paramètres obligatoires et signaler que la liste est abrégée.

## Améliorations proposées, en détail

Ces points ne contredisent ni la documentation ni une norme.

<a id="ame-01"></a>

### AME-01 · Comparaison trompeuse : échelle, période et couleurs différentes

**Priorité :** Moyenne · **Constats sources :** A3-08

- **Constat :** Pic de 680 ms et pic de 480 ms tracés à la même hauteur ; la plage choisie ne filtre qu’une semaine ; « Direct » change de couleur d’un anneau à l’autre.
- **Proposition :** Un maximum, une plage et une palette partagés entre les deux graphiques.

![AME-01, comparaison echelle](audit/ame-01-comparaison-echelle.webp)

<a id="ame-02"></a>

### AME-02 · Aucun message quand la session serveur meurt

**Priorité :** Moyenne · **Constats sources :** A5-05

- **Constat :** Après BUG-25, la page garde un aspect normal mais plus rien ne répond. `App.razor` n’a pas de `#blazor-error-ui`.
- **Proposition :** Bandeau traduit avec bouton de rechargement.

<a id="ame-03"></a>

### AME-03 · Page blanche jusqu’à la connexion, et sans JavaScript

**Priorité :** Moyenne · **Constats sources :** A4-09, A6-06

- **Constat :** Sur mobile simulé (CPU ×4, réseau lent), premier affichage entre 3,2 et 5,7 s sur l’accueil, entre 7,6 et 12,8 s sur `/interactions` selon l’agent. Ni titre, ni indicateur, ni `<noscript>`. Cause : `prerender: false` dans `App.razor`.
- **Proposition :** Prérendre au moins l’accueil (corriger d’abord BUG-06), ou afficher un en-tête statique avec un état de chargement ; monter les sections de `/interactions` au défilement.

<a id="ame-04"></a>

### AME-04 · Durcissement HTTP

**Priorité :** Faible · **Constats sources :** A5-07

- **Constat :** Absents : `X-Content-Type-Options`, `Referrer-Policy`, HSTS, CSP de scripts, `AllowedHosts`, `ForwardedHeaders`, contrôle d’origine du WebSocket. Aucun scénario d’attaque trouvé ; ni compte ni donnée utilisateur.
- **Proposition :** Ajouter les trois premiers (HSTS plutôt au proxy TLS), essayer la CSP en mode rapport.

<a id="ame-05"></a>

### AME-05 · Quota de `/generative/ag-ui` commun à tous

**Priorité :** Faible · **Constats sources :** A5-06

- **Constat :** 60 requêtes refusées (400) d’un client bloquent les autres jusqu’à une minute. Le quota par processus est documenté. Le 429 n’a ni corps ni `Retry-After`.
- **Proposition :** Partition par adresse, avec plafond global plus haut et proxy de confiance.

<a id="ame-06"></a>

### AME-06 · Versions flottantes à la construction

**Priorité :** Faible · **Constats sources :** A5-08

- **Constat :** Images Docker `10.0` sans empreinte, SDK `10.0.x`, pas de `packages.lock.json`. `Microsoft.Agents.AI` et `ModelContextProtocol` en retard, sans vulnérabilité connue.
- **Proposition :** Verrouiller les paquets, automatiser les mises à jour.

<a id="ame-07"></a>

### AME-07 · La première demande efface les modifications JSON appliquées

**Priorité :** Faible · **Constats sources :** A3-02

- **Constat :** Conforme à `docs/generative.md` (seules les demandes suivantes reprennent le document), mais rien ne le dit à l’écran.
- **Proposition :** Prévenir, ou partir du document courant s’il a été modifié.

<a id="ame-08"></a>

### AME-08 · Champs Début et Fin vides alors que la plage couvre la semaine

**Priorité :** Faible · **Constats sources :** A3-10

- **Constat :** Après « table », la plage indique « Mon – Sun » et les deux sélecteurs sont vides.
- **Proposition :** Les initialiser avec les bornes.

<a id="ame-09"></a>

### AME-09 · États vides et retours manquants

**Priorité :** Faible · **Constats sources :** A1-12, A2-13, A3-20

- **Constat :** « Undo » reste actif sans rien à annuler ; liste d’invités vide sans message ; document JSON vide sans explication ; tags en double ou en trop effacés sans message.
- **Proposition :** Court état vide, `aria-disabled` sur « Undo », annonce du refus d’un tag, normalisation NFC.

![AME-09, liste vide](audit/ame-09-liste-vide.webp)

<a id="ame-10"></a>

### AME-10 · Page `/interactions` très longue sans repère

**Priorité :** Faible · **Constats sources :** A4-14, A4-15

- **Constat :** 48 cartes, 12 932 px sur ordinateur et environ 23 400 px à 320 px. Menu, thème et sommaire seulement en haut ; quatre cartes seules sur leur ligne ; « CODE » sur 41 cartes, « Code » sur 7.
- **Proposition :** Sommaire collant, casse unique.

<a id="ame-11"></a>

### AME-11 · Navigation principale codée comme des onglets

**Priorité :** Faible · **Constats sources :** A4-16

- **Constat :** `div role="tab"` sans lien : pas d’ouverture dans un nouvel onglet ni de copie d’adresse, panneaux vides.
- **Proposition :** Vrais liens avec `aria-current="page"`.

<a id="ame-12"></a>

### AME-12 · Page 404 vide, note en anglais, impression pâle

**Priorité :** Faible · **Constats sources :** A4-08, A4-12, A4-17

- **Constat :** `/nope` renvoie un 404 sans corps ; en navigation interne, « Not found » seul. Étoiles annoncées « 1 rating » en français. En thème sombre, titres imprimés à 2,4:1.
- **Proposition :** Page 404 traduite dans la mise en page, libellés de note fournis, palette claire à l’impression.

<a id="ame-13"></a>

### AME-13 · Deux gestes à affiner

**Priorité :** Faible · **Constats sources :** A1-11, A1-13

- **Constat :** Un balayage vertical parti de l’image du glisser-déposer ne fait pas défiler la page. Des textes très longs réduisent le cœur de `LikeButton` et débordent de la zone de dépôt (code modifié).
- **Proposition :** `touch-action: pan-y` (essai concluant), `flex: none` sur le cœur.

<a id="ame-14"></a>

### AME-14 · Barres invisibles animées en permanence

**Priorité :** Faible · **Constats sources :** A2-14

- **Constat :** Quatre animations infinies sur deux barres masquées, même en mouvement réduit.
- **Proposition :** `animation: none` au repos (essai : 0 animation).

<a id="ame-15"></a>

### AME-15 · Animation hors écran coûteuse au repos

**Priorité :** Faible · **Constats sources :** A6-05

- **Constat :** Le faisceau de `BeamCard`, 10 000 px sous l’écran, porte l’occupation du thread principal à 24–30 % en contre-vérification (56 % chez l’auditeur), contre 1 à 5 % en pause. Cause : propriété personnalisée animée (`border-beam.css`).
- **Proposition :** Suspendre l’animation et ses pseudo-éléments hors écran avec un `IntersectionObserver`.

<a id="ame-16"></a>

### AME-16 · Chargement des feuilles et des scripts

**Priorité :** Faible · **Constats sources :** A6-07, A6-08

- **Constat :** `transition.css` importe une trentaine de fichiers en cascade (environ 0,7 s sur réseau lent). 46 revalidations par visite suivante, `components.json` (109 Ko) non compressé.
- **Proposition :** Livrer un fichier CSS assemblé, puis utiliser `@Assets[...]` (inutile avant : les fichiers importés n’auraient pas d’empreinte), compresser les catalogues.

<a id="ame-17"></a>

### AME-17 · Détails d’intégration

**Priorité :** Faible · **Constats sources :** A6-09, A6-10

- **Constat :** `components.json` ne déclare pas les paramètres de type ni ceux hérités par `MotionTabs` (`ActivePanelIndex`, `KeepPanelsAlive`), et `MotionToaster` n’a pas de lien `demo`. L’extrait `_Imports.razor` de l’accueil provoque l’avertissement CS0105 dans une application neuve.
- **Proposition :** Compléter le catalogue, préciser « si la ligne est absente ».

## Ambiguïtés fonctionnelles

### AMB-01 · Lâcher un élément hors de l’arbre

**Constats sources :** A2-16

- **Existant :** `MotionTree` le déplace quand même (130 px sous l’arbre : fin de racine), `MotionBoard` annule.
- **Mon avis :** Annuler au-delà d’une petite marge. Un dépôt hors zone signifie en général un renoncement, et deux composants voisins devraient réagir pareil.

### AMB-02 · Flèche gauche sur un panneau replié

**Constats sources :** A2-08

- **Existant :** Elle ouvre le panneau, alors qu’elle le réduit quand il est ouvert. Le code le fait volontairement, aucune règle écrite.
- **Mon avis :** N’ouvrir que sur →, Entrée, Début et Fin.

### AMB-03 · Portée de « Effets activés »

**Constats sources :** A1-05, V1

- **Existant :** L’interrupteur réécrit le texte du code (BUG-33). Un `MotionScope` autour de l’aperçu respecterait le code saisi, mais le code copié n’indiquerait plus `Effects="false"`.
- **Mon avis :** `MotionScope` : ne jamais modifier la saisie de l’utilisateur.

### AMB-04 · Dates « 01/06 – 07/06 » en anglais

**Constats sources :** A4-13

- **Existant :** Un lecteur américain lit janvier à juillet. L’anglais visé (britannique ou américain) n’est pas précisé.
- **Mon avis :** « Jun 1 – Jun 7 », sans équivoque.

## Décisions que je conteste

- **Prérendu désactivé.** Il simplifie le Playground, mais laisse une page blanche ([AME-03](#ame-03)) et a caché l’exception de `MotionMagneticSlider` ([BUG-06](#bug-06)), alors que vos utilisateurs prérendent par défaut. Au minimum, testez un hôte prérendu en CI.
- **Navigation principale en onglets.** Réutiliser `MotionTabs` montre le composant, mais retire l’ouverture dans un nouvel onglet et la copie du lien ([AME-11](#ame-11)).
- **Simulateur à mots-clés qui ne refuse pas toujours.** La limite est documentée. Exécuter l’inverse de « masquer la comparaison » est plus trompeur que refuser ([BUG-27](#bug-27)).

## Constats écartés ou corrigés

| Constat initial | Décision |
| --- | --- |
| Poignées de plage décalées de 12 px (A3-21) | Réfuté : voulu (`--grip-inset`) et exigé par `tests/charts.cjs` |
| `MudRating` sans limite, classé critique | Ramené à moyen : le serveur survit au test sous mémoire plafonnée |
| Focus quasi invisible, classé élevé | Ramené à moyen, avec distinction entre absence et faiblesse de l’indicateur |
| Noms de scénarios non traduits | Écarté : ils figurent ainsi dans `docs/generative.md` |
| Animations sans arrêt possible (WCAG 2.2.2) | Pas d’échec : « Effets activés » arrête les mouvements, « Tout suspendre » arrête le texte des agents |
| Site toujours ouvert en anglais, sans lire la langue du navigateur | Conforme à la documentation |

## Vérifié sans défaut

- **Tests existants :** `node tests/playbook.cjs` passe (code 0). Un premier lancement avait expiré après 8 s sur une machine très chargée. Les tests .NET de `tests/Generative`, lancés sur une copie, passent deux fois.
- **Sécurité :** pas d’injection HTML, JavaScript ou CSS dans les deux éditeurs ; liens `javascript:` neutralisés ; entrées API invalides rejetées en 400, 413 ou 415, sauf [BUG-26](#bug-26) ; aucun paquet vulnérable connu ; aucun motif de secret dans les 52 commits ; actions CI épinglées.
- **Interactions :** clics répétés, interruptions, bornes, glisser-déposer annulé, dossier dans son propre enfant, retour des invités dans l’ordre, total des graphiques, reconnexion après 28 s de coupure.
- **Adoption :** les exemples complets du README compilent et fonctionnent en interactivité globale, par page et en WebAssembly.
- **Performance :** pas de fuite visible dans le navigateur après 15 allers-retours ; aucun décalage de mise en page mesuré (CLS 0).

## Zones non testées

- Lecteurs d’écran réels, Firefox, Safari, téléphones physiques, thème de contraste Windows réel.
- Fournisseur de modèle réel, serveur MCP, import A2UI, `tests/generative-agent.cjs`, image Docker.
- Site public : en-têtes, cookies et taille mémoire derrière le proxy. Tout l’audit est local.
- Épuisement mémoire sous Linux ou par plusieurs visiteurs simultanés ; nombre maximal de sessions ; redémarrage avec clés de protection éphémères.
- Saisie IME et presse-papiers système réels ; retour de page effectif de [BUG-18](#bug-18).
- Sens droite à gauche, WebAssembly publié avec trimming, paquet publié sur NuGet.org.
- Fluidité ressentie des animations et consommation électrique : Chrome tournait sans affichage.
