# Importer un QCM depuis un fichier ou un skill

Dans Kahin, connectez-vous comme animateur. Ouvrez **Créer un QCM**, puis **Importer un QCM JSON**.
Choisissez le fichier .json ou collez son contenu, et cliquez **Charger pour relecture**.
Kahin remplace uniquement le brouillon affiché. Vérifiez le titre, les choix et les bonnes
réponses dans le formulaire, puis cliquez **Enregistrer**. Le nouveau QCM s’ouvre en
édition et apparaît dans votre liste. Aucune session n’est lancée.

## Contrat de ce point d’entrée

Le [fichier exemple](examples/qcm-import.json) est fictif et importable. Le format est
un sous-ensemble des requêtes de création Kahin :

- Un objet JSON avec `title`, `questions` et, facultativement, un `coefficient` positif.
- De 1 à 100 questions. Chaque question a `label`, `choices` (de 2 à 12 objets
  `{ "label": "…" }`) et un `correctChoiceIndex` entier compté depuis **zéro**.
- `type` vaut `qcm` quand il est fourni. Le temps `timerSeconds` (1 à 300 secondes)
  et le mode `playMode` (`course` ou `discovery`) sont facultatifs.
- Limite : 256 Kio en UTF-8. Les champs non reconnus, options vides ou en double,
  réponses multiples et références à des questions ou thèmes existants sont refusés.
  Vous pouvez ensuite affecter un thème dans l’éditeur Kahin.

Avec `$qcm-authoring`, demander le sujet étudiant, le corrigé enseignant séparé **et**
un fichier conforme à ce contrat. Le fichier JSON contient la bonne réponse : ne pas
le remettre aux participants. Le skill n’a besoin d’aucun accès à la base ni du
mot de passe Kahin. Le chargement se fait localement dans le navigateur ; seul
l’enregistrement utilise l’API d’administration existante.
